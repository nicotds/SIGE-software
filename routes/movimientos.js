// ============================================================
// RUTAS API: Movimientos de Inventario
// Registro de entradas y salidas — usa InventarioService
// Corresponde a CU5 (Entrada), CU6 (Salida), CU1 (Movimientos)
// ============================================================

import { Router } from 'express';
import InventarioService from '../services/InventarioService.js';
import MovimientoInventario from '../models/MovimientoInventario.js';

const router = Router();

// POST /api/movimientos/entrada — Registrar entrada de inventario
// Diagrama de secuencia: Escenario 3 — Entrada de Mercadería
router.post('/entrada', (req, res) => {
  try {
    const { id_producto, cantidad, id_bodega, referencia } = req.body;

    if (!id_producto || !cantidad || !id_bodega) {
      return res.status(400).json({ success: false, error: 'Producto, cantidad y bodega son requeridos' });
    }
    if (cantidad <= 0) {
      return res.status(400).json({ success: false, error: 'La cantidad debe ser mayor a 0' });
    }

    const service = new InventarioService(req.db);
    const resultado = service.procesarEntradaCompra(
      parseInt(id_producto), parseInt(cantidad), parseInt(id_bodega), referencia
    );

    res.json({ success: true, data: resultado });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

// POST /api/movimientos/salida — Registrar salida de inventario
// Diagrama de secuencia: Escenario 2 — Salida por Venta
router.post('/salida', (req, res) => {
  try {
    const { id_producto, cantidad, id_bodega, referencia } = req.body;

    if (!id_producto || !cantidad || !id_bodega) {
      return res.status(400).json({ success: false, error: 'Producto, cantidad y bodega son requeridos' });
    }
    if (cantidad <= 0) {
      return res.status(400).json({ success: false, error: 'La cantidad debe ser mayor a 0' });
    }

    const service = new InventarioService(req.db);
    const resultado = service.procesarSalidaVenta(
      parseInt(id_producto), parseInt(cantidad), parseInt(id_bodega), referencia
    );

    res.json({ success: true, data: resultado });
  } catch (error) {
    // Si es error de stock insuficiente, devolver 400
    if (error.message.includes('Stock insuficiente')) {
      return res.status(400).json({ success: false, error: error.message });
    }
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET /api/movimientos — Listar movimientos con filtros opcionales
router.get('/', (req, res) => {
  try {
    const { id_producto, tipo_movimiento } = req.query;
    const movimientos = MovimientoInventario.getAll(req.db, { id_producto, tipo_movimiento });
    res.json({ success: true, data: movimientos });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET /api/movimientos/kardex/:idProducto — Kardex de un producto
router.get('/kardex/:idProducto', (req, res) => {
  try {
    const kardex = MovimientoInventario.getKardex(req.db, req.params.idProducto);
    res.json({ success: true, data: kardex });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

export default router;
