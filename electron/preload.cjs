/*
 * BEARTEC COMERCIO PRO CLOUD — Electron preload (contextBridge)
 * Assinatura de propriedade (UUID v5): 2dfce9de-de4b-57ae-a291-a170c20195cd
 *
 * Expõe window.desktopAPI = { getDataDir(): Promise<string>, isDesktop: true }
 * ao renderer, sem expor Node.js diretamente (contextIsolation habilitado).
 */

'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktopAPI', {
  isDesktop: true,
  getDataDir: () => ipcRenderer.invoke('get-data-dir'),
});
