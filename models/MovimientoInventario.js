// ============================================================
// CLASE ABSTRACTA: MovimientoInventario
// Correspondencia UML: Clase MovimientoInventario del diagrama de clases
// Patrón Template Method (Sección 7.2 del informe de software):
//   registrar() → validar() → aplicarCambioStock() → actualizarKardex()
//   Las subclases EntradaInventario y SalidaInventario sobreescriben
//   los métodos específicos (aplicarIncrementoStock / aplicarDescuentoStock)
// ============================================================

export default class MovimientoInventario {
  constructor(data) {
    this.id_movimiento = data.id_movimiento || null;
    this.id_producto = data.id_producto;
    this.id_bodega = data.id_bodega;
    this.tipo_movimiento = data.tipo_movimiento;
    this.cantidad = data.cantidad;
    this.fecha = data.fecha || new Date().toISOString().replace('T', ' ').slice(0, 19);
    this.stock_anterior = data.stock_anterior || null;
    this.stock_nuevo = data.stock_nuevo || null;
    this.referencia = data.referencia || null;
    this.motivo = data.motivo || null;
  }

  /**
   * TEMPLATE METHOD — Define el algoritmo general de registro de movimientos.
   * (Sección 7.2.1 del informe de software)
   * El flujo es: validar() → aplicarCambioStock() → actualizarKardex()
   * Las subclases sobreescriben validar() y aplicarCambioStock().
   */
  registrar(db) {
    // Paso 1: Validar (sobreescrito por subclases)
    this.validar(db);

    // Paso 2: Aplicar cambio de stock (sobreescrito por subclases)
    this.aplicarCambioStock(db);

    // Paso 3: Actualizar Kardex (común a todos los movimientos)
    this.actualizarKardex(db);

    return this;
  }

  /** Método abstracto — sobreescrito por EntradaInventario y SalidaInventario */
  validar(db) {
    if (!this.id_producto || !this.id_bodega || !this.cantidad || this.cantidad <= 0) {
      throw new Error('Datos de movimiento inválidos: producto, bodega y cantidad son requeridos');
    }
  }

  /** Método abstracto — sobreescrito por subclases */
  aplicarCambioStock(db) {
    throw new Error('Método abstracto: debe ser implementado por la subclase');
  }

  /**
   * Actualiza el Kardex con el registro del movimiento.
   * Común a entradas y salidas (parte invariante del Template Method).
   */
  actualizarKardex(db) {
    const producto = db.prepare('SELECT * FROM productos WHERE id_producto = ?').get(this.id_producto);

    db.prepare(`
      INSERT INTO kardex (id_producto, id_bodega, fecha, tipo_movimiento,
        cantidad_entrada, cantidad_salida, stock_resultante,
        costo_unitario, costo_total, referencia)
      VALUES (?, ?, datetime('now','localtime'), ?, ?, ?, ?, ?, ?, ?)
    `).run(
      this.id_producto,
      this.id_bodega,
      this.tipo_movimiento,
      this.tipo_movimiento === 'ENTRADA' ? this.cantidad : 0,
      this.tipo_movimiento === 'SALIDA' ? this.cantidad : 0,
      this.stock_nuevo,
      producto.precio_costo,
      this.cantidad * producto.precio_costo,
      this.referencia
    );
  }

  // ── Métodos estáticos de consulta ──

  /** Listar movimientos con filtros opcionales */
  static getAll(db, filters = {}) {
    let sql = `
      SELECT mi.*, p.codigo as producto_codigo, p.descripcion as producto_desc,
             b.nombre as bodega_nombre
      FROM movimientos_inventario mi
      JOIN productos p ON p.id_producto = mi.id_producto
      JOIN bodegas b ON b.id_bodega = mi.id_bodega
      WHERE 1=1
    `;
    const params = [];

    if (filters.id_producto) {
      sql += ` AND mi.id_producto = ?`;
      params.push(filters.id_producto);
    }
    if (filters.tipo_movimiento) {
      sql += ` AND mi.tipo_movimiento = ?`;
      params.push(filters.tipo_movimiento);
    }

    sql += ` ORDER BY mi.fecha DESC, mi.id_movimiento DESC LIMIT 50`;
    return db.prepare(sql).all(...params);
  }

  /** Obtener Kardex de un producto */
  static getKardex(db, idProducto) {
    return db.prepare(`
      SELECT k.*, p.codigo as producto_codigo, p.descripcion as producto_desc,
             b.nombre as bodega_nombre
      FROM kardex k
      JOIN productos p ON p.id_producto = k.id_producto
      JOIN bodegas b ON b.id_bodega = k.id_bodega
      WHERE k.id_producto = ?
      ORDER BY k.fecha DESC, k.kardex_id DESC
    `).all(idProducto);
  }
}
