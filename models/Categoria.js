// ============================================================
// models/Categoria.js — Modelo de Categoría de Producto
// Corresponde a la tabla categorias_producto del esquema.
// ============================================================

class Categoria {
  /**
   * Constructor: inicializa una instancia desde una fila de BD.
   * @param {Object} data - Fila de la tabla categorias_producto
   */
  constructor(data) {
    this.categoria_id = data.categoria_id;
    this.nombre = data.nombre;
    this.descripcion = data.descripcion;
    this.categoria_padre_id = data.categoria_padre_id;
    this.nivel = data.nivel;
    this.estado = data.estado;
  }

  // ---- Métodos estáticos CRUD ----

  /**
   * Obtener todas las categorías activas.
   * @param {import('better-sqlite3').Database} db
   * @returns {Array} Lista de categorías
   */
  static getAll(db) {
    const stmt = db.prepare(`
      SELECT c.*, cp.nombre AS categoria_padre_nombre
      FROM categorias_producto c
      LEFT JOIN categorias_producto cp ON c.categoria_padre_id = cp.categoria_id
      WHERE c.estado = 1
      ORDER BY c.nivel ASC, c.nombre ASC
    `);
    return stmt.all();
  }

  /**
   * Obtener una categoría por su ID.
   * @param {import('better-sqlite3').Database} db
   * @param {number} id
   * @returns {Object|undefined}
   */
  static getById(db, id) {
    const stmt = db.prepare(`
      SELECT c.*, cp.nombre AS categoria_padre_nombre
      FROM categorias_producto c
      LEFT JOIN categorias_producto cp ON c.categoria_padre_id = cp.categoria_id
      WHERE c.categoria_id = ?
    `);
    return stmt.get(id);
  }
}

export default Categoria;
