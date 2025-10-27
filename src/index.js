// index.js
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");
const morgan = require("morgan");
require("dotenv").config();

const connectDB = require("./config/db");
const sockets = require("./sockets");
const indexRoutes = require("./routes/index.routes");

const app = express();

// Middlewares
app.use(cors());
app.use(morgan('dev')); // HTTP request logger

// Servir archivos estáticos de /uploads
app.use('/uploads', express.static(require('path').join(__dirname, '../uploads')));

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));


// Rutas principales
app.use("/api", indexRoutes);

// Crear servidor HTTP
const server = http.createServer(app);

// Configuración de Socket.io
const io = new Server(server, {
  cors: {
    origin: "*", // cámbialo a tu frontend en producción
    methods: ["GET", "POST"],
  },
});

const { setIo } = require('./lib/io')
// Pasar io a la configuración de sockets centralizada
setIo(io)
sockets(io);

// Conectar DB
connectDB();

// Puerto
const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`✅ Servidor corriendo en http://localhost:${PORT}`);
});
