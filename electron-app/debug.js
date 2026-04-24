const fs = require('fs')
const os = require('os')

const info = {
  processType: process.type,
  electronFromNpm: (() => { const e = require('electron'); return typeof e === 'string' ? 'path:' + e.slice(-30) : 'obj:' + Object.keys(e || {}).slice(0,5).join(',') })(),
}

// Try accessing via process.electronBinding (older API)
try { info.electronBinding = typeof process.electronBinding } catch(e) { info.electronBinding = 'error: ' + e.message }

// Try accessing global electron APIs
info.globalApp = typeof (global.app || {})
info.processElectronNamespace = typeof process._linkedBinding

// Try _linkedBinding (modern Electron way)
try {
  const appBind = process._linkedBinding('electron_browser_app')
  info.linkedBindingApp = Object.keys(appBind || {}).slice(0, 5)
} catch(e) { info.linkedBindingApp = 'error: ' + e.message }

fs.writeFileSync(os.homedir() + '/electron-debug.json', JSON.stringify(info, null, 2))
process.exit(0)
