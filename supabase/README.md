# BEARTEC COMERCIO PRO CLOUD — camada de banco de dados (Supabase)

SaaS multi-lojista com vitrine digital, estoque em tempo real e checkout integrado.

- **Assinatura do sistema (UUID v5):** `2dfce9de-de4b-57ae-a291-a170c20195cd`
- **Project ref Supabase:** `qjyhapffwdwagkpizlhc`
- **PostgreSQL:** 17 · **schema:** `public` · **RLS:** habilitado em **todas** as tabelas
- Arquivos: `migrations/0001_init.sql` (estrutura + RLS + RPCs) e `seed.sql` (configuração inicial)

---

## 1. Como aplicar

### Opção A — Supabase CLI (recomendado)

```bash
cd mercearia-pro-cloud
supabase login
supabase link --project-ref qjyhapffwdwagkpizlhc
supabase db push
```

Em seguida aplique o seed no SQL Editor (o CLI aplica seeds apenas em bancos locais com `supabase db reset`).

### Opção B — SQL Editor do Supabase

1. Abra o projeto `qjyhapffwdwagkpizlhc` em https://supabase.com/dashboard.
2. SQL Editor → **New query**.
3. Cole o conteúdo de `supabase/migrations/0001_init.sql` e execute.
4. Novo query → cole `supabase/seed.sql` e execute.

A migration é idempotente: usa `CREATE TABLE IF NOT EXISTS`, `CREATE OR REPLACE FUNCTION`, `DROP POLICY IF EXISTS` antes de cada `CREATE POLICY` e `DROP TRIGGER IF EXISTS`. Pode ser reaplicada sem duplicar políticas.

> Ao criar um usuário via `auth.signUp`, o trigger `on_auth_user_created` cria automaticamente sua `merchants` (trial de 20 dias). Passe `slug`, `store_name`, `whatsapp`, `infinite_tag`, `niche` e as cores em `raw_user_meta_data` para personalizar; slugs duplicados recebem sufixo aleatório.

---

## 2. Modelo de dados

| Tabela | Finalidade |
|---|---|
| `merchants` | Loja = usuário (`id` referencia `auth.users`). Tema, taxas, WhatsApp, `infinite_tag`, horários, status de assinatura e `trial_ends_at`. |
| `categories` | Categorias por loja, com `sort_order` e `is_default`; único por `(merchant_id, name)`. |
| `products` | Catálogo com preço/promo em centavos, unidade, EAN, ala, imagem e estoque. `stock_available` é coluna gerada: `GREATEST(0, stock_physical - stock_reserved - stock_safety_margin)`. |
| `orders` | Pedidos com NSU próprio, snapshot de status, total em centavos, taxa, endereço, `expires_at` (15 min) e dados do pagamento. |
| `order_items` | Snapshots dos itens (nome/preço/imagem/EAN/ala no momento da compra), ligados ao pedido. |
| `license_payments` | Histórico de pagamentos de licença (monthly/annual), somente leitura via painel admin/service_role. |
| `platform_settings` | Linha única (`id = true`): assinatura UUID, infinite tag da plataforma, bucket/domínio R2, provedor de IA e `storage_paths`. |
| `platform_admins` | Whitelist de administradores (user_id de `auth.users`). |
| `platform_secrets` | Chaves sensíveis servidor-side (nunca expostas ao cliente). |

### View pública

`public.public_stores` expõe **somente** lojas com licença ativa (`id, slug, store_name, whatsapp, niche, colors, logo_url, slogan, taxas, opening_hours, is_open`). `colors` e `taxas` são objetos JSON. A view **não expõe** `infinite_tag`, status de assinatura, e-mails nem qualquer dado de pagamento. Grant de `SELECT` para `anon` e `authenticated`.

### Categorias padrão

`seed_default_categories(merchant_id, niche)` cria 6 categorias por nicho:

| Nicho | Categorias |
|---|---|
| mercearia | Alimentos, Bebidas, Limpeza, Higiene, Padaria, Congelados |
| hortifruti | Frutas, Verduras, Legumes, Temperos, Orgânicos, Sucos |
| açougue (`acougue`) | Bovinos, Suínos, Aves, Peixes, Frios, Embutidos |
| padaria | Pães, Bolos, Doces, Salgados, Café, Confeitaria |
| adega | Vinhos, Cervejas, Destilados, Refrigerantes, Águas, Sucos |
| petshop | Cães, Gatos, Aves, Higiene, Acessórios, Agro |

`INSERT ... ON CONFLICT (merchant_id, name) DO NOTHING`: pode ser chamada quantas vezes quiser.

---

## 3. RLS (Row Level Security)

Habilitado em `merchants`, `categories`, `products`, `orders`, `order_items`, `license_payments`, `platform_settings`, `platform_admins` e `platform_secrets`.

- **merchants:** `SELECT` para o próprio dono (`auth.uid() = id`) ou admin da plataforma; `INSERT` exige `auth.uid() = id`; `UPDATE` via `can_edit_merchant(id)` ou admin.
- **categories / products:** leitura pública permitida quando a loja tem licença ativa (produtos também precisam estar `is_active`); o dono vê sempre os seus; admin vê tudo. Escrita **somente** do dono com licença ativa (`can_edit_merchant`).
- **orders / order_items:** leitura restrita ao dono da loja e ao admin. Não há policies de `INSERT`/`UPDATE`/`DELETE` para clientes — toda escrita passa pelas RPCs `SECURITY DEFINER`. A mudança de status é feita apenas por `mark_order_status`.
- **license_payments, platform_settings, platform_admins, platform_secrets:** acesso total somente para `is_platform_admin(auth.uid())`. Grants diretos a `anon`/`authenticated` foram revogados.

### Administradores

Para promover um usuário existente a admin da plataforma, execute no SQL Editor (substitua pelo UUID real de `auth.users` — **nunca** insira um id fictício):

```sql
INSERT INTO public.platform_admins(user_id) VALUES ('<auth-uuid>');
```

---

## 4. RPCs / funções

| Função | Quem pode chamar | O que faz |
|---|---|---|
| `is_platform_admin(uuid)` | authenticated | Verifica whitelist de admin. |
| `merchant_license_active(uuid)` | authenticated | `active` com `subscription_expires_at > now()` ou `trial` com `trial_ends_at > now()`. |
| `can_edit_merchant(uuid)` | authenticated | `auth.uid() = loja` **e** licença ativa. |
| `handle_new_auth_user()` | trigger | Cria a loja no cadastro (trial de 20 dias, slug único). |
| `set_updated_at()` | trigger | Atualiza `updated_at` em tabelas que possuem a coluna. |
| `seed_default_categories(uuid, text)` | authenticated | Cria as 6 categorias do nicho. |
| `adjust_stock(uuid, integer)` | authenticated | Ajusta `stock_physical` com `GREATEST(0, ...)`, validando posse. |
| `reserve_order_stock(jsonb)` | **anon + authenticated** | Valida licença, trava produtos (`FOR UPDATE`), verifica `is_active` e `stock_available`, calcula total com preço promocional, adiciona taxa de entrega se `delivery` e `total >= min_order_cents`, incrementa `stock_reserved`, cria o pedido (`pending_payment`, expira em 15 min, NSU `ORD-XXXXXXXXXXXX`) e os itens com snapshot. Retorna `{order_id, order_nsu, total_cents, expires_at}`. Estoque insuficiente gera exceção clara. |
| `confirm_order_payment(text, text, text, integer)` | **service_role** | Confirma pagamento: baixa `stock_physical` e `stock_reserved`, marca `paid_preparing`, grava NSU da transação/invoice. Idempotente (webhooks repetidos não baixam duas vezes). |
| `activate_license(uuid, text, text, integer)` | **service_role** | Registra pagamento `paid` e estende `subscription_expires_at` em 30 dias (monthly) ou 365 dias (annual), ativando a assinatura. Reenvio do mesmo NSU não renova duas vezes. |
| `release_expired_reservations()` | **service_role** | Devolve `stock_reserved` e marca `expired` os pedidos `pending_payment` vencidos; retorna a quantidade liberada. |
| `get_order_status(text)` | **anon + authenticated** | Status público do pedido (status, total, nome da loja e itens) sem cliente/endereço/NSU sensível. |
| `mark_order_status(uuid, text)` | authenticated | Dono da loja; transições válidas: `paid_preparing → ready → delivered`. |

`reserve_order_stock` recebe um JSON com: `p_merchant`, `p_items` (`[{productId, quantity, notes}]`), `p_customer_name`, `p_customer_whatsapp`, `p_delivery_type`, `p_address_line`, `p_address_number`, `p_complement`, `p_neighborhood`, `p_city`, `p_state`, `p_zip_code`, `p_notes`.

As funções de página de licença (`activate_license`, `confirm_order_payment`, `release_expired_reservations`) são `SECURITY DEFINER` e têm `EXECUTE` **apenas** para `service_role` — chamadas devem ser feitas por Edge Functions com a service role key, nunca pelo browser.

---

## 5. Armazenamento (storage paths)

Registrados em `platform_settings.storage_paths` pelo `seed.sql` e documentados em `src/core/config.ts`:

| Finalidade | Caminho |
|---|---|
| Foto de produto (Cloudflare R2) | `merchants/{merchant_id}/products/{product_id}.webp` |
| Logo da loja (Cloudflare R2) | `merchants/{merchant_id}/brand/logo.webp` |
| Cache offline (IndexedDB) | `mercearia_pro_cloud_db` |
| Dados locais do Desktop (Electron) | `./data/mercearia-pro-cloud/` |

Bucket padrão: `mercearia-pro-cloud`; domínio público padrão: `https://pub-6209fd43ea2b4291995c20a244fc8f05.r2.dev`.

---

## 6. Realtime e limpeza de reservas

`products`, `orders` e `categories` foram adicionadas à publication `supabase_realtime` para sincronização em tempo real (vitrine, estoque e acompanhamento de pedidos). O comando está em blocos `DO ... EXCEPTION WHEN duplicate_object` para não falhar em reaplicações.

**Não é usado `pg_cron`.** A liberação de reservas expiradas é feita por uma Edge Function agendada via **GitHub Actions**, que chama `release_expired_reservations()` usando a service role key. Isso mantém o banco livre de extensões de agendamento e centraliza a rotina de limpeza no CI.
