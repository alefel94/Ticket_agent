let cfg = {}

// ── Inicialización ────────────────────────────────────────────────────────────

async function init() {
  cfg = await api.config.read()
  fillForm(cfg)

  const status = await api.agent.status()
  setStatus(status)

  api.agent.onLog(appendLog)
  api.agent.onStatus(setStatus)

  // Autostart — leer estado actual del OS y reflejar en el checkbox
  const autostartEnabled = await api.autostart.get()
  document.getElementById('autostart').checked = autostartEnabled
  document.getElementById('autostart').addEventListener('change', async (e) => {
    await api.autostart.set(e.target.checked)
  })

  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab))
  })

  document.getElementById('btn-minimize').addEventListener('click', () => api.window.minimize())
  document.getElementById('btn-maximize').addEventListener('click', () => api.window.maximize())
  document.getElementById('btn-close').addEventListener('click',    () => api.window.close())

  // Impresora — cargar dispositivos y manejar cambio de tipo
  await loadPrinterDevices()
  updatePrinterFields()
  document.getElementById('printer_type').addEventListener('change', updatePrinterFields)
  document.getElementById('btn-refresh-printers').addEventListener('click', loadPrinterDevices)

  document.getElementById('btn-toggle').addEventListener('click', toggleAgent)
  document.getElementById('btn-test').addEventListener('click',   testPrint)
  document.getElementById('btn-save').addEventListener('click',   saveConfig)
  document.getElementById('btn-clear-log').addEventListener('click', clearLog)
  document.getElementById('btn-clear-history').addEventListener('click', clearHistory)

  // Actualizar historial cuando llega un ticket impreso
  api.agent.onLog((text) => {
    if (text.includes('impreso OK')) {
      const histTab = document.getElementById('tab-historial')
      if (histTab.classList.contains('active')) loadHistory()
    }
  })
}

// ── Tabs ──────────────────────────────────────────────────────────────────────

function switchTab(name) {
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'))
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'))
  document.getElementById(`tab-${name}`).classList.add('active')
  document.querySelector(`[data-tab="${name}"]`).classList.add('active')
  if (name === 'historial') loadHistory()
  if (name === 'impresora') loadPrinterDevices()
}

// ── Form ──────────────────────────────────────────────────────────────────────

const FIELDS = [
  'server_url', 'auth_token', 'reconnect_delay',
  'printer_type', 'printer_name', 'printer_port', 'printer_baudrate',
  'usb_vendor', 'usb_product',
]

function fillForm(c) {
  FIELDS.forEach(id => {
    const el = document.getElementById(id)
    if (!el || c[id] === undefined) return
    el.value = String(c[id])
  })
}

function readForm() {
  const out = { ...cfg }
  FIELDS.forEach(id => {
    const el = document.getElementById(id)
    if (!el) return
    out[id] = id === 'printer_baudrate' || id === 'reconnect_delay'
      ? Number(el.value)
      : el.value
  })
  return out
}

// ── Config save ───────────────────────────────────────────────────────────────

async function saveConfig() {
  cfg = readForm()
  await api.config.write(cfg)

  const status = await api.agent.status()
  if (status === 'running') {
    showSaveMsg('Guardado — reiniciando agente...')
    await api.agent.restart()
  } else {
    showSaveMsg('Guardado correctamente')
  }
}

function showSaveMsg(msg) {
  const el = document.getElementById('save-msg')
  el.textContent = msg
  setTimeout(() => { el.textContent = '' }, 3000)
}

// ── Agente ────────────────────────────────────────────────────────────────────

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

async function toggleAgent() {
  const status = await api.agent.status()
  if (status === 'running') {
    await api.agent.stop()
  } else {
    await api.agent.start()
    switchTab('log')
  }
}

// ── Log ───────────────────────────────────────────────────────────────────────

function appendLog(text) {
  const box = document.getElementById('log-box')
  const colored = text
    .replace(/.*Conectado.*/g,        m => `<span class="log-green">${m}</span>`)
    .replace(/.*impreso OK.*/g,       m => `<span class="log-green">${m}</span>`)
    .replace(/.*PAPEL RESTAURADO.*/g, m => `<span class="log-green">${m}</span>`)
    .replace(/.*Error.*/g,            m => `<span class="log-red">${m}</span>`)
    .replace(/.*Sin conexion.*/g,     m => `<span class="log-red">${m}</span>`)
    .replace(/.*PAPEL AGOTADO.*/g,    m => `<span class="log-red">${m}</span>`)
    .replace(/.*recibido.*/g,         m => `<span class="log-cyan">${m}</span>`)
    .replace(/.*iniciado.*/gi,        m => `<span class="log-yellow">${m}</span>`)

  box.innerHTML += colored
  box.scrollTop = box.scrollHeight

  // Actualizar badge de impresora según eventos del log (solo mensajes del monitor)
  if (text.includes('IMPRESORA LISTA')) {
    setPrinterStatus('ready')
  } else if (text.includes('IMPRESORA OFFLINE')) {
    setPrinterStatus('offline')
  } else if (text.includes('IMPRESORA ERROR')) {
    setPrinterStatus('error')
  } else if (text.includes('PAPEL AGOTADO')) {
    setPrinterStatus('paper_out')
  } else if (text.includes('PAPEL RESTAURADO')) {
    setPrinterStatus('ready')
  }

  if (text.includes('PAPEL AGOTADO')) {
    const match = text.match(/Ticket #(\d+)/)
    showPaperAlert(match ? `Ticket #${match[1]} en espera` : '')
  }
  if (text.includes('PAPEL RESTAURADO')) {
    hidePaperAlert()
  }
}

function showPaperAlert(detail = '') {
  const alert  = document.getElementById('paper-alert')
  const detailEl = document.getElementById('paper-alert-detail')
  detailEl.textContent = detail || 'Agrega papel a la impresora para continuar'
  alert.classList.remove('hidden')
}

function hidePaperAlert() {
  document.getElementById('paper-alert').classList.add('hidden')
}

function setPrinterStatus(status) {
  const badge = document.getElementById('printer-badge')
  const text  = document.getElementById('printer-text')
  if (!badge || !text) return

  badge.className = `status-badge printer-${status}`
  const labels = {
    ready:     'Impresora lista',
    offline:   'Impresora offline',
    paper_out: 'Sin papel',
    error:     'Impresora error',
    unknown:   'Impresora',
  }
  text.textContent = labels[status] || 'Impresora'
}

function clearLog() {
  document.getElementById('log-box').innerHTML = ''
}

// ── Impresora — detección dinámica ────────────────────────────────────────────

const PRINTER_FIELDS = {
  win32:   ['field-printer-name'],
  serial:  ['field-printer-port', 'field-printer-baudrate'],
  usb:     ['field-usb-vendor', 'field-usb-product'],
  console: [],
}

function updatePrinterFields() {
  const type = document.getElementById('printer_type').value
  const all  = ['field-printer-name', 'field-printer-port',
                 'field-printer-baudrate', 'field-usb-vendor', 'field-usb-product']
  all.forEach(id => {
    const el = document.getElementById(id)
    if (el) el.style.display = (PRINTER_FIELDS[type] || []).includes(id) ? '' : 'none'
  })
}

function populateSelect(id, items, currentVal) {
  const sel = document.getElementById(id)
  if (!sel) return
  sel.innerHTML = ''
  if (!items.length) {
    sel.innerHTML = '<option value="">No se detectaron dispositivos</option>'
    return
  }
  items.forEach(name => {
    const opt = document.createElement('option')
    opt.value = name
    opt.textContent = name
    sel.appendChild(opt)
  })
  // si el valor guardado no está en la lista, agregarlo al inicio
  if (currentVal && !items.includes(currentVal)) {
    const opt = document.createElement('option')
    opt.value = currentVal
    opt.textContent = `${currentVal} (guardada)`
    sel.prepend(opt)
  }
  sel.value = currentVal || items[0] || ''
}

async function loadPrinterDevices() {
  const btn = document.getElementById('btn-refresh-printers')
  if (btn) { btn.textContent = 'Detectando...'; btn.disabled = true }

  try {
    // Preservar la selección actual antes de repoblar
    const selectedPrinter = document.getElementById('printer_name')?.value || cfg.printer_name || ''
    const selectedPort    = document.getElementById('printer_port')?.value  || cfg.printer_port || ''

    const [printers, ports] = await Promise.all([
      api.printers.list(),
      api.printers.ports(),
    ])

    populateSelect('printer_name', printers, selectedPrinter)
    populateSelect('printer_port', ports,    selectedPort)
  } finally {
    if (btn) { btn.textContent = 'Actualizar lista'; btn.disabled = false }
  }
}

// ── Historial ─────────────────────────────────────────────────────────────────

async function loadHistory() {
  const entries = await api.history.read()
  const tbody   = document.getElementById('history-body')
  const empty   = document.getElementById('history-empty')
  const count   = document.getElementById('history-count')

  if (!entries.length) {
    tbody.innerHTML = ''
    empty.style.display = 'block'
    count.textContent = ''
    return
  }

  empty.style.display = 'none'
  count.textContent = `${entries.length} ticket${entries.length !== 1 ? 's' : ''}`

  // Mostrar del más reciente al más antiguo
  tbody.innerHTML = [...entries].reverse().map(e => `
    <tr>
      <td class="dim">${e.timestamp}</td>
      <td class="nota-num">#${e.id}</td>
      <td class="dim">${e.orden || '—'}</td>
      <td>${e.cliente || '—'}</td>
      <td class="right money">$${Number(e.total).toLocaleString('es-MX', { minimumFractionDigits: 2 })}</td>
    </tr>
  `).join('')
}

async function clearHistory() {
  await api.history.clear()
  loadHistory()
}

// ── Boot ──────────────────────────────────────────────────────────────────────
init()
