/*
 * BEARTEC COMERCIO PRO CLOUD — Electron main process
 * Assinatura de propriedade (UUID v5): 2dfce9de-de4b-57ae-a291-a170c20195cd
 *
 * CommonJS. Em produção carrega dist/index.html via file://; em desenvolvimento
 * carrega http://localhost:5173 (controlado por process.env.NODE_ENV).
 * O atalho da Área de Trabalho no Windows é criado pelo instalador NSIS
 * (electron-builder: nsis.createDesktopShortcut = true) — não por este arquivo.
 */

'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { app, BrowserWindow, Menu, dialog, ipcMain, shell } = require('electron');

const SYSTEM_SIGNATURE = '2dfce9de-de4b-57ae-a291-a170c20195cd';
const DEV_SERVER_URL = 'http://localhost:5173';
const DATA_DIR_NAME = path.join('data', 'mercearia-pro-cloud');

/** NODE_ENV define o modo; fora do bundle consideramos desenvolvimento por padrão. */
const NODE_ENV = process.env.NODE_ENV || (app.isPackaged ? 'production' : 'development');
const isDev = NODE_ENV === 'development';

let mainWindow = null;
let dataDir = '';

/**
 * Diretório local de dados: ./data/mercearia-pro-cloud/ na raiz do app
 * (app.getAppPath()). Em builds empacotados o app.asar é somente leitura,
 * então tentamos a pasta resources/data e, por fim, o userData — sempre
 * com fs.mkdirSync(..., { recursive: true }).
 */
function ensureDataDir() {
  const candidates = [
    path.join(app.getAppPath(), DATA_DIR_NAME),
    path.join(process.resourcesPath || path.dirname(app.getAppPath()), DATA_DIR_NAME),
    path.join(app.getPath('userData'), DATA_DIR_NAME),
  ];

  for (const candidate of candidates) {
    try {
      fs.mkdirSync(candidate, { recursive: true });
      return candidate;
    } catch (error) {
      // Tenta o próximo local gravável.
    }
  }

  // Último recurso: ainda assim garante o diretório (falha de forma explícita).
  const fallback = path.join(app.getPath('userData'), DATA_DIR_NAME);
  fs.mkdirSync(fallback, { recursive: true });
  return fallback;
}

function resolveIconPath() {
  const candidates = [
    path.join(__dirname, '..', 'public', 'icon-512.png'),
    path.join(__dirname, '..', 'dist', 'icon-512.png'),
    path.join(app.getAppPath(), 'dist', 'icon-512.png'),
    path.join(__dirname, '..', 'public', 'icon.svg'),
    path.join(__dirname, '..', 'dist', 'icon.svg'),
  ];
  return candidates.find((candidate) => fs.existsSync(candidate)) || candidates[0];
}

function resolveAppUrl() {
  if (isDev) return DEV_SERVER_URL;
  const indexHtml = path.join(__dirname, '..', 'dist', 'index.html');
  const resolved = fs.existsSync(indexHtml)
    ? indexHtml
    : path.join(app.getAppPath(), 'dist', 'index.html');
  return pathToFileURL(resolved).href;
}

function isExternalUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || rawUrl.length === 0) return false;
  if (/^(file:|data:|about:|javascript:)/i.test(rawUrl)) return false;
  return /^https?:\/\//i.test(rawUrl) && !rawUrl.startsWith(DEV_SERVER_URL);
}

function openExternally(rawUrl) {
  if (!isExternalUrl(rawUrl)) return false;
  shell.openExternal(rawUrl).catch(() => undefined);
  return true;
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    title: 'BEARTEC COMERCIO PRO CLOUD',
    icon: resolveIconPath(),
    backgroundColor: '#ffffff',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: false,
    },
  });

  // Checkout InfinitePay e links externos abrem no navegador do sistema.
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (openExternally(url)) event.preventDefault();
  });
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (openExternally(url)) return { action: 'deny' };
    return { action: 'allow' };
  });

  mainWindow.once('ready-to-show', () => {
    if (mainWindow) mainWindow.show();
  });
  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  mainWindow.loadURL(resolveAppUrl()).catch((error) => {
    dialog.showErrorBox(
      'BEARTEC COMERCIO PRO CLOUD',
      'Não foi possível carregar a interface: ' + String(error && error.message ? error.message : error)
    );
  });
}

function buildMenu() {
  const template = [
    {
      label: 'Arquivo',
      submenu: [
        { label: 'Recarregar', accelerator: 'CmdOrCtrl+R', click: () => { if (mainWindow) mainWindow.reload(); } },
        { type: 'separator' },
        { label: 'Sair', accelerator: 'CmdOrCtrl+Q', click: () => app.quit() },
      ],
    },
    {
      label: 'Visualizar',
      submenu: [
        { role: 'togglefullscreen', label: 'Tela cheia' },
        { type: 'separator' },
        { role: 'toggleDevTools', label: 'Ferramentas de desenvolvedor' },
      ],
    },
    {
      label: 'Ajuda',
      submenu: [
        {
          label: 'Sobre o BEARTEC COMERCIO PRO CLOUD',
          click: () => {
            dialog.showMessageBox({
              type: 'info',
              title: 'Sobre',
              message: 'BEARTEC COMERCIO PRO CLOUD',
              detail:
                'Versão ' + app.getVersion() +
                '\nAssinatura de propriedade: ' + SYSTEM_SIGNATURE +
                '\nDados locais: ' + dataDir,
              buttons: ['OK'],
            }).catch(() => undefined);
          },
        },
      ],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

if (typeof app.setAppUserModelId === 'function') {
  app.setAppUserModelId('com.merceariaprocloud.desktop');
}

// Exposto ao renderer via preload: window.desktopAPI.getDataDir()
ipcMain.handle('get-data-dir', () => dataDir);

app.whenReady().then(() => {
  dataDir = ensureDataDir();
  buildMenu();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
