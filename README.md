# ticket-agent

Agente de impresión de tickets térmicos via Socket.IO. Corre en la computadora del local y escucha pedidos del backend en tiempo real.

---

## Requisitos

- Python 3.9 o superior
- Impresora térmica instalada en Windows (Panel de Control > Dispositivos)

---

## Instalación

```bash
pip install -e .
```

Eso instala el comando `ticket-agent` globalmente.

---

## Configuración

```bash
# Ver configuración actual
ticket-agent cfg show

# URL del servidor (backend de tu plataforma)
ticket-agent cfg set server_url http://localhost:3000

# Nombre exacto de la impresora en Windows
ticket-agent cfg set printer_type win32
ticket-agent cfg set printer_name "POS58 Printer"

# Ruta al logo de la empresa (PNG o JPEG)
ticket-agent cfg set logo_path "C:/ruta/a/tu/logo.jpeg"
```

La configuración se guarda en `C:\Users\TuUsuario\.ticket-agent.json`.

---

## Uso

```bash
# Iniciar el agente (escucha pedidos del servidor)
ticket-agent start

# Enviar un ticket de prueba directo a la impresora
ticket-agent test-print
```

---

## Estructura del pedido (JSON)

El backend debe emitir el evento `imprimir_ticket` con este formato:

```json
{
  "id": 123,
  "nombre_comercial": "CARNICERIA EL RANCHO",
  "rfc": "CRA-850312-AB3",
  "domicilio": "Av. Patria #1452, Zapopan, Jal.",
  "telefono": "3312345678",
  "fecha": "24/04/2026",
  "ruta": "Ruta 3 - Norte",
  "condiciones_pago": "Credito 15 dias",
  "items": [
    {
      "descripcion": "Res Molida",
      "kg": 5.5,
      "precio_kg": 120.00,
      "total": 660.00
    }
  ],
  "total": 660.00
}
```

---

## Servidor de pruebas (para desarrollo)

Requiere Node.js instalado.

```bash
cd test_server
npm install
node server.js
```

Presiona **ENTER** en esa terminal para enviar un pedido de prueba.

---

## Cambiar a producción

```bash
ticket-agent cfg set server_url https://tu-plataforma.com
ticket-agent start
```
