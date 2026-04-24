let cfg = {}

// ── Inicialización ────────────────────────────────────────────────────────────

async function init() {
  cfg = await api.config.read()
  fillForm(cfg)
  updateLogoPreview(cfg.logo_path)

  const status = await api.agent.status()
  setStatus(status)

  api.agent.onLog(appendLog)
  api.agent.onStatus(setStatus)

  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab))
  })
}

// ── Tabs ──────────────────────────────────────────────────────────────────────

function switchTab(name) {
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'))
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'))
  document.getElementById(`tab-${name}`).classList.add('active')
  document.querySelector(`[data-tab="${name}"]`).classList.add('active')
}

// ── Form ──────────────────────────────────────────────────────────────────────

const FIELDS = [
  'empresa_nombre', 'empresa_tipo_venta', 'empresa_dir1', 'empresa_dir2',
  'empresa_telefonos', 'empresa_leyenda',
  'server_url', 'reconnect_delay',
  'printer_type', 'printer_name', 'printer_port', 'printer_baudrate',
]

function fillForm(c) {
  FIELDS.forEach(id => {
    const el = document.getElementById(id)
    if (el && c[id] !== undefined) el.value = c[id]
  })
}

function readForm() {
  const out = { ...cfg }
  FIELDS.forEach(id => {
    const el = document.getElementById(id)
    if (!el) return
    out[id] = el.type === 'number' ? Number(el.value) : el.value
  })
  return out
}

// ── Logo ──────────────────────────────────────────────────────────────────────

async function selectLogo() {
  const filePath = await api.logo.select()
  if (!filePath) return
  cfg.logo_path = filePath
  updateLogoPreview(filePath)
  showSaveMsg('Logo seleccionado — guarda los cambios')
}

function updateLogoPreview(filePath) {
  const el = document.getElementById('logo-preview')
  if (filePath && filePath.trim()) {
    el.innerHTML = `<img src="file:///${filePath.replace(/\\/g, '/')}" alt="Logo" />`
  } else {
    el.textContent = 'Sin logo'
  }
}

// ── Config save ───────────────────────────────────────────────────────────────

async function saveConfig() {
  cfg = readForm()
  await api.config.write(cfg)
  showSaveMsg('Guardado correctamente')
}

function showSaveMsg(msg) {
  const el = document.getElementById('save-msg')
  el.textContent = msg
  setTimeout(() => { el.textContent = '' }, 3000)
}

// ── Agente ────────────────────────────────────────────────────────────────────

async function toggleAgent() {
  const status = await api.agent.status()
  if (status === 'running') {
    await api.agent.stop()
  } else {
    await saveConfig()
    await api.agent.start()
    switchTab('log')
  }
}

async function testPrint() {
  await saveConfig()
  await api.agent.test()
  switchTab('log')
}

function setStatus(status) {
  const badge = document.getElementById('status-badge')
  const text  = document.getElementById('status-text')
  const btn   = document.getElementById('btn-toggle')

  if (status === 'running') {
    badge.className = 'status-badge running'
    text.textContent = 'Corriendo'
    btn.textContent = 'Detener agente'
    btn.classList.add('danger')
  } else {
    badge.className = 'status-badge stopped'
    text.textContent = 'Detenido'
    btn.textContent = 'Iniciar agente'
    btn.classList.remove('danger')
  }
}

// ── Log ───────────────────────────────────────────────────────────────────────

function appendLog(text) {
  const box = document.getElementById('log-box')
  // Colorear líneas según contenido
  const colored = text
    .replace(/.*Conectado.*/g,    m => `<span class="log-green">${m}</span>`)
    .replace(/.*impreso OK.*/g,   m => `<span class="log-green">${m}</span>`)
    .replace(/.*Error.*/g,        m => `<span class="log-red">${m}</span>`)
    .replace(/.*Sin conexion.*/g, m => `<span class="log-red">${m}</span>`)
    .replace(/.*recibido.*/g,     m => `<span class="log-cyan">${m}</span>`)
    .replace(/.*iniciado.*/gi,    m => `<span class="log-yellow">${m}</span>`)

  box.innerHTML += colored
  box.scrollTop = box.scrollHeight
}

function clearLog() {
  document.getElementById('log-box').innerHTML = ''
}

// ── Boot ──────────────────────────────────────────────────────────────────────
init()
