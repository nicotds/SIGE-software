// ============================================================
// models/AlertaReposicion.js — Modelo de Alerta de Reposición
// Se genera cuando el stock de un producto cae al mínimo.
// Corresponde a la tabla alertas_reposicion.
// ============================================================

class AlertaReposicion {
  /**
   * Constructor: inicializa una instancia desde una fila de BD.
   * @param {Object} data - Fila de la tabla alertas_reposicion
   */
  constructor(data) {
    this.id_alerta = data.id_alerta;
    this.id_producto = data.id_producto;
    this.stock_detectado = data.stock_detectado;
    this.fecha_alerta = data.fecha_alerta;
    this.estado = data.estado;
  }

  // ---- Métodos estáticos CRUD ----

  /**
   * Obtener todas las alertas con datos del producto asociado.
   * @param {import('better-sqlite3').Database} db
   * @returns {Array} Lista de alertas con JOIN a productos
   */
  static getAll(db) {
    const stmt = db.prepare(`
      SELECT 
        a.*,
        p.codigo AS producto_codigo,
        p.descripcion AS producto_descripcion,
        p.stock_actual,
        p.stock_minimo,
        p.stock_max
      FROM alertas_reposicion a
      JOIN productos p ON a.id_producto = p.id_producto
      ORDER BY a.fecha_alerta DESC
    `);
    return stmt.all();
  }

  /**
   * Obtener solo las alertas en estado PENDIENTE.
   * @param {import('better-sqlite3').Database} db
   * @returns {Array} Alertas pendientes
   */
  static getPendientes(db) {
    const stmt = db.prepare(`
      SELECT 
        a.*,
        p.codigo AS producto_codigo,
        p.descripcion AS producto_descripcion,
        p.stock_actual,
        p.stock_minimo,
        p.stock_max
      FROM alertas_reposicion a
      JOIN productos p ON a.id_producto = p.id_producto
      WHERE a.estado = 'PENDIENTE'
      ORDER BY a.fecha_alerta DESC
    `);
    return stmt.all();
  }

  /**
   * Crear una nueva alerta de reposición.
   * @param {import('better-sqlite3').Database} db
   * @param {Object} data - { id_producto, stock_detectado }
   * @returns {Object} Alerta creada
   */
  static create(db, data) {
    const stmt = db.prepare(`
      INSERT INTO alertas_reposicion (id_producto, stock_detectado, estado)
      VALUES (?, ?, 'PENDIENTE')
    `);
    const result = stmt.run(data.id_producto, data.stock_detectado);

    // Retornar la alerta recién insertada
    return db.prepare('SELECT * FROM alertas_reposicion WHERE id_alerta = ?')
      .get(result.lastInsertRowid);
  }

  /**
   * Actualizar el estado de una alerta existente.
   * @param {import('better-sqlite3').Database} db
   * @param {number} id - ID de la alerta
   * @param {string} estado - Nuevo estado ('PENDIENTE'|'ATENDIDA'|'CANCELADA')
   * @returns {Object} Alerta actualizada
   */
  static updateEstado(db, id, estado) {
    const estadosValidos = ['PENDIENTE', 'ATENDIDA', 'CANCELADA'];
    if (!estadosValidos.includes(estado)) {
      throw new Error(`Estado inválido. Valores permitidos: ${estadosValidos.join(', ')}`);
    }

    const stmt = db.prepare(`
      UPDATE alertas_reposicion SET estado = ? WHERE id_alerta = ?
    `);
    stmt.run(estado, id);

    return db.prepare('SELECT * FROM alertas_reposicion WHERE id_alerta = ?').get(id);
  }
}

export default AlertaReposicion;
