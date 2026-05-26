// ============================================================
// CLASE: EntradaInventario (hereda de MovimientoInventario)
// Correspondencia UML: Clase EntradaInventario del diagrama de clases
// Patrón Template Method: sobreescribe aplicarIncrementoStock()
// Diagrama de Secuencia: Escenario 3 — Entrada de Mercadería
// ============================================================

import MovimientoInventario from './MovimientoInventario.js';

export default class EntradaInventario extends MovimientoInventario {
  constructor(data) {
    super({ ...data, tipo_movimiento: 'ENTRADA' });
    // Atributo adicional propio de EntradaInventario (UML)
    this.id_proveedor = data.id_proveedor || null;
  }

  /** Validación específica para entradas */
  validar(db) {
    super.validar(db);
    const producto = db.prepare('SELECT * FROM productos WHERE id_producto = ?').get(this.id_producto);
    if (!producto) throw new Error(`Producto con ID ${this.id_producto} no encontrado`);
    if (producto.estado === 'INACTIVO') throw new Error('No se pueden registrar entradas para productos inactivos');
  }

  /**
   * aplicarIncrementoStock() — Sobreescribe el método del Template Method.
   * Incrementa el stock del producto y registra el movimiento.
   * Corresponde al método aplicarIncrementoStock() del diagrama de clases UML.
   */
  aplicarCambioStock(db) {
    this.aplicarIncrementoStock(db);
  }

  aplicarIncrementoStock(db) {
    // Obtener stock actual antes del movimiento
    const producto = db.prepare('SELECT stock_actual FROM productos WHERE id_producto = ?').get(this.id_producto);
    this.stock_anterior = producto.stock_actual;
    this.stock_nuevo = producto.stock_actual + this.cantidad;

    // Actualizar stock en productos
    db.prepare('UPDATE productos SET stock_actual = ?, fecha_modificacion = datetime(\'now\',\'localtime\') WHERE id_producto = ?')
      .run(this.stock_nuevo, this.id_producto);

    // Registrar movimiento
    const result = db.prepare(`
      INSERT INTO movimientos_inventario (id_producto, id_bodega, tipo_movimiento, cantidad,
        fecha, stock_anterior, stock_nuevo, referencia, motivo)
      VALUES (?, ?, 'ENTRADA', ?, datetime('now','localtime'), ?, ?, ?, ?)
    `).run(
      this.id_producto, this.id_bodega, this.cantidad,
      this.stock_anterior, this.stock_nuevo,
      this.referencia, this.motivo || 'Entrada de inventario'
    );

    this.id_movimiento = result.lastInsertRowid;
  }
}
