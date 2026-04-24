const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('api', {
  config: {
    read:  ()    => ipcRenderer.invoke('config:read'),
    write: (cfg) => ipcRenderer.invoke('config:write', cfg),
  },
  logo: {
    select: () => ipcRenderer.invoke('logo:select'),
  },
  agent: {
    start:  ()  => ipcRenderer.invoke('agent:start'),
    stop:   ()  => ipcRenderer.invoke('agent:stop'),
    status: ()  => ipcRenderer.invoke('agent:status'),
    test:   ()  => ipcRenderer.invoke('agent:test'),
    onLog:    (cb) => ipcRenderer.on('agent:log',    (_, v) => cb(v)),
    onStatus: (cb) => ipcRenderer.on('agent:status', (_, v) => cb(v)),
  },
  window: {
    minimize: () => ipcRenderer.send('window:minimize'),
    maximize: () => ipcRenderer.send('window:maximize'),
    close:    () => ipcRenderer.send('window:close'),
  },
})
