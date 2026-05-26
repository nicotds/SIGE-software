// ============================================================
// models/Bodega.js — Modelo de Bodega / Almacén
// Corresponde a la tabla bodegas del esquema.
// ============================================================

class Bodega {
  /**
   * Constructor: inicializa una instancia desde una fila de BD.
   * @param {Object} data - Fila de la tabla bodegas
   */
  constructor(data) {
    this.id_bodega = data.id_bodega;
    this.codigo = data.codigo;
    this.nombre = data.nombre;
    this.ubicacion = data.ubicacion;
    this.responsable = data.responsable;
    this.estado = data.estado;
  }

  // ---- Métodos estáticos CRUD ----

  /**
   * Obtener todas las bodegas activas.
   * @param {import('better-sqlite3').Database} db
   * @returns {Array} Lista de bodegas
   */
  static getAll(db) {
    const stmt = db.prepare(`
      SELECT * FROM bodegas
      WHERE estado = 'ACTIVA'
      ORDER BY codigo ASC
    `);
    return stmt.all();
  }

  /**
   * Obtener una bodega por su ID.
   * @param {import('better-sqlite3').Database} db
   * @param {number} id
   * @returns {Object|undefined}
   */
  static getById(db, id) {
    const stmt = db.prepare(`
      SELECT * FROM bodegas WHERE id_bodega = ?
    `);
    return stmt.get(id);
  }
}

export default Bodega;
