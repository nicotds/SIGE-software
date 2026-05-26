// ============================================================
// VISTA: Registro de Salidas de Inventario + Alertas de Stock
// Correspondencia UML: CU6 — Procesar Salida por Venta
// Diagrama de Secuencia: Escenario 2 — Salida por Venta
// Funcionalidad MVP #3: Registrar salida, alerta si stock bajo mínimo
// Patrón Observer: se demuestra cuando la salida provoca stock ≤ mínimo
// ============================================================

const SalidasView = {
  productos: [],
  bodegas: [],

  async render() {
    try {
      const { data } = await API.getProductos();
      this.productos = data.productos;
      this.bodegas = data.bodegas;

      const [movimientosRes, alertasRes] = await Promise.all([
        API.getMovimientos({ tipo_movimiento: 'SALIDA' }),
        API.getAlertasPendientes()
      ]);

      const movimientos = movimientosRes.data;
      const alertasPendientes = alertasRes.data;

      const app = document.getElementById('app');
      app.innerHTML = `
        <div class="two-column">
          <!-- Formulario de salida -->
          <div>
            <div class="card">
              <div class="card-header">
                <h3>📤 Registrar Salida de Inventario</h3>
              </div>
              <div class="card-body">
                <div id="sal-product-info-panel"></div>
                <div class="form-grid">
                  <div class="form-group full-width">
                    <label>Producto *</label>
                    <select id="sal-producto" style="width:100%">
                      <option value="">Seleccionar producto...</option>
                      ${this.productos.map(p => `<option value="${p.id_producto}">[${p.codigo}] ${p.descripcion} — Stock: ${p.stock_actual}</option>`).join('')}
                    </select>
                  </div>
                  <div class="form-group">
                    <label>Bodega *</label>
                    <select id="sal-bodega">
                      ${this.bodegas.map(b => `<option value="${b.id_bodega}">${b.nombre}</option>`).join('')}
                    </select>
                  </div>
                  <div class="form-group">
                    <label>Cantidad *</label>
                    <input type="number" id="sal-cantidad" min="1" value="1" placeholder="Cantidad">
                  </div>
                  <div class="form-group full-width">
                    <label>Referencia (Nro. Factura)</label>
                    <input type="text" id="sal-referencia" placeholder="Ej: FAC-010, PED-003">
                  </div>
                </div>
                <div class="mt-2">
                  <button class="btn btn-danger" id="btn-registrar-salida" style="width:100%">
                    📤 Registrar Salida
                  </button>
                </div>
              </div>
            </div>

            <!-- Panel de alertas pendientes -->
            ${alertasPendientes.length > 0 ? `
            <div class="card" style="border-color: var(--danger)">
              <div class="card-header" style="background: var(--danger-light)">
                <h3 style="color: var(--danger)">🔔 Alertas de Stock Bajo (${alertasPendientes.length})</h3>
              </div>
              <div class="card-body" style="padding:0">
                <div class="table-container">
                  <table>
                    <thead><tr><th>Producto</th><th>Stock</th><th>Mínimo</th><th>Fecha</th></tr></thead>
                    <tbody>
                      ${alertasPendientes.map(a => `
                        <tr>
                          <td><strong>${a.producto_codigo}</strong></td>
                          <td><span class="badge badge-danger">🔴 ${a.stock_detectado}</span></td>
                          <td>${a.stock_minimo}</td>
                          <td class="text-muted">${App.formatDate(a.fecha_alerta)}</td>
                        </tr>
                      `).join('')}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>` : ''}
          </div>

          <!-- Últimas salidas -->
          <div class="card">
            <div class="card-header">
              <h3>🕐 Últimas Salidas</h3>
            </div>
            <div class="card-body" style="padding:0">
              <div class="table-container">
                <table>
                  <thead>
                    <tr><th>Producto</th><th>Cant.</th><th>Stock</th><th>Ref.</th><th>Fecha</th></tr>
                  </thead>
                  <tbody>
                    ${movimientos.length === 0
                      ? '<tr><td colspan="5"><div class="empty-state"><p>Sin salidas registradas</p></div></td></tr>'
                      : movimientos.slice(0, 15).map(m => `
                        <tr>
                          <td><span class="badge badge-neutral">${m.producto_codigo}</span></td>
                          <td class="font-bold text-danger">-${m.cantidad}</td>
                          <td>${m.stock_nuevo !== null ? m.stock_nuevo : '—'}</td>
                          <td class="text-muted">${m.referencia || '—'}</td>
                          <td class="text-muted">${App.formatDate(m.fecha)}</td>
                        </tr>`).join('')}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      `;

      // Event listeners
      document.getElementById('sal-producto').addEventListener('change', (e) => {
        this._showProductInfo(parseInt(e.target.value));
      });

      document.getElementById('btn-registrar-salida').addEventListener('click', () => {
        this.handleSubmit();
      });

    } catch (error) {
      App.showToast(error.message, 'error');
    }
  },

  _showProductInfo(idProducto) {
    const panel = document.getElementById('sal-product-info-panel');
    if (!idProducto) {
      panel.innerHTML = '';
      return;
    }
    const p = this.productos.find(pr => pr.id_producto === idProducto);
    if (!p) return;

    const isLow = p.stock_actual <= p.stock_minimo;
    const isWarning = p.stock_actual <= p.stock_minimo * 2;

    panel.innerHTML = `
      <div class="product-info-card" style="${isLow ? 'border: 1px solid var(--danger)' : isWarning ? 'border: 1px solid var(--warning)' : ''}">
        <div class="info-item">
          <label>Stock Disponible</label>
          <span>${App.getStockBadge(p.stock_actual, p.stock_minimo)}</span>
        </div>
        <div class="info-item">
          <label>Stock Mínimo</label>
          <span>${p.stock_minimo}</span>
        </div>
        <div class="info-item">
          <label>Precio Venta</label>
          <span>$${parseFloat(p.precio_venta).toFixed(2)}</span>
        </div>
        <div class="info-item">
          <label>Máx. Salida</label>
          <span class="font-bold">${p.stock_actual}</span>
        </div>
      </div>
      ${isLow ? '<p style="color:var(--danger);font-size:12px;font-weight:600;margin-bottom:12px">⚠️ ATENCIÓN: Este producto ya tiene stock bajo el mínimo</p>' : ''}
      ${isWarning && !isLow ? '<p style="color:var(--warning);font-size:12px;font-weight:600;margin-bottom:12px">⚡ Precaución: El stock está próximo al mínimo</p>' : ''}
    `;

    // Actualizar max del input de cantidad
    document.getElementById('sal-cantidad').max = p.stock_actual;
  },

  async handleSubmit() {
    const id_producto = parseInt(document.getElementById('sal-producto').value);
    const cantidad = parseInt(document.getElementById('sal-cantidad').value);
    const id_bodega = parseInt(document.getElementById('sal-bodega').value);
    const referencia = document.getElementById('sal-referencia').value.trim();

    if (!id_producto) {
      App.showToast('Selecciona un producto', 'warning');
      return;
    }
    if (!cantidad || cantidad <= 0) {
      App.showToast('La cantidad debe ser mayor a 0', 'warning');
      return;
    }

    // Validación client-side de stock
    const producto = this.productos.find(p => p.id_producto === id_producto);
    if (producto && cantidad > producto.stock_actual) {
      App.showToast(`Stock insuficiente. Disponible: ${producto.stock_actual}, solicitado: ${cantidad}`, 'error');
      return;
    }

    try {
      const { data } = await API.registrarSalida({ id_producto, cantidad, id_bodega, referencia });

      App.showToast(
        `Salida registrada: -${cantidad} unidades de ${data.producto.codigo}. Stock: ${data.movimiento.stock_anterior} → ${data.movimiento.stock_nuevo}`,
        'success'
      );

      // ═══ PATRÓN OBSERVER EN ACCIÓN ═══
      // Si el stock cayó al mínimo, el backend activó el Observer que notificó
      // al Módulo C y generó una alerta + solicitud de compra automáticamente
      if (data.alerta) {
        setTimeout(() => {
          App.showToast(
            `🔔 ALERTA DE REPOSICIÓN: "${data.alerta.descripcion}" llegó a stock crítico (${data.alerta.stock_actual} unidades). El patrón Observer notificó al Módulo C y se generó una solicitud de compra automática.`,
            'warning'
          );
        }, 800);
        App.updateAlertasBadge();
      }

      // Re-renderizar
      this.render();

    } catch (error) {
      App.showToast(error.message, 'error');
    }
  }
};
