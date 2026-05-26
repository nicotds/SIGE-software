// ============================================================
// SERVIDOR PRINCIPAL — MVP Módulo B: Control de Inventarios
// SIGE — Sistema Integrado de Gestión Empresarial (Zapatería)
// ICC405 — Ingeniería de Software II
// ============================================================

import express from 'express';
import cors from 'cors';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { initDatabase } from './database/init.js';
import productosRouter from './routes/productos.js';
import movimientosRouter from './routes/movimientos.js';
import alertasRouter from './routes/alertas.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const PORT = 3001;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(join(__dirname, 'public')));

// Inicialización async (sql.js requiere cargar WASM)
async function start() {
  // Inicializar base de datos
  const db = await initDatabase();

  // Inyectar db en cada request
  app.use((req, res, next) => {
    req.db = db;
    next();
  });

  // Rutas API
  app.use('/api/productos', productosRouter);
  app.use('/api/movimientos', movimientosRouter);
  app.use('/api/alertas', alertasRouter);

  // Ruta raíz sirve el SPA
  app.get('/', (req, res) => {
    res.sendFile(join(__dirname, 'public', 'index.html'));
  });

  // Manejo global de errores
  app.use((err, req, res, next) => {
    console.error('Error:', err.message);
    res.status(500).json({ success: false, error: err.message });
  });

  app.listen(PORT, () => {
    console.log(`\n🏪 SIGE — Módulo B: Control de Inventarios`);
    console.log(`📦 Servidor ejecutándose en http://localhost:${PORT}`);
    console.log(`🗄️  Base de datos SQLite inicializada\n`);
  });
}

start().catch(err => {
  console.error('Error al iniciar el servidor:', err);
  process.exit(1);
});
