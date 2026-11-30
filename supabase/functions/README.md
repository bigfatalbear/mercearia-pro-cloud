<!-- BEARTEC COMERCIO PRO CLOUD — Edge Functions — Assinatura do sistema: 2dfce9de-de4b-57ae-a291-a170c20195cd — Projeto Supabase: qjyhapffwdwagkpizlhc -->

# Edge Functions — BEARTEC COMERCIO PRO CLOUD

Assinatura do sistema: `2dfce9de-de4b-57ae-a291-a170c20195cd` · Projeto Supabase: `qjyhapffwdwagkpizlhc` · URL: `https://qjyhapffwdwagkpizlhc.supabase.co`

## Funções

| Função | Método | Finalidade |
| --- | --- | --- |
| `create-checkout` | POST | Cria link InfinitePay de licença (`license`) ou de pedido (`order`). |
| `infinitepay-webhook` | POST | Confirma pagamentos validando com `payment_check` e chama as RPCs de ativação/confirmação. |
| `r2-presigned-url` | POST | Gera URL presignada de PUT (15 min) para imagens no Cloudflare R2. |
| `release-reservations` | GET/POST | Libera reservas expiradas via `release_expired_reservations()` (exige `x-admin-secret`). |

Módulos compartilhados em `_shared/`: `cors.ts`, `supabase.ts` (service role), `infinitepay.ts`, `sigv4.ts`.

> **Importante (InfinitePay):** não existe sandbox — o ambiente é `production`. O webhook **não** é cadastrado no painel; a URL `${SUPABASE_URL}/functions/v1/infinitepay-webhook` é enviada no campo `webhook_url` de cada cobrança. Não há secret de assinatura: toda notificação é validada chamando `payment_check`. Respostas：`200 {success:true,message:null}` (aceito) ou `400 {success:false,message}` (erro).

## 1. Pré-requisitos

```bash
supabase login
supabase link --project-ref qjyhapffwdwagkpizlhc
```

## 2. Configurar Secrets

Values reais nunca devem ir para o repositório — apenas para os Secrets do Supabase.

```bash
supabase secrets set \
  SUPABASE_URL=https://qjyhapffwdwagkpizlhc.supabase.co \
  SUPABASE_SERVICE_ROLE_KEY=<service_role_key> \
  PLATFORM_INFINITETAG='$fabiosilvaanjos' \
  PLATFORM_INFINITEPAY_HANDLE=fabiosilvaanjos \
  INFINITEPAY_API_TOKEN=<inchk_...> \
  INFINITEPAY_WEBHOOK_SECRET=none \
  INFINITEPAY_ENV=production \
  INFINITEPAY_BASE_URL=https://api.checkout.infinitepay.io \
  R2_ACCOUNT_ID=6ee61b5b137e2181e98629d76441734b \
  R2_ACCESS_KEY_ID=<r2_access_key_id> \
  R2_SECRET_ACCESS_KEY=<r2_secret_access_key> \
  R2_BUCKET=mercearia-pro-cloud \
  R2_PUBLIC_DOMAIN=https://pub-6209fd43ea2b4291995c20a244fc8f05.r2.dev \
  --project-ref qjyhapffwdwagkpizlhc
```

`INFINITEPAY_WEBHOOK_SECRET` fica configurado como `none` apenas para compatibilidade documental: a validação é feita por `payment_check`, não por HMAC.

## 3. Deploy

```bash
cd supabase/functions

supabase functions deploy create-checkout --project-ref qjyhapffwdwagkpizlhc
supabase functions deploy infinitepay-webhook --project-ref qjyhapffwdwagkpizlhc
supabase functions deploy r2-presigned-url --project-ref qjyhapffwdwagkpizlhc
supabase functions deploy release-reservations --project-ref qjyhapffwdwagkpizlhc
```

Deploy local (opcional):

```bash
supabase functions serve --project-ref qjyhapffwdwagkpizlhc
```

## 4. Testes com curl

Base: `https://qjyhapffwdwagkpizlhc.supabase.co/functions/v1`

### 4.1 Licença mensal/anual

```bash
curl -i -X POST 'https://qjyhapffwdwagkpizlhc.supabase.co/functions/v1/create-checkout' \
  -H 'Content-Type: application/json' \
  -d '{
    "action": "license",
    "merchantId": "00000000-0000-4000-8000-000000000000",
    "plan": "monthly",
    "origin": "https://bigfatalbear.github.io/mercearia-pro-cloud/"
  }'
# -> 200 {"url":"https://...","order_nsu":"LIC-<merchantId>-<timestamp>"}
```

### 4.2 Pedido

```bash
curl -i -X POST 'https://qjyhapffwdwagkpizlhc.supabase.co/functions/v1/create-checkout' \
  -H 'Content-Type: application/json' \
  -d '{"action":"order","merchantId":"<merchant-id>","orderNsu":"ORD-..."}'
# -> 200 {"url":"https://..."}
```

### 4.3 Webhook

```bash
curl -i -X POST 'https://qjyhapffwdwagkpizlhc.supabase.co/functions/v1/infinitepay-webhook' \
  -H 'Content-Type: application/json' \
  -d '{
    "type": "paid",
    "data": {
      "order_nsu": "LIC-<merchantId>-<timestamp>",
      "transaction_nsu": "123456789",
      "invoice_slug": "slug-da-cobranca",
      "paid_amount": 3900
    }
  }'
# -> 200 {"success":true,"message":null}
```

### 4.4 URL presignada de imagem

```bash
curl -i -X POST 'https://qjyhapffwdwagkpizlhc.supabase.co/functions/v1/r2-presigned-url' \
  -H 'Content-Type: application/json' \
  -d '{
    "merchantId": "<merchant-id>",
    "kind": "product",
    "productId": "<product-id>",
    "contentType": "image/webp"
  }'
# -> 200 {"uploadUrl":"https://<account>.r2.cloudflarestorage.com/...","publicUrl":"https://pub-...r2.dev/...","key":"..."}
```

Upload (o header `x-amz-content-sha256` é obrigatório porque foi assinado):

```bash
curl -i -X PUT '<uploadUrl>' \
  -H 'x-amz-content-sha256: UNSIGNED-PAYLOAD' \
  -H 'Content-Type: image/webp' \
  --data-binary '@imagem.webp'
```

### 4.5 Liberação de reservas (cron)

```bash
curl -i -X POST 'https://qjyhapffwdwagkpizlhc.supabase.co/functions/v1/release-reservations' \
  -H "x-admin-secret: $SUPABASE_SERVICE_ROLE_KEY"
# -> 200 {"released":3}
```

Sem o header correto: `401 {"success":false,"message":"Não autorizado"}`.

## 5. Agendamento via GitHub Actions (a cada 5 minutos)

Crie `.github/workflows/release-reservations.yml` no repositório e cadastre o secret do repositório `SUPABASE_SERVICE_ROLE_KEY` (Settings → Secrets and variables → Actions):

```yaml
name: Release expired reservations

on:
  schedule:
    - cron: '*/5 * * * *'
  workflow_dispatch:

jobs:
  release:
    runs-on: ubuntu-latest
    timeout-minutes: 5
    steps:
      - name: Chamar Edge Function
        run: |
          curl --fail --silent --show-error \
            -X POST \
            -H 'Content-Type: application/json' \
            -H "x-admin-secret: ${{ secrets.SUPABASE_SERVICE_ROLE_KEY }}" \
            'https://qjyhapffwdwagkpizlhc.supabase.co/functions/v1/release-reservations'
```

O `x-admin-secret` é comparado com `SUPABASE_SERVICE_ROLE_KEY` dentro da função; por isso o valor precisa ser idêntico ao Secret configurado no Supabase (item 2). GitHub Actions agenda em UTC; `*/5 * * * *` executa a cada 5 minutos.

## 6. RPCs esperadas no banco

- `activate_license(p_merchant uuid, p_plan text, p_order_nsu text, p_paid_amount_cents integer)`
- `confirm_order_payment(p_order_nsu text, p_transaction_nsu text, p_invoice_slug text, p_paid_amount_cents integer)`
- `release_expired_reservations()` — retorna a quantidade de reservas liberadas.

Tabelas utilizadas: `merchants`, `orders`, `order_items`, `license_payments`.

> Detalhe de idempotência: `create-checkout` insere `license_payments` com `status='pending'`. Como `activate_license()` não ativa quando já existe linha com o mesmo `order_nsu`, o webhook remove essa linha pendente logo antes de chamar a RPC; a RPC então grava a linha como `paid`. Webhooks repetidos são ignorados com segurança (a RPC retorna sem renovar).
