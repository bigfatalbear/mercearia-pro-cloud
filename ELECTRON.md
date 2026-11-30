# BEARTEC COMERCIO PRO CLOUD — PWA e aplicativo desktop (Electron)

Assinatura de propriedade (UUID v5): `2dfce9de-de4b-57ae-a291-a170c20195cd`

Este documento explica como executar o projeto no navegador, instalá-lo como PWA e gerar/rodar o aplicativo desktop no Windows.

---

## 1. Pré-requisitos (Windows)

1. Instale o **Node.js 20 LTS ou superior** (https://nodejs.org/).
2. Instale o **Git** (https://git-scm.com/) e clone o repositório.
3. Abra o **PowerShell** na pasta do projeto e instale as dependências uma vez:

```powershell
cd .\mercearia-pro-cloud
npm install
```

4. Copie `.env.example` para `.env.local` e preencha as chaves do Supabase (`VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`).

> O `npm install` é necessário apenas na primeira vez (ou após alterar `package.json`).

---

## 2. Rodando no navegador (modo web)

```powershell
npm run dev
```

O Vite sobe em **http://localhost:5173**. A URL pública do PWA é:

**https://bigfatalbear.github.io/mercearia-pro-cloud/**

Detalhes importantes:

- O `vite.config.ts` usa `base: './'`: todos os assets são relativos, por isso o projeto funciona junto ao caminho do GitHub Pages sem quebrar.
- O roteamento é por **hash** (`#/`), por exemplo `#/painel` e `#/loja/demo`. Isso evita erros 404 ao recarregar uma rota em hospedagem estática.
- O `manifest.webmanifest` declara `start_url: "./"`, `scope: "./"`, `display: "standalone"` e os atalhos **Painel** (`#/painel`) e **Vitrine** (`#/loja/demo`).

### Instalar como PWA

- **Android (Chrome):** abra a URL → menu ⋮ → *Instalar aplicativo*.
- **iOS (Safari):** abra a URL → botão *Compartilhar* → *Adicionar à Tela de Início*.
- **Desktop (Chrome/Edge):** clique no ícone de instalação na barra de endereço ou em *Instalar BEARTEC COMERCIO PRO CLOUD* no menu do navegador.

O `public/sw.js` usa o cache versionado `mercearia-pro-cloud-v1` e precarrega `./`, `./index.html`, `./manifest.webmanifest`, `./icon.svg` e `./offline.html`. Ao publicar uma nova versão, incrementar o sufixo `_v1` no `CACHE_NAME` invalida os caches antigos. O app também escuta a mensagem `SKIP_WAITING` para ativar atualizações imediatamente.

Estratégias do Service Worker:

| Tipo de requisição | Estratégia |
| --- | --- |
| Assets e navegação (app shell) | cache-first, com revalidação silenciosa |
| Dados do Supabase | network-first com fallback de cache |
| Imagens de produtos | stale-while-revalidate |
| Checkout (`checkout.infinitepay.io` ou `/functions/v1/create-checkout`) | **nunca** em cache — sempre rede |

Se não houver conexão, a navegação cai em `public/offline.html`, que exibe "Você está offline" e o botão **Tentar novamente**.

**Dados offline:** o catálogo e as filas de sincronização são gravados pelo código JavaScript do app no IndexedDB `mercearia_pro_cloud_db` (declarado em `src/core/config.ts`). O Service Worker não substitui esse banco — ele apenas guarda o shell e respostas HTTP.

---

## 3. Rodando o Electron em desenvolvimento

```powershell
npm run build
npm run electron:dev
```

- `npm run build` gera a pasta `dist/` (necessária para o ícone e para o modo de produção).
- `npm run electron:dev` executa `electron .`. Como o app não está empacotado, `process.env.NODE_ENV` é tratado como `development` e a janela carrega **http://localhost:5173**. Portanto, mantenha `npm run dev` rodando em outro terminal, ou defina `NODE_ENV=production` para carregar o `dist/index.html` local.

> Dica (PowerShell): `$env:NODE_ENV="production"; npm run electron:dev` força o carregamento de `dist/index.html` via `file://`.

A janela abre com **1280×800**, menu mínimo (Arquivo, Visualizar, Ajuda) e `contextIsolation` ativado. Links externos, como o checkout da InfinitePay, são abertos no navegador padrão do sistema.

---

## 4. Gerando o instalador no Windows

```powershell
npm run build
npm run electron:build
```

O script `electron:build` roda `electron-builder --win nsis`. O instalador `.exe` aparece em **`dist-electron/`**.

Configuração relevante em `package.json`:

- `appId`: `com.merceariaprocloud.desktop`
- `productName`: `BEARTEC COMERCIO PRO CLOUD`
- `win.icon`: `public/icon-512.png` (gerado a partir de `public/icon.svg`)
- `nsis.createDesktopShortcut: true` → **o atalho da Área de Trabalho é criado pelo NSIS durante a instalação**, com o nome `BEARTEC COMERCIO PRO CLOUD`
- `nsis.createStartMenuShortcut: true` → também cria entrada no menu Iniciar
- `extraResources`: copia a pasta `data/` para `resources/data`

> Não tente criar o atalho da Área de Trabalho dentro de `electron/main.cjs` com `app.setLoginItemSettings` (isso serve para inicialização automática, não para atalhos). O atalho é responsabilidade do instalador NSIS.

---

## 5. Diretório local de dados

O main process cria, na inicialização, o diretório:

```
./data/mercearia-pro-cloud/
```

Ele usa `app.getAppPath()` como raiz e `fs.mkdirSync(..., { recursive: true })`. Em uma instalação empacotada o `app.asar` é somente leitura, então o código tenta, em ordem:

1. `<raiz do app>/data/mercearia-pro-cloud/`
2. `<resources>/data/mercearia-pro-cloud/` (coincide com `extraResources`)
3. `<userData>/data/mercearia-pro-cloud/` (pasta gravável do perfil do usuário)

O caminho escolhido é exposto ao renderer por IPC:

```js
// main.cjs
ipcMain.handle('get-data-dir', () => dataDir);

// preload.cjs
contextBridge.exposeInMainWorld('desktopAPI', {
  isDesktop: true,
  getDataDir: () => ipcRenderer.invoke('get-data-dir'),
});
```

No frontend:

```js
if (window.desktopAPI?.isDesktop) {
  const dir = await window.desktopAPI.getDataDir();
  console.log('Dados locais em:', dir);
}
```

No código do app, o caminho também está documentado como `STORAGE_PATHS.desktopLocalDir` em `src/core/config.ts`.

---

## 6. Solução de problemas

- **Tela branca no Electron dev:** confirme que `npm run dev` está ativo na porta 5173 ou que `npm run build` foi executado.
- **Ícone ausente:** gere `public/icon-192.png` e `public/icon-512.png` a partir de `public/icon.svg` antes de `npm run electron:build` (o `win.icon` aponta para o PNG 512).
- **Cache antigo do PWA:** no DevTools → Application → Service Workers → *Unregister*, ou incremente `CACHE_NAME` em `sw.js`.
- **Sem atalho na Área de Trabalho:** reinstale usando o `.exe` gerado pelo NSIS; o atalho é criado pelo instalador, não pelo código em execução.
- **Dados offline:** limpar os dados do site no navegador também apaga o IndexedDB `mercearia_pro_cloud_db`.
