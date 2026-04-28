const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('api', {
  config: {
    read:  ()    => ipcRenderer.invoke('config:read'),
    write: (cfg) => ipcRenderer.invoke('config:write', cfg),
  },
  agent: {
    start:   ()  => ipcRenderer.invoke('agent:start'),
    stop:    ()  => ipcRenderer.invoke('agent:stop'),
    restart: ()  => ipcRenderer.invoke('agent:restart'),
    status:  ()  => ipcRenderer.invoke('agent:status'),
    test:   ()  => ipcRenderer.invoke('agent:test'),
    onLog:    (cb) => ipcRenderer.on('agent:log',    (_, v) => cb(v)),
    onStatus: (cb) => ipcRenderer.on('agent:status', (_, v) => cb(v)),
  },
  printers: {
    list: () => ipcRenderer.invoke('printers:list'),
    ports: () => ipcRenderer.invoke('ports:list'),
  },
  history: {
    read:  () => ipcRenderer.invoke('history:read'),
    clear: () => ipcRenderer.invoke('history:clear'),
  },
  autostart: {
    get: ()        => ipcRenderer.invoke('autostart:get'),
    set: (enabled) => ipcRenderer.invoke('autostart:set', enabled),
  },
  window: {
    minimize: () => ipcRenderer.send('window:minimize'),
    maximize: () => ipcRenderer.send('window:maximize'),
    close:    () => ipcRenderer.send('window:close'),
  },
})
