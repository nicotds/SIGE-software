// ============================================================
// CLASE: SalidaInventario (hereda de MovimientoInventario)
// Correspondencia UML: Clase SalidaInventario del diagrama de clases
// Patrón Template Method: sobreescribe aplicarDescuentoStock()
// Diagrama de Secuencia: Escenario 2 — Salida por Venta
// Incluye validación de stock (SIGNAL SQLSTATE '45000' equivalente)
// ============================================================

import MovimientoInventario from './MovimientoInventario.js';

export default class SalidaInventario extends MovimientoInventario {
  constructor(data) {
    super({ ...data, tipo_movimiento: 'SALIDA' });
    // Atributo adicional propio de SalidaInventario (UML)
    this.id_factura_venta = data.id_factura_venta || null;
  }

  /**
   * Validación específica para salidas.
   * Equivale a la validación del sp_registrar_salida_inventario:
   * IF v_stock_actual < p_cantidad THEN SIGNAL SQLSTATE '45000'
   */
  validar(db) {
    super.validar(db);
    const producto = db.prepare('SELECT * FROM productos WHERE id_producto = ?').get(this.id_producto);
    if (!producto) throw new Error(`Producto con ID ${this.id_producto} no encontrado`);
    if (producto.estado === 'INACTIVO') throw new Error('No se pueden registrar salidas para productos inactivos');
    if (producto.stock_actual < this.cantidad) {
      throw new Error(`Stock insuficiente para registrar la salida. Stock actual: ${producto.stock_actual}, cantidad solicitada: ${this.cantidad}`);
    }
  }

  /**
   * aplicarDescuentoStock() — Sobreescribe el método del Template Method.
   * Descuenta el stock del producto y registra el movimiento.
   * Corresponde al método aplicarDescuentoStock() del diagrama de clases UML.
   */
  aplicarCambioStock(db) {
    this.aplicarDescuentoStock(db);
  }

  aplicarDescuentoStock(db) {
    // Obtener stock actual antes del movimiento
    const producto = db.prepare('SELECT stock_actual FROM productos WHERE id_producto = ?').get(this.id_producto);
    this.stock_anterior = producto.stock_actual;
    this.stock_nuevo = producto.stock_actual - this.cantidad;

    // Actualizar stock (descuento)
    db.prepare('UPDATE productos SET stock_actual = ?, fecha_modificacion = datetime(\'now\',\'localtime\') WHERE id_producto = ?')
      .run(this.stock_nuevo, this.id_producto);

    // Registrar movimiento de salida
    const result = db.prepare(`
      INSERT INTO movimientos_inventario (id_producto, id_bodega, tipo_movimiento, cantidad,
        fecha, stock_anterior, stock_nuevo, referencia, motivo)
      VALUES (?, ?, 'SALIDA', ?, datetime('now','localtime'), ?, ?, ?, ?)
    `).run(
      this.id_producto, this.id_bodega, this.cantidad,
      this.stock_anterior, this.stock_nuevo,
      this.referencia, this.motivo || 'Salida de inventario por venta'
    );

    this.id_movimiento = result.lastInsertRowid;
  }
}
