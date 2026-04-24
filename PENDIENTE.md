# Estado del proyecto — Ticket Agent

## Lo que ya funciona

### Agente Python (`ticket_agent/`)
- Recibe pedidos por Socket.IO y los imprime en la POS58
- CLI: `ticket-agent start`, `ticket-agent test-print`, `ticket-agent cfg show/set`
- Imprime: logo, datos de empresa, tabla de productos, total, leyenda y QR
- Config guardada en `~/.ticket-agent.json`
- Instalable con `pip install -e .`

### Servidor de pruebas (`test_server/`)
- Mock Socket.IO en puerto 3000, envía pedido al presionar ENTER

### App Electron (`electron-app/`) — código completo
- `main.js` — lógica principal: IPC, config, logo, spawn del agente, ventana frameless
- `preload.js` — expone la API al renderer vía contextBridge
- `renderer/index.html` — UI con 4 tabs (Empresa, Conexión, Impresora, Log)
- `renderer/style.css` — tema oscuro
- `renderer/app.js` — lógica del frontend: leer/guardar config, toggle agente, preview logo, colorización del log

---

## Lo que falta

### 1. Verificar que la app Electron abre correctamente

El problema encontrado: al lanzar Electron desde el entorno del asistente (bash/PowerShell sandbox),
`require('electron')` devuelve el path del ejecutable en lugar de la API, y `process.type` es undefined.

**Probable causa:** El ambiente de Claude Code no permite inicializar la GUI de Chromium completamente.

**Solución:** Abrir una terminal de Windows normal (cmd o PowerShell) y correr:

```cmd
cd C:\Users\Desarrollo\OneDrive\Desktop\impresora\electron-app
npm start
```

Si abre la ventana con las 4 tabs, el problema era solo el ambiente del asistente y **ya está listo**.

---

### 2. Si `npm start` falla — reinstalar Electron

```cmd
cd electron-app
rmdir /s /q node_modules
npm install
npm start
```

---

### 3. Si persiste — actualizar Electron a v30

Electron 28.3.3 puede tener un bug en Windows con `require('electron')` en el proceso principal.
Versiones más recientes lo tienen corregido.

```cmd
cd electron-app
npm install --save-dev electron@^30.0.0
npm start
```

No se necesita cambiar nada más en el código.

---

### 4. Botón "Guardar" (verificar que persiste bien)

Una vez que la app abre, probar:
1. Tab **Empresa** → editar datos → clic en **Guardar cambios**
2. Cerrar y volver a abrir la app
3. Verificar que los datos siguen ahí (se guardan en `~/.ticket-agent.json`)

---

### 5. Flujo completo de prueba

```
1. ticket-agent cfg set empresa_nombre "DISTRIBUIDORA DE CARNES..."  (o hacerlo desde la app)
2. Abrir la app Electron  →  Tab Empresa → poner logo
3. Tab Conexión → URL del servidor de producción
4. Tab Impresora → nombre de la impresora en Windows (ej. "POS58 Printer")
5. Clic "Iniciar agente"  →  Tab Log → debe decir "Conectado"
6. Enviar un pedido desde la plataforma → debe imprimir automáticamente
```

---

### 6. (Opcional) Empaquetar para distribución

Para hacer un `.exe` instalable:

```cmd
cd electron-app
npm install --save-dev electron-builder
```

Agregar en `package.json`:
```json
"build": {
  "appId": "com.lafortaleza.ticket-agent",
  "win": { "target": "nsis" }
}
```

Luego:
```cmd
npx electron-builder --win
```

Genera un instalador `.exe` en `dist/`.

---

## Archivos importantes

| Archivo | Descripción |
|---|---|
| `electron-app/main.js` | Proceso principal de Electron |
| `electron-app/preload.js` | Puente main ↔ renderer |
| `electron-app/renderer/index.html` | UI |
| `ticket_agent/config.py` | Defaults y lectura de config |
| `ticket_agent/handlers.py` | Modelos Pydantic + formato del ticket |
| `ticket_agent/printer.py` | Clases de impresora (Win32, Serial, USB) |
| `ticket_agent/agent.py` | Cliente Socket.IO |
| `~/.ticket-agent.json` | Config en tiempo de ejecución |
