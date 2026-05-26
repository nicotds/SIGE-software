// ============================================================
// models/SolicitudCompra.js — Modelo de Solicitud de Compra
// Generada automáticamente por el Observer cuando se detecta
// stock bajo. Simula la integración con Módulo C (Compras).
// ============================================================

class SolicitudCompra {
  /**
   * Constructor: inicializa una instancia desde una fila de BD.
   * @param {Object} data - Fila de la tabla solicitudes_compra
   */
  constructor(data) {
    this.id_solicitud = data.id_solicitud;
    this.id_producto = data.id_producto;
    this.id_bodega = data.id_bodega;
    this.cantidad_sugerida = data.cantidad_sugerida;
    this.fecha_solicitud = data.fecha_solicitud;
    this.estado = data.estado;
  }

  // ---- Métodos estáticos CRUD ----

  /**
   * Obtener todas las solicitudes con datos de producto y bodega.
   * @param {import('better-sqlite3').Database} db
   * @returns {Array} Lista de solicitudes con JOINs
   */
  static getAll(db) {
    const stmt = db.prepare(`
      SELECT 
        s.*,
        p.codigo AS producto_codigo,
        p.descripcion AS producto_descripcion,
        p.stock_actual,
        p.stock_minimo,
        p.stock_max,
        b.nombre AS bodega_nombre
      FROM solicitudes_compra s
      JOIN productos p ON s.id_producto = p.id_producto
      JOIN bodegas b ON s.id_bodega = b.id_bodega
      ORDER BY s.fecha_solicitud DESC
    `);
    return stmt.all();
  }

  /**
   * Obtener solo las solicitudes en estado PENDIENTE.
   * @param {import('better-sqlite3').Database} db
   * @returns {Array} Solicitudes pendientes
   */
  static getPendientes(db) {
    const stmt = db.prepare(`
      SELECT 
        s.*,
        p.codigo AS producto_codigo,
        p.descripcion AS producto_descripcion,
        p.stock_actual,
        p.stock_minimo,
        p.stock_max,
        b.nombre AS bodega_nombre
      FROM solicitudes_compra s
      JOIN productos p ON s.id_producto = p.id_producto
      JOIN bodegas b ON s.id_bodega = b.id_bodega
      WHERE s.estado = 'PENDIENTE'
      ORDER BY s.fecha_solicitud DESC
    `);
    return stmt.all();
  }

  /**
   * Crear una nueva solicitud de compra.
   * @param {import('better-sqlite3').Database} db
   * @param {Object} data - { id_producto, id_bodega, cantidad_sugerida }
   * @returns {Object} Solicitud creada
   */
  static create(db, data) {
    const stmt = db.prepare(`
      INSERT INTO solicitudes_compra (id_producto, id_bodega, cantidad_sugerida, estado)
      VALUES (?, ?, ?, 'PENDIENTE')
    `);
    const result = stmt.run(data.id_producto, data.id_bodega, data.cantidad_sugerida);

    // Retornar la solicitud recién insertada
    return db.prepare('SELECT * FROM solicitudes_compra WHERE id_solicitud = ?')
      .get(result.lastInsertRowid);
  }
}

export default SolicitudCompra;
