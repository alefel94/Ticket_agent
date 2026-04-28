const { app, BrowserWindow, ipcMain, dialog, Tray, Menu, nativeImage, Notification } = require('electron')
const { spawn, execSync } = require('child_process')
const path = require('path')
const fs = require('fs')
const os = require('os')

const CONFIG_PATH  = path.join(os.homedir(), '.ticket-agent.json')
const HISTORY_PATH = path.join(os.homedir(), '.ticket-agent-history.json')

const RESTART_DELAY = 5000  // ms antes de reiniciar el agente tras un crash

let mainWindow    = null
let agentProcess  = null
let tray          = null
let isQuitting    = false
let manualStop    = false   // true cuando el usuario detiene el agente a propósito
let restartTimer  = null

// ── Ventana ───────────────────────────────────────────────────────────────────

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 860,
    height: 640,
    minWidth: 760,
    minHeight: 540,
    frame: false,
    backgroundColor: '#0f0f1a',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'))

  // Arrancar el agente en cuanto el renderer esté listo
  mainWindow.webContents.once('did-finish-load', () => {
    startAgent()
  })

  mainWindow.on('close', (e) => {
    if (!isQuitting) {
      e.preventDefault()
      mainWindow.hide()
    }
  })
}

// ── Tray ──────────────────────────────────────────────────────────────────────

function createTray() {
  const iconPath = path.join(__dirname, '..', 'assets', 'LaFortaleza.jpeg')
  let icon
  try {
    icon = nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 })
  } catch {
    icon = nativeImage.createEmpty()
  }

  tray = new Tray(icon)
  tray.setToolTip('Ticket Agent')
  tray.on('click', () => {
    if (!mainWindow) return
    mainWindow.isVisible() ? mainWindow.focus() : mainWindow.show()
  })

  updateTrayMenu()
}

function updateTrayMenu() {
  if (!tray) return
  const running = !!agentProcess
  const menu = Menu.buildFromTemplate([
    { label: running ? '● Agente corriendo' : '○ Agente detenido', enabled: false },
    { type: 'separator' },
    { label: 'Mostrar ventana', click: () => mainWindow?.show() },
    { type: 'separator' },
    {
      label: running ? 'Detener agente' : 'Iniciar agente',
      click: running ? () => stopAgent(true) : () => startAgent(),
    },
    { type: 'separator' },
    {
      label: 'Salir completamente',
      click: () => { isQuitting = true; stopAgent(true); app.quit() },
    },
  ])
  tray.setContextMenu(menu)
}

// ── Agente ────────────────────────────────────────────────────────────────────

function sendLog(text) {
  if (mainWindow) mainWindow.webContents.send('agent:log', text)

  if (Notification.isSupported()) {
    if (text.includes('impreso OK')) {
      const match = text.match(/Ticket #(\d+)/)
      new Notification({
        title: 'Ticket impreso',
        body: match ? `Pedido #${match[1]} enviado a la impresora` : 'Ticket enviado',
        silent: true,
      }).show()
    }
    if (text.includes('PAPEL AGOTADO')) {
      new Notification({
        title: '⚠ Papel agotado',
        body: 'La impresora se quedó sin papel. Agrega papel para continuar.',
      }).show()
    }
  }
}

function startAgent() {
  if (agentProcess) return
  if (restartTimer) { clearTimeout(restartTimer); restartTimer = null }

  manualStop = false
  agentProcess = spawn('ticket-agent', ['start'], { shell: true, env: process.env })

  agentProcess.stdout.on('data', (d) => sendLog(d.toString()))
  agentProcess.stderr.on('data', (d) => sendLog(d.toString()))

  agentProcess.on('exit', (code) => {
    agentProcess = null
    if (mainWindow) mainWindow.webContents.send('agent:status', 'stopped')
    updateTrayMenu()

    if (isQuitting || manualStop) return

    // Crash inesperado — reiniciar automáticamente
    const msg = `\nAgente caido (codigo ${code ?? '?'}). Reiniciando en ${RESTART_DELAY / 1000}s...\n`
    sendLog(msg)
    restartTimer = setTimeout(startAgent, RESTART_DELAY)
  })

  if (mainWindow) mainWindow.webContents.send('agent:status', 'running')
  updateTrayMenu()
}

function stopAgent(manual = false) {
  if (restartTimer) { clearTimeout(restartTimer); restartTimer = null }
  if (!agentProcess) return
  manualStop = manual
  agentProcess.kill()
  agentProcess = null
  updateTrayMenu()
}

function restartAgent() {
  const wasRunning = !!agentProcess
  stopAgent(true)           // detener sin auto-restart
  if (wasRunning) {
    restartTimer = setTimeout(() => startAgent(), 1500)
  }
}

// ── App ready ─────────────────────────────────────────────────────────────────

app.whenReady().then(() => {
  createWindow()
  createTray()

  ipcMain.handle('config:read', () => {
    try {
      if (!fs.existsSync(CONFIG_PATH)) return {}
      return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'))
    } catch { return {} }
  })

  ipcMain.handle('config:write', (_, cfg) => {
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(cfg, null, 2), 'utf8')
    return true
  })

  ipcMain.handle('logo:select', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Seleccionar logo',
      filters: [{ name: 'Imagenes', extensions: ['png', 'jpg', 'jpeg'] }],
      properties: ['openFile'],
    })
    if (result.canceled) return null
    return result.filePaths[0]
  })

  // El start/stop manual desde el renderer marca manualStop correctamente
  ipcMain.handle('agent:start',   () => { startAgent();       return true })
  ipcMain.handle('agent:stop',    () => { stopAgent(true);    return true })
  ipcMain.handle('agent:restart', () => { restartAgent();     return true })
  ipcMain.handle('agent:status',  () => agentProcess ? 'running' : 'stopped')
  ipcMain.handle('agent:test', () => {
    const proc = spawn('ticket-agent', ['test-print'], { shell: true })
    proc.stdout.on('data', (d) => sendLog(d.toString()))
    proc.stderr.on('data', (d) => sendLog(d.toString()))
  })

  ipcMain.handle('printers:list', () => {
    try {
      const out = execSync(
        'powershell -NoProfile -Command "Get-Printer | Select-Object -ExpandProperty Name"',
        { encoding: 'utf8', timeout: 6000 }
      )
      return out.trim().split('\n').map(s => s.trim()).filter(Boolean)
    } catch { return [] }
  })

  ipcMain.handle('ports:list', () => {
    try {
      const out = execSync(
        'powershell -NoProfile -Command "Get-WMIObject Win32_SerialPort | ForEach-Object { $_.DeviceID }"',
        { encoding: 'utf8', timeout: 6000 }
      )
      return out.trim().split('\n').map(s => s.trim()).filter(Boolean)
    } catch { return [] }
  })

  ipcMain.handle('history:read', () => {
    try {
      if (!fs.existsSync(HISTORY_PATH)) return []
      return JSON.parse(fs.readFileSync(HISTORY_PATH, 'utf8'))
    } catch { return [] }
  })

  ipcMain.handle('history:clear', () => {
    fs.writeFileSync(HISTORY_PATH, '[]', 'utf8')
    return true
  })

  ipcMain.handle('autostart:get', () => app.getLoginItemSettings().openAtLogin)
  ipcMain.handle('autostart:set', (_, enabled) => {
    app.setLoginItemSettings({ openAtLogin: enabled })
    return true
  })

  ipcMain.on('window:minimize', () => mainWindow?.minimize())
  ipcMain.on('window:maximize', () =>
    mainWindow?.isMaximized() ? mainWindow.unmaximize() : mainWindow.maximize()
  )
  ipcMain.on('window:close', () => mainWindow?.hide())
})

app.on('before-quit', () => { isQuitting = true; stopAgent(true) })
app.on('window-all-closed', () => {})
