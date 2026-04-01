const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  start: () => ipcRenderer.invoke('start-miner'),
  stop: () => ipcRenderer.invoke('stop-miner'),
  quitApp: () => ipcRenderer.invoke('quit-app'),
  getSettings: () => ipcRenderer.invoke('get-settings'),
  saveSettings: (settings) => ipcRenderer.invoke('save-settings', settings),
  
  onLog: (callback) => ipcRenderer.on('log', (event, data) => callback(data)),
  onMinerStatus: (callback) => ipcRenderer.on('miner-status', (event, isMining) => callback(isMining)),
  onHashrateStats: (callback) => ipcRenderer.on('hashrate-stats', (event, stats) => callback(stats)),
  onHardwareStats: (callback) => ipcRenderer.on('hardware-stats', (event, stats) => callback(stats)),
  onEarningsStats: (callback) => ipcRenderer.on('earnings-stats', (event, stats) => callback(stats))
});