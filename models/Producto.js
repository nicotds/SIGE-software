// ============================================================
// CLASE: Producto (Entidad Maestra)
// Correspondencia UML: Clase Producto del diagrama de clases
// Patrón Observer: Producto actúa como SUBJECT (Sujeto)
// Atributos: id_producto, codigo, descripcion, categoria_id,
//   marca, modelo, talla, color, precio_costo, precio_venta,
//   stock_actual, stock_minimo, stock_max, estado
// ============================================================

export default class Producto {
  // Lista de observadores (Patrón Observer — Sección 7.1 del informe)
  static observers = [];

  constructor(data) {
    this.id_producto = data.id_producto;
    this.codigo = data.codigo;
    this.descripcion = data.descripcion;
    this.categoria_id = data.categoria_id;
    this.marca = data.marca;
    this.modelo = data.modelo;
    this.talla = data.talla;
    this.color = data.color;
    this.precio_costo = data.precio_costo;
    this.precio_venta = data.precio_venta;
    this.stock_actual = data.stock_actual;
    this.stock_minimo = data.stock_minimo;
    this.stock_max = data.stock_max;
    this.estado = data.estado;
  }

  /**
   * Obtiene el stock total del producto.
   * Corresponde al método obtenerStockTotal() del diagrama de secuencia (Escenario 1).
   */
  obtenerStockTotal() {
    return this.stock_actual;
  }

  /**
   * Evalúa si el stock ha llegado al punto de reposición.
   * Corresponde a evaluarPuntoReposicion() del diagrama de secuencia (Escenario 3).
   * @returns {boolean} true si stock_actual <= stock_minimo
   */
  evaluarPuntoReposicion() {
    return this.stock_actual <= this.stock_minimo;
  }

  // ── Patrón Observer: Subject ──

  /** Registra un observador (subscribe) */
  static subscribe(observer) {
    Producto.observers.push(observer);
  }

  /** Elimina un observador (unsubscribe) */
  static unsubscribe(observer) {
    Producto.observers = Producto.observers.filter(o => o !== observer);
  }

  /**
   * Notifica a todos los observadores registrados.
   * Corresponde a notificarQuiebreStock() del diagrama de secuencia (Escenario 3, bloque alt).
   */
  static notifyObservers(evento, db) {
    for (const observer of Producto.observers) {
      observer.notify(evento, db);
    }
  }

  // ── Métodos estáticos CRUD ──

  /** Listar todos los productos con nombre de categoría */
  static getAll(db, filters = {}) {
    let sql = `
      SELECT p.*, c.nombre as categoria_nombre
      FROM productos p
      LEFT JOIN categorias_producto c ON c.categoria_id = p.categoria_id
      WHERE 1=1
    `;
    const params = [];

    if (filters.estado) {
      sql += ` AND p.estado = ?`;
      params.push(filters.estado);
    }
    if (filters.categoria_id) {
      sql += ` AND p.categoria_id = ?`;
      params.push(filters.categoria_id);
    }
    if (filters.search) {
      sql += ` AND (p.codigo LIKE ? OR p.descripcion LIKE ? OR p.marca LIKE ?)`;
      const term = `%${filters.search}%`;
      params.push(term, term, term);
    }

    sql += ` ORDER BY p.id_producto ASC`;
    return db.prepare(sql).all(...params);
  }

  /** Obtener un producto por ID */
  static getById(db, id) {
    return db.prepare(`
      SELECT p.*, c.nombre as categoria_nombre
      FROM productos p
      LEFT JOIN categorias_producto c ON c.categoria_id = p.categoria_id
      WHERE p.id_producto = ?
    `).get(id);
  }

  /** Crear un nuevo producto */
  static create(db, data) {
    const result = db.prepare(`
      INSERT INTO productos (codigo, descripcion, categoria_id, marca, modelo, talla, color,
        precio_costo, precio_venta, stock_actual, stock_minimo, stock_max, estado)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVO')
    `).run(
      data.codigo, data.descripcion, data.categoria_id, data.marca, data.modelo,
      data.talla, data.color, data.precio_costo, data.precio_venta,
      data.stock_actual || 0, data.stock_minimo || 5, data.stock_max || 100
    );
    return Producto.getById(db, result.lastInsertRowid);
  }

  /** Actualizar un producto existente */
  static update(db, id, data) {
    db.prepare(`
      UPDATE productos SET
        codigo = ?, descripcion = ?, categoria_id = ?, marca = ?, modelo = ?,
        talla = ?, color = ?, precio_costo = ?, precio_venta = ?,
        stock_minimo = ?, stock_max = ?, fecha_modificacion = datetime('now','localtime')
      WHERE id_producto = ?
    `).run(
      data.codigo, data.descripcion, data.categoria_id, data.marca, data.modelo,
      data.talla, data.color, data.precio_costo, data.precio_venta,
      data.stock_minimo, data.stock_max, id
    );
    return Producto.getById(db, id);
  }

  /** Eliminar producto (soft delete — cambia estado a INACTIVO) */
  static delete(db, id) {
    db.prepare(`UPDATE productos SET estado = 'INACTIVO' WHERE id_producto = ?`).run(id);
  }

  /**
   * Consulta de stock disponible.
   * Equivalente a fn_stock_disponible() del informe de BD (Anexo C.5).
   */
  static getStockDisponible(db, id) {
    const row = db.prepare(`SELECT stock_actual FROM productos WHERE id_producto = ?`).get(id);
    return row ? row.stock_actual : null;
  }
}
