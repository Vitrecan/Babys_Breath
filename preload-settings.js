const { contextBridge, ipcRenderer } = require('electron');
const call = (name) => (arg) => ipcRenderer.invoke('settings:' + name, arg);

contextBridge.exposeInMainWorld('api', {
  getState: call('getState'),
  search: call('search'),
  add: call('add'),
  remove: call('remove'),
  toggleMuteTitle: call('toggleMuteTitle'),
  setSound: call('setSound'),
  setStartup: call('setStartup'),
  pickSkin: call('pickSkin'),
  resetSkin: call('resetSkin'),
  test: call('test'),
  hideFor: call('hideFor'),
  showNow: call('showNow'),
});
