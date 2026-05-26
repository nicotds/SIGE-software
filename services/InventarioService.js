// ============================================================
// SERVICIO: InventarioService (Coordinador)
// Correspondencia UML: Clase InventarioService del diagrama de clases
// Rol en Patrón Observer: Coordinador (subscribe/unsubscribe)
// Diagramas de Secuencia: Escenarios 1, 2 y 3
// ============================================================

import Producto from '../models/Producto.js';
import EntradaInventario from '../models/EntradaInventario.js';
import SalidaInventario from '../models/SalidaInventario.js';
import NotificacionComprasObserver from './NotificacionComprasObserver.js';

export default class InventarioService {
  constructor(db) {
    this.db = db;
    // Registrar el observer del Módulo C al inicializar
    // (Patrón Observer — Sección 7.1 del informe)
    this.observer = new NotificacionComprasObserver();
    Producto.subscribe(this.observer);
  }

  /**
   * ESCENARIO 1: Consulta de Disponibilidad de Calzado
   * (Diagrama de Secuencia — Sección 5.1 del informe de software)
   * Flujo: InventarioService → Producto.obtenerStockTotal() → InventarioBodega
   */
  consultarDisponibilidad(idProducto) {
    const productoData = Producto.getById(this.db, idProducto);
    if (!productoData) throw new Error(`Producto ${idProducto} no encontrado`);

    const producto = new Producto(productoData);
    const stockTotal = producto.obtenerStockTotal();

    return {
      id_producto: idProducto,
      codigo: producto.codigo,
      descripcion: producto.descripcion,
      stock_actual: stockTotal,
      stock_minimo: producto.stock_minimo,
      disponible: stockTotal > 0,
      estado_stock: stockTotal <= producto.stock_minimo ? 'CRÍTICO' :
                    stockTotal <= producto.stock_minimo * 2 ? 'BAJO' : 'OK'
    };
  }

  /**
   * ESCENARIO 3: Registrar Entrada de Mercadería
   * (Diagrama de Secuencia — Sección 5.3 del informe de software)
   * Flujo: Bodeguero → InventarioService.procesarEntradaCompra()
   *   → EntradaInventario.registrar() [Template Method]
   *   → evaluarPuntoReposicion() → [alt] notificarQuiebreStock()
   */
  procesarEntradaCompra(idProducto, cantidad, idBodega, referencia) {
    // Crear instancia de EntradaInventario (Create Message del diagrama de secuencia)
    const entrada = new EntradaInventario({
      id_producto: idProducto,
      cantidad: cantidad,
      id_bodega: idBodega,
      referencia: referencia,
      motivo: 'Entrada de mercadería'
    });

    // Ejecutar Template Method: validar() → aplicarIncrementoStock() → actualizarKardex()
    entrada.registrar(this.db);

    // Obtener producto actualizado
    const productoActualizado = Producto.getById(this.db, idProducto);
    const producto = new Producto(productoActualizado);

    let alertaAtendida = null;
    if (producto.stock_actual > producto.stock_minimo) {
      alertaAtendida = this._atenderAlertasPendientes(producto);
    }

    // Evaluar punto de reposición (bloque alt del diagrama de secuencia)
    let alertaGenerada = null;
    if (producto.evaluarPuntoReposicion()) {
      alertaGenerada = this._notificarQuiebreStock(producto);
    }

    return {
      movimiento: {
        id_movimiento: entrada.id_movimiento,
        tipo: 'ENTRADA',
        cantidad: cantidad,
        stock_anterior: entrada.stock_anterior,
        stock_nuevo: entrada.stock_nuevo
      },
      producto: productoActualizado,
      alerta: alertaGenerada,
      alerta_atendida: alertaAtendida
    };
  }

  /**
   * ESCENARIO 2: Procesar Salida por Venta (Descuento de Stock)
   * (Diagrama de Secuencia — Sección 5.2 del informe de software)
   * Flujo: Módulo A → InventarioService.procesarSalidaVenta()
   *   → SalidaInventario.registrar() [Template Method]
   *   → actualizarStock(-cantidad) → registrar() en Kardex
   */
  procesarSalidaVenta(idProducto, cantidad, idBodega, referencia) {
    // Crear instancia de SalidaInventario (Create Message del diagrama de secuencia)
    const salida = new SalidaInventario({
      id_producto: idProducto,
      cantidad: cantidad,
      id_bodega: idBodega,
      referencia: referencia,
      motivo: 'Salida por venta'
    });

    // Ejecutar Template Method: validar() → aplicarDescuentoStock() → actualizarKardex()
    // Si stock insuficiente, validar() lanza Error (equiv. a SIGNAL SQLSTATE '45000')
    salida.registrar(this.db);

    // Obtener producto actualizado
    const productoActualizado = Producto.getById(this.db, idProducto);
    const producto = new Producto(productoActualizado);

    // Evaluar punto de reposición tras la salida
    let alertaGenerada = null;
    if (producto.evaluarPuntoReposicion()) {
      alertaGenerada = this._notificarQuiebreStock(producto);
    }

    return {
      movimiento: {
        id_movimiento: salida.id_movimiento,
        tipo: 'SALIDA',
        cantidad: cantidad,
        stock_anterior: salida.stock_anterior,
        stock_nuevo: salida.stock_nuevo
      },
      producto: productoActualizado,
      alerta: alertaGenerada
    };
  }

  /**
   * Notificación de quiebre de stock (Patrón Observer).
   * Corresponde a notificarQuiebreStock() del diagrama de secuencia (mensaje asíncrono).
   * Dispara notify() en todos los observadores registrados (Módulo C).
   */
  _notificarQuiebreStock(producto) {
    const evento = {
      id_producto: producto.id_producto,
      codigo: producto.codigo,
      descripcion: producto.descripcion,
      stock_actual: producto.stock_actual,
      stock_minimo: producto.stock_minimo,
      stock_max: producto.stock_max
    };

    // Notificar a todos los observadores (Patrón Observer)
    Producto.notifyObservers(evento, this.db);

    return evento;
  }

  /**
   * Marca como ATENDIDA cualquier alerta pendiente del producto cuando el stock
   * ya se recuperó por encima del mínimo.
   */
  _atenderAlertasPendientes(producto) {
    const pendientes = this.db.prepare(`
      SELECT id_alerta
      FROM alertas_reposicion
      WHERE id_producto = ? AND estado = 'PENDIENTE'
    `).all(producto.id_producto);

    if (pendientes.length === 0) {
      return null;
    }

    this.db.prepare(`
      UPDATE alertas_reposicion
      SET estado = 'ATENDIDA'
      WHERE id_producto = ? AND estado = 'PENDIENTE'
    `).run(producto.id_producto);

    return {
      id_producto: producto.id_producto,
      alertas_atendidas: pendientes.length
    };
  }
}
