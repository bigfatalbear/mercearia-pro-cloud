/**
 * BEARTEC COMERCIO PRO CLOUD — provisiona subdomínio Pages por lojista.
 * Assinatura do sistema: 2dfce9de-de4b-57ae-a291-a170c20195cd
 *
 * Uso:
 *   node scripts/provision-store-subdomain.mjs <slug-do-lojista>
 *   node scripts/provision-store-subdomain.mjs --all
 *
 * Variáveis: CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID,
 *            SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
 */
import { createHash } from 'node:crypto';
import { readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';

const token = process.env.CLOUDFLARE_API_TOKEN;
const account = process.env.CLOUDFLARE_ACCOUNT_ID || '6ee61b5b137e2181e98629d76441734b';
const supabaseUrl = process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const distDir = path.resolve('dist');
const cfApi = 'https://api.cloudflare.com/client/v4';

if (!token || !supabaseUrl || !serviceKey) {
  throw new Error('Defina CLOUDFLARE_API_TOKEN, SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY.');
}

function slugify(value) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

function contentType(file) {
  const ext = path.extname(file).toLowerCase();
  const types = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.ico': 'image/x-icon',
  };
  return types[ext] || 'application/octet-stream';
}

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await walk(full)));
    else if (entry.isFile()) files.push(full);
  }
  return files;
}

async function cf(pathname, options = {}) {
  const response = await fetch(`${cfApi}${pathname}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.body && !(options.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    },
  });
  const text = await response.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = { success: false, errors: [{ message: text.slice(0, 300) }] };
  }
  if (!response.ok || json.success === false) {
    const detail = json.errors?.map((error) => error.message).join(' | ') || `HTTP ${response.status}`;
    throw new Error(detail);
  }
  return json.result;
}

async function listMerchants() {
  const response = await fetch(`${supabaseUrl}/rest/v1/merchants?select=id,slug,store_name`, {
    headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
  });
  if (!response.ok) throw new Error(`Falha ao listar lojistas: ${response.status}`);
  return response.json();
}

async function saveBaseUrl(merchantId, baseUrl) {
  const response = await fetch(`${supabaseUrl}/rest/v1/merchants?id=eq.${merchantId}`, {
    method: 'PATCH',
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      'Content-Type': 'application/json',
      Prefer: 'return=minimal',
    },
    body: JSON.stringify({ storefront_base_url: baseUrl }),
  });
  if (!response.ok) throw new Error(`Falha ao salvar URL base: ${response.status}`);
}

async function provision(slug, merchantId) {
  const projectName = `mercearia-${slugify(slug)}`;
  const projects = [];
  for (let page = 1; ; page += 1) {
    const chunk = await cf(`/accounts/${account}/pages/projects?per_page=10&page=${page}`);
    projects.push(...chunk);
    if (chunk.length < 10) break;
  }
  let project = projects.find((item) => item.name === projectName);
  if (!project) {
    try {
      project = await cf(`/accounts/${account}/pages/projects`, {
        method: 'POST',
        body: JSON.stringify({ name: projectName, production_branch: 'main' }),
      });
    } catch (error) {
      if (!String(error.message).includes('already exists')) throw error;
      project = { name: projectName, subdomain: `${projectName}.pages.dev` };
    }
  }

  const files = await walk(distDir);
  if (files.length === 0) throw new Error('Pasta dist vazia. Rode npm run build antes.');

  const assetsByHash = new Map();
  const manifest = {};
  for (const file of files) {
    const buffer = await readFile(file);
    const key = createHash('md5').update(buffer).digest('hex');
    const relative = path.relative(distDir, file).split(path.sep).join('/');
    assetsByHash.set(key, { buffer, contentType: contentType(file) });
    manifest[`/${relative}`] = key;
  }

  const form = new FormData();
  form.append('branch', 'main');
  form.append('manifest', JSON.stringify(manifest));
  const deployment = await cf(`/accounts/${account}/pages/projects/${projectName}/deployments`, {
    method: 'POST',
    body: form,
  });

  const uploadUrls = deployment?.file_upload_urls || {};
  const entries = Object.entries(uploadUrls);
  if (entries.length > 0) {
    await Promise.all(
      entries.map(async ([hash, url]) => {
        const asset = assetsByHash.get(hash);
        if (!asset) return;
        const response = await fetch(String(url), {
          method: 'PUT',
          body: asset.buffer,
          headers: { 'Content-Type': asset.contentType },
        });
        if (!response.ok) throw new Error(`Falha no upload de ${hash}: HTTP ${response.status}`);
      }),
    );
  } else {
    // Fallback: asset store com JWT do projeto.
    const uploadToken = await cf(`/accounts/${account}/pages/projects/${projectName}/upload-token`);
    const payload = [...assetsByHash.entries()].map(([key, asset]) => ({
      base64: true,
      key,
      metadata: { contentType: asset.contentType },
      value: asset.buffer.toString('base64'),
    }));
    const response = await fetch(`${cfApi}/pages/assets/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${uploadToken.jwt}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!response.ok) throw new Error(`Falha no upload de assets: ${(await response.text()).slice(0, 300)}`);
  }

  const baseUrl = `https://${project.subdomain || `${projectName}.pages.dev`}`;
  await saveBaseUrl(merchantId, baseUrl);
  console.log(`OK ${slug} -> ${baseUrl} (deployment ${deployment.id})`);
}

const args = process.argv.slice(2);
if (args[0] === '--all') {
  const merchants = await listMerchants();
  if (merchants.length === 0) console.log('Nenhum lojista cadastrado.');
  for (const merchant of merchants) await provision(merchant.slug, merchant.id);
} else if (args[0]) {
  const merchants = await listMerchants();
  const merchant = merchants.find((item) => item.slug === slugify(args[0]));
  if (!merchant) throw new Error(`Lojista com slug "${args[0]}" não encontrado.`);
  await provision(merchant.slug, merchant.id);
} else {
  throw new Error('Informe o slug do lojista ou --all.');
}
