// ============================================================
// OBSERVER: NotificacionComprasObserver
// Correspondencia UML: ConcreteObserver del Patrón Observer (Sección 7.1)
// Simula al Módulo C (Cuentas por Pagar) que recibe notificaciones
// de quiebre de stock y genera alertas + solicitudes de compra.
//
// Elemento del Patrón    | Clase en Módulo B
// Subject (Sujeto)       | Producto
// Observer (Interfaz)    | INotificacionCompras (contrato: notify)
// ConcreteObserver       | NotificacionComprasObserver (este archivo)
// Context/Coordinator    | InventarioService
// ============================================================

export default class NotificacionComprasObserver {
  /**
   * Implementa el contrato notify(evento: EventoStock) de la interfaz INotificacionCompras.
   * Se ejecuta cuando Producto.notifyObservers() detecta stock <= stock_minimo.
   *
   * @param {Object} evento - { id_producto, stock_actual, stock_minimo, stock_max }
   * @param {Database} db - instancia de la base de datos
   */
  notify(evento, db) {
    console.log(`🔔 [Observer] Quiebre de stock detectado: Producto ${evento.codigo} — Stock: ${evento.stock_actual} (mín: ${evento.stock_minimo})`);

    const alertaPendiente = db.prepare(`
      SELECT COUNT(*) AS total
      FROM alertas_reposicion
      WHERE id_producto = ? AND estado = 'PENDIENTE'
    `).get(evento.id_producto).total;

    if (alertaPendiente > 0) {
      console.log(`ℹ️ [Observer] Ya existe una alerta pendiente para ${evento.codigo}. No se crea una nueva.`);
      return;
    }

    // 1. Insertar alerta de reposición (tabla alertas_reposicion)
    db.prepare(`
      INSERT INTO alertas_reposicion (id_producto, stock_detectado, estado)
      VALUES (?, ?, 'PENDIENTE')
    `).run(evento.id_producto, evento.stock_actual);

    // 2. Insertar solicitud de compra automática (tabla solicitudes_compra)
    //    Cantidad sugerida = stock_max - stock_actual (reponer hasta el máximo)
    const cantidadSugerida = evento.stock_max - evento.stock_actual;
    db.prepare(`
      INSERT INTO solicitudes_compra (id_producto, id_bodega, cantidad_sugerida, estado)
      VALUES (?, 1, ?, 'PENDIENTE')
    `).run(evento.id_producto, cantidadSugerida);

    console.log(`📋 [Observer] Solicitud de compra generada: ${cantidadSugerida} unidades de ${evento.codigo}`);
  }
}
