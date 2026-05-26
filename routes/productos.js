// ============================================================
// RUTAS API: Productos
// CRUD completo para la entidad maestra Producto
// Corresponde al CU1: Registrar Movimiento de Stock (gestión de productos)
// ============================================================

import { Router } from 'express';
import Producto from '../models/Producto.js';

const router = Router();

// GET /api/productos — Listar todos los productos
router.get('/', (req, res) => {
  try {
    const { search, categoria_id, estado } = req.query;
    const productos = Producto.getAll(req.db, { search, categoria_id, estado: estado || 'ACTIVO' });
    const categorias = req.db.prepare('SELECT * FROM categorias_producto WHERE estado = 1 ORDER BY nivel, nombre').all();
    const bodegas = req.db.prepare("SELECT * FROM bodegas WHERE estado = 'ACTIVA' ORDER BY nombre").all();
    res.json({ success: true, data: { productos, categorias, bodegas } });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET /api/productos/categorias — Listar categorías
router.get('/categorias', (req, res) => {
  try {
    const categorias = req.db.prepare('SELECT * FROM categorias_producto WHERE estado = 1 ORDER BY nivel, nombre').all();
    res.json({ success: true, data: categorias });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET /api/productos/bodegas — Listar bodegas
router.get('/bodegas', (req, res) => {
  try {
    const bodegas = req.db.prepare("SELECT * FROM bodegas WHERE estado = 'ACTIVA' ORDER BY nombre").all();
    res.json({ success: true, data: bodegas });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET /api/productos/:id — Obtener un producto
router.get('/:id', (req, res) => {
  try {
    const producto = Producto.getById(req.db, req.params.id);
    if (!producto) return res.status(404).json({ success: false, error: 'Producto no encontrado' });
    res.json({ success: true, data: producto });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// POST /api/productos — Crear producto
router.post('/', (req, res) => {
  try {
    const { codigo, descripcion, categoria_id, marca, modelo, talla, color,
            precio_costo, precio_venta, stock_actual, stock_minimo, stock_max } = req.body;

    if (!codigo || !descripcion || !categoria_id) {
      return res.status(400).json({ success: false, error: 'Código, descripción y categoría son requeridos' });
    }

    const producto = Producto.create(req.db, {
      codigo, descripcion, categoria_id, marca, modelo, talla, color,
      precio_costo: precio_costo || 0, precio_venta: precio_venta || 0,
      stock_actual: stock_actual || 0, stock_minimo: stock_minimo || 5, stock_max: stock_max || 100
    });

    res.status(201).json({ success: true, data: producto });
  } catch (error) {
    if (error.message.includes('UNIQUE')) {
      return res.status(400).json({ success: false, error: 'El código de producto ya existe' });
    }
    res.status(500).json({ success: false, error: error.message });
  }
});

// PUT /api/productos/:id — Actualizar producto
router.put('/:id', (req, res) => {
  try {
    const existing = Producto.getById(req.db, req.params.id);
    if (!existing) return res.status(404).json({ success: false, error: 'Producto no encontrado' });

    const producto = Producto.update(req.db, req.params.id, {
      codigo: req.body.codigo || existing.codigo,
      descripcion: req.body.descripcion || existing.descripcion,
      categoria_id: req.body.categoria_id || existing.categoria_id,
      marca: req.body.marca ?? existing.marca,
      modelo: req.body.modelo ?? existing.modelo,
      talla: req.body.talla ?? existing.talla,
      color: req.body.color ?? existing.color,
      precio_costo: req.body.precio_costo ?? existing.precio_costo,
      precio_venta: req.body.precio_venta ?? existing.precio_venta,
      stock_minimo: req.body.stock_minimo ?? existing.stock_minimo,
      stock_max: req.body.stock_max ?? existing.stock_max,
    });

    res.json({ success: true, data: producto });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// DELETE /api/productos/:id — Eliminar producto (soft delete)
router.delete('/:id', (req, res) => {
  try {
    const existing = Producto.getById(req.db, req.params.id);
    if (!existing) return res.status(404).json({ success: false, error: 'Producto no encontrado' });

    Producto.delete(req.db, req.params.id);
    res.json({ success: true, message: 'Producto eliminado correctamente' });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

export default router;
