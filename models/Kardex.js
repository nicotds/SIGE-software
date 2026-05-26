// ============================================================
// models/Kardex.js — Modelo del Kardex de inventario
// Registro cronológico de entradas/salidas/ajustes por producto.
// ============================================================

class Kardex {
  /**
   * Obtener el historial de kardex de un producto específico.
   * JOIN con productos y bodegas para datos legibles.
   * @param {import('better-sqlite3').Database} db
   * @param {number} idProducto - ID del producto a consultar
   * @returns {Array} Registros del kardex ordenados por fecha descendente
   */
  static getByProducto(db, idProducto) {
    const stmt = db.prepare(`
      SELECT 
        k.kardex_id,
        k.id_producto,
        k.id_bodega,
        k.fecha,
        k.tipo_movimiento,
        k.cantidad_entrada,
        k.cantidad_salida,
        k.stock_resultante,
        k.costo_unitario,
        k.costo_total,
        k.referencia,
        p.codigo AS producto_codigo,
        p.descripcion AS producto_descripcion,
        b.nombre AS bodega_nombre
      FROM kardex k
      JOIN productos p ON k.id_producto = p.id_producto
      JOIN bodegas b ON k.id_bodega = b.id_bodega
      WHERE k.id_producto = ?
      ORDER BY k.fecha DESC, k.kardex_id DESC
    `);
    return stmt.all(idProducto);
  }
}

export default Kardex;
