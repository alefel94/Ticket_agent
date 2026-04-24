const { Server } = require("socket.io");

const io = new Server(3000, { cors: { origin: "*" } });

console.log("Servidor de pruebas corriendo en http://localhost:3000");
console.log("Presiona ENTER para enviar un pedido manualmente.\n");

let clientSocket = null;

io.on("connection", (socket) => {
  clientSocket = socket;
  console.log("Agente de impresora conectado");

  socket.on("disconnect", () => {
    console.log("Agente desconectado");
    clientSocket = null;
  });
});

function sendMockOrder() {
  if (!clientSocket) {
    console.log("Sin agente conectado. Levanta ticket-agent primero.");
    return;
  }

  const pedido = {
    id: Math.floor(Math.random() * 9000) + 1000,
    nombre_comercial: "CARNICERIA EL RANCHO",
    rfc: "CRA-850312-AB3",
    domicilio: "Av. Patria #1452, Zapopan, Jal.",
    telefono: "3312345678",
    fecha: new Date().toLocaleDateString("es-MX"),
    ruta: "Ruta 3 - Norte",
    condiciones_pago: "Credito 15 dias",
    items: [
      {
        descripcion: "Res Molida",
        kg: 5.5,
        precio_kg: 120.00,
        total: 660.00,
      },
      {
        descripcion: "Costilla Res",
        kg: 3.2,
        precio_kg: 145.00,
        total: 464.00,
      },
      {
        descripcion: "Pecho Res",
        kg: 2.0,
        precio_kg: 98.50,
        total: 197.00,
      },
    ],
    total: 1321.00,
  };

  console.log(`Enviando pedido para: ${pedido.nombre_comercial}...`);
  clientSocket.emit("imprimir_ticket", pedido);
}

// Envío manual con ENTER
const readline = require("readline");
const rl = readline.createInterface({ input: process.stdin });
rl.on("line", () => sendMockOrder());
