const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('pet', {
  onState: (cb) => ipcRenderer.on('pet:state', (_, s) => cb(s)),
  onSkin:  (cb) => ipcRenderer.on('pet:skin',  (_, s) => cb(s)),
  onSay:   (cb) => ipcRenderer.on('pet:say',   (_, m) => cb(m)),
  hover:     (over) => ipcRenderer.send('pet:hover', over),
  dragStart: () => ipcRenderer.send('pet:dragStart'),
  dragMove:  () => ipcRenderer.send('pet:dragMove'),
  dragEnd:   () => ipcRenderer.send('pet:dragEnd'),
  click:     () => ipcRenderer.send('pet:click'),
  menu:      () => ipcRenderer.send('pet:menu'),
  openUrl:   (url) => ipcRenderer.send('pet:openUrl', url),
  muteTitle: (id) => ipcRenderer.send('pet:muteTitle', id),
});
