const {contextBridge} = require('electron');

contextBridge.exposeInMainWorld('chalkflowDesktop', {
  isElectron: true,
  platform: process.platform,
});
