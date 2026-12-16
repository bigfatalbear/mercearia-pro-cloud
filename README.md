# BEARTEC COMERCIO PRO CLOUD

SaaS multi-lojista para comércio em geral (lojas, mercearias, moda, saúde, serviços,
educação, beleza, autos e imobiliárias): vitrine digital, estoque em tempo real e
Checkout Integrado InfinitePay. Cada lojista configura a própria InfiniteTag/API Key
e personaliza marca, nome do estabelecimento e o rótulo do catálogo (produto, serviço, item ou peça).

**Assinatura de propriedade (UUID v5):** `2dfce9de-de4b-57ae-a291-a170c20195cd`
## Legado e princípio (presente em todas as telas iniciais e em projetos futuros)

> DEUS ACIMA DE TUDO, FAMILIA EM PRIMEIRO LUGAR, EM HOMENAGEM A SR. FLAVIO DOS ANJOS O LEGADO QUE PERMANECE O TRABALHO QUE DIGNIFICA O HOMEN.

Registro permanente em `/home/fabio/Área de trabalho/PRINCIPIOS_E_LEGADO.md` e na constante `LEGACY_STATEMENT` em `src/core/config.ts`.
Suporte técnico: **FABIO.TEC** · WhatsApp **71999383974**.

**Repositório:** https://github.com/bigfatalbear/mercearia-pro-cloud
**PWA:** https://bigfatalbear.github.io/mercearia-pro-cloud/

## Arquitetura (custo zero)

| Camada | Tecnologia |
| --- | --- |
| Frontend | React 18 + Vite + TypeScript + Tailwind CSS + Lucide |
| Distribuição | PWA (GitHub Pages) e Desktop Windows (Electron/NSIS) |
| Banco/Auth/Realtime | Supabase PostgreSQL 17 + Auth + Realtime + Edge Functions + RLS |
| Imagens | Cloudflare R2 (S3 API) com compressão WebP no navegador |
| Pagamentos | Checkout Integrado InfinitePay (licenças na conta da plataforma; vendas na conta do lojista) |

## Caminhos de armazenamento

- **Relacional:** PostgreSQL gerenciado via Supabase, schema `public` com RLS (ver `supabase/migrations/0001_init.sql`).
- **Mídia:** `merchants/{merchant_id}/products/{product_id}.webp` e `merchants/{merchant_id}/brand/logo.webp` no bucket R2 `mercearia-pro-cloud`.
- **Offline:** IndexedDB `mercearia_pro_cloud_db` (catálogo em cache) + Service Worker `public/sw.js`.
- **Desktop Windows:** diretório configurável `./data/mercearia-pro-cloud/` (criado pelo `electron/main.cjs`).

Esses caminhos também aparecem no painel super-admin (`#/admin`).

## Atualizações futuras sem perda de dados

O projeto foi desenhado para evoluir sem apagar cadastros:

- **Fonte da verdade é o Supabase Postgres**, não o frontend. Publicar no GitHub Pages troca apenas arquivos estáticos; nenhum dado é tocado.
- **Migrations são aditivas**: use sempre um arquivo novo e numerado em `supabase/migrations/` (`0008_...`, `0009_...`), com `ADD COLUMN IF NOT EXISTS`, `CREATE OR REPLACE` e `CREATE POLICY` idempotente. **Nunca edite uma migration já aplicada.**
- **Nunca use `DROP TABLE`, `TRUNCATE` ou `DELETE` em migrations** de rotina. Limpeza de testes é feita pontualmente e apenas em registros criados para teste.
- **Imagens no R2** usam chaves imutáveis `merchants/{merchant_id}/products/{product_id}.webp` e `.../brand/logo.webp`; atualizar o app não altera essas chaves.
- **IndexedDB (`mercearia_pro_cloud_db`) é apenas cache offline**. Se for limpo, o catálogo é recarregado do Supabase — nenhum cadastro é perdido.
- **Rollback de código**: basta fazer deploy do commit anterior; o banco permanece compatível porque as mudanças são aditivas.
- **Backup antes de mudanças sensíveis** no banco:

```bash
npx supabase db dump --remote --data-only --file backup-$(date +%F).sql
```

O projeto Supabase Free mantém backups diários automáticos por 7 dias no dashboard.

## Executar localmente

```bash
npm install
npm run dev
```

As variáveis `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` vêm de `.env.local` (não versionado; modelo em `.env.example`).

```bash
npm run typecheck
npm run build
npm run electron:dev     # Desktop em desenvolvimento
npm run electron:build   # Instalador NSIS com atalho na área de trabalho
```

## Pagamentos por lojista (multitenant)

Cada comerciante informa sua **InfiniteTag** e, opcionalmente, sua **API Key** em
`#/configuracoes`. A Edge Function `create-checkout` usa a InfiniteTag (e a API Key,
quando informada) do dono da loja para criar a cobrança — os pagamentos caem direto
na conta dele. A API Key da plataforma é usada somente nas cobranças de licença SaaS.
O webhook também consulta `payment_check` com a credencial do lojista correspondente.
A vitrine pública nunca expõe `infinite_tag` nem `infinite_api_key`.

## Subdomínio próprio por lojista (Cloudflare Pages — grátis)

Com o API Token da Cloudflare (Workers/Pages) configurado em `.env.local`:

```bash
npm run build
npm run provision:subdomain -- --all          # todos os lojistas
npm run provision:subdomain -- meu-slug       # um lojista
```

O script cria o projeto `mercearia-<slug>`, faz o upload direto do `dist` e grava
`storefront_base_url = https://mercearia-<slug>.pages.dev` no lojista. Ao abrir esse
endereço, o app resolve o slug pelo hostname (RPC `resolve_store_by_hostname`) e abre a
vitrine correspondente, sem exigir domínio pago. Para domínio próprio, basta informar a
URL base em Configurações e apontar o DNS para o projeto Pages (ou Worker).

## Taxa de entrega por região

Cada lojista configura em `#/configuracoes` pelo menos 10 regiões com nome, preço e
status (ativar/desativar). No checkout, o cliente escolhe a região; a RPC
`reserve_order_stock` recalcula a taxa no servidor (`delivery_fee_cents_for_zone`),
sem aceitar valores enviados pelo navegador. Se nenhuma região for escolhida ou
estiver ativa, vale a taxa fixa do lojista. Na retirada na loja, a taxa é zero.

## Link personalizado da vitrine

Cada lojista escolhe o slug do próprio link em `#/configuracoes` (com verificação de
disponibilidade) e pode definir uma mensagem de compartilhamento e uma URL base própria.
O painel gera o link completo, o envio via WhatsApp e um QR Code — tudo localmente, sem custo.
Quando a URL base é informada, links como `https://minhaloja.com/#/loja/meu-slug` são gerados;
o suporte a domínio/subdomínio por lojista via Cloudflare Worker pode ser ativado depois sem
alterar o banco.

## Banco de dados

Aplique a migration (uma vez) via CLI:

```bash
supabase link --project-ref qjyhapffwdwagkpizlhc
supabase db push
```

Ou cole `supabase/migrations/0001_init.sql` no SQL Editor do Supabase.
Detalhes de RLS, RPCs e realtime: `supabase/README.md`.

Para liberar o acesso super-admin, insira o UUID do usuário auth em `public.platform_admins`:

```sql
INSERT INTO platform_admins(user_id) VALUES ('UUID_DO_USUARIO');
```

## Edge Functions

```bash
supabase secrets set --env-file .env.local
supabase functions deploy create-checkout --project-ref qjyhapffwdwagkpizlhc
supabase functions deploy infinitepay-webhook --project-ref qjyhapffwdwagkpizlhc
supabase functions deploy r2-presigned-url --project-ref qjyhapffwdwagkpizlhc
supabase functions deploy release-reservations --project-ref qjyhapffwdwagkpizlhc
```

Detalhes e testes com `curl`: `supabase/functions/README.md`.
A limpeza de reservas expiradas é agendada por `.github/workflows/cleanup.yml` (a cada 5 minutos) — não usa `pg_cron`.

> InfinitePay não possui sandbox nem assinatura de webhook: o teste é uma cobrança real de valor baixo e a confirmação usa `payment_check` com o `order_nsu`.
> Além do webhook, as telas de renovação e de acompanhamento do pedido chamam a Edge Function `verify-payment` no retorno do checkout, garantindo a ativação mesmo se o webhook não for entregue.

## Fluxo de pedido

1. Cliente monta carrinho limitado a `stock_available`.
2. RPC `reserve_order_stock` valida estoque atomicamente, incrementa `stock_reserved` por 15 min e cria o pedido `pending_payment`.
3. Edge Function `create-checkout` gera o link com a InfiniteTag **do lojista**; pagamento cai direto na conta dele.
4. Webhook `paid` valida via `payment_check` e chama `confirm_order_payment` (converte reserva em baixa definitiva).
5. Resposta do webhook: HTTP 200 `{ "success": true, "message": null }`.
6. Reservas expiradas são devolvidas ao estoque pelo workflow agendado.

## Licença SaaS

20 dias de trial (`trial_ends_at`). Após expirar, RLS bloqueia escrita e a tela `#/renovar` abre o Checkout Integrado com a InfiniteTag da plataforma (`$fabiosilvaanjos`). Webhook `paid` chama `activate_license` (+30 dias ou +365 dias no plano anual).

## Vitrine pública sem Supabase (fallback estático)

Blindagem de 2026-12-16: com o Supabase pausado, sem rede ou sem os secrets
`VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY` no build, a vitrine pública não
quebra mais com "Loja não encontrada".

- `src/core/staticCatalog.ts`: conteúdo estático versionado. Como não havia
  seed/demo de produtos no repositório, **nenhum produto foi inventado**: a
  rota `#/loja/demo` mostra vitrine de demonstração rotulada, sem itens à
  venda, apresentando o sistema com chamada para o WhatsApp (71) 99938-3974.
  Se existir loja `demo` real no banco, ela tem prioridade sobre o fallback.
- `src/core/api.ts`: `getPublicStore`/`getPublicProducts` têm timeout de 6s e
  nunca lançam; slug desconhecido/sem banco mostra estado honesto com suporte.
- `src/core/supabase.ts`: sem configuração, usa placeholder para o app abrir;
  login/admin/painel continuam exigindo o Supabase real (despausar o projeto
  restaura tudo, sem migration nem perda de dados).
- Deploy: push em `main` dispara `.github/workflows/deploy.yml`
  (build + GitHub Pages). Não há branch `gh-pages`.

## Apoio ao desenvolvedor

Botão com o texto exato `ajude o desenvolvedor` presente em todas as telas. Modal com QR Code gerado localmente e botão **Copiar Código PIX** para a chave Copia e Cola definida em `src/core/config.ts`.
