import * as electronNS from 'electron'
const { app, BrowserWindow, ipcMain, dialog } = electronNS
import { spawn } from 'child_process'
import path from 'path'
import fs from 'fs'
import os from 'os'
import { fileURLToPath } from 'url'
const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const CONFIG_PATH = path.join(os.homedir(), '.ticket-agent.json')

let mainWindow = null
let agentProcess = null

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 860,
    height: 640,
    minWidth: 760,
    minHeight: 540,
    frame: false,
    backgroundColor: '#0f0f1a',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'))

  mainWindow.on('closed', () => {
    stopAgent()
    mainWindow = null
  })
}

function sendLog(text) {
  if (mainWindow) mainWindow.webContents.send('agent:log', text)
}

function startAgent() {
  if (agentProcess) return
  agentProcess = spawn('ticket-agent', ['start'], { shell: true, env: process.env })
  agentProcess.stdout.on('data', (d) => sendLog(d.toString()))
  agentProcess.stderr.on('data', (d) => sendLog(d.toString()))
  agentProcess.on('exit', (code) => {
    sendLog(`\nAgente detenido (codigo ${code})\n`)
    agentProcess = null
    if (mainWindow) mainWindow.webContents.send('agent:status', 'stopped')
  })
  if (mainWindow) mainWindow.webContents.send('agent:status', 'running')
}

function stopAgent() {
  if (!agentProcess) return
  agentProcess.kill()
  agentProcess = null
}

app.whenReady().then(() => {
  createWindow()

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

  ipcMain.handle('agent:start',  () => { startAgent(); return true })
  ipcMain.handle('agent:stop',   () => { stopAgent();  return true })
  ipcMain.handle('agent:status', () => agentProcess ? 'running' : 'stopped')
  ipcMain.handle('agent:test', () => {
    const proc = spawn('ticket-agent', ['test-print'], { shell: true })
    proc.stdout.on('data', (d) => sendLog(d.toString()))
    proc.stderr.on('data', (d) => sendLog(d.toString()))
  })

  ipcMain.on('window:minimize', () => mainWindow?.minimize())
  ipcMain.on('window:maximize', () =>
    mainWindow?.isMaximized() ? mainWindow.unmaximize() : mainWindow.maximize()
  )
  ipcMain.on('window:close', () => mainWindow?.close())
})

app.on('window-all-closed', () => { stopAgent(); app.quit() })
