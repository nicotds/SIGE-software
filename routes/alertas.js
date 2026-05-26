// ============================================================
// RUTAS API: Alertas y Dashboard
// Alertas de reposición, solicitudes de compra y estadísticas
// Corresponde a CU4: Notificar Quiebre de Stock Mínimo
// ============================================================

import { Router } from 'express';

const router = Router();

// GET /api/alertas/dashboard — Estadísticas generales del dashboard
router.get('/dashboard', (req, res) => {
  try {
    const totalProductos = req.db.prepare("SELECT COUNT(*) as total FROM productos WHERE estado = 'ACTIVO'").get().total;

    const productosStockBajo = req.db.prepare(`
      SELECT p.*, c.nombre as categoria_nombre
      FROM productos p
      LEFT JOIN categorias_producto c ON c.categoria_id = p.categoria_id
      WHERE p.stock_actual <= p.stock_minimo AND p.estado = 'ACTIVO'
    `).all();

    const movimientosHoy = req.db.prepare(`
      SELECT COUNT(*) as total FROM movimientos_inventario
      WHERE date(fecha) = date('now','localtime')
    `).get().total;

    const alertasPendientes = req.db.prepare(`
      SELECT COUNT(*) as total FROM alertas_reposicion WHERE estado = 'PENDIENTE'
    `).get().total;

    const valorInventario = req.db.prepare(`
      SELECT COALESCE(SUM(stock_actual * precio_costo), 0) as total
      FROM productos WHERE estado = 'ACTIVO'
    `).get().total;

    const movimientosRecientes = req.db.prepare(`
      SELECT mi.*, p.codigo as producto_codigo, p.descripcion as producto_desc,
             b.nombre as bodega_nombre
      FROM movimientos_inventario mi
      JOIN productos p ON p.id_producto = mi.id_producto
      JOIN bodegas b ON b.id_bodega = mi.id_bodega
      ORDER BY mi.fecha DESC, mi.id_movimiento DESC
      LIMIT 10
    `).all();

    res.json({
      success: true,
      data: {
        total_productos: totalProductos,
        productos_stock_bajo: productosStockBajo,
        total_movimientos_hoy: movimientosHoy,
        alertas_pendientes: alertasPendientes,
        valor_total_inventario: valorInventario,
        movimientos_recientes: movimientosRecientes
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET /api/alertas — Listar todas las alertas
router.get('/', (req, res) => {
  try {
    const alertas = req.db.prepare(`
      SELECT a.*, p.codigo as producto_codigo, p.descripcion as producto_desc,
             p.stock_actual, p.stock_minimo
      FROM alertas_reposicion a
      JOIN productos p ON p.id_producto = a.id_producto
      ORDER BY a.fecha_alerta DESC
    `).all();
    res.json({ success: true, data: alertas });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET /api/alertas/pendientes — Solo alertas pendientes
router.get('/pendientes', (req, res) => {
  try {
    const alertas = req.db.prepare(`
      SELECT a.*, p.codigo as producto_codigo, p.descripcion as producto_desc,
             p.stock_actual, p.stock_minimo
      FROM alertas_reposicion a
      JOIN productos p ON p.id_producto = a.id_producto
      WHERE a.estado = 'PENDIENTE'
      ORDER BY a.fecha_alerta DESC
    `).all();
    res.json({ success: true, data: alertas });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// PUT /api/alertas/:id — Actualizar estado de alerta
router.put('/:id', (req, res) => {
  try {
    const { estado } = req.body;
    if (!['PENDIENTE', 'ATENDIDA', 'CANCELADA'].includes(estado)) {
      return res.status(400).json({ success: false, error: 'Estado inválido' });
    }
    req.db.prepare('UPDATE alertas_reposicion SET estado = ? WHERE id_alerta = ?').run(estado, req.params.id);
    res.json({ success: true, message: 'Estado actualizado' });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET /api/alertas/solicitudes — Listar solicitudes de compra
router.get('/solicitudes', (req, res) => {
  try {
    const solicitudes = req.db.prepare(`
      SELECT sc.*, p.codigo as producto_codigo, p.descripcion as producto_desc,
             p.stock_actual, p.stock_minimo, p.stock_max,
             b.nombre as bodega_nombre
      FROM solicitudes_compra sc
      JOIN productos p ON p.id_producto = sc.id_producto
      JOIN bodegas b ON b.id_bodega = sc.id_bodega
      ORDER BY sc.fecha_solicitud DESC
    `).all();
    res.json({ success: true, data: solicitudes });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

export default router;
