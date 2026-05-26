// ============================================================
// VISTA: Registro de Entradas de Inventario
// Correspondencia UML: CU5 — Procesar Entrada de Mercadería
// Diagrama de Secuencia: Escenario 3
// Funcionalidad MVP #2: Registrar entrada, actualizar stock
// ============================================================

const EntradasView = {
  productos: [],
  bodegas: [],
  selectedProduct: null,

  async render() {
    try {
      const { data } = await API.getProductos();
      this.productos = data.productos;
      this.bodegas = data.bodegas;

      const { data: movimientos } = await API.getMovimientos({ tipo_movimiento: 'ENTRADA' });

      const app = document.getElementById('app');
      app.innerHTML = `
        <div class="two-column">
          <!-- Formulario de entrada -->
          <div class="card">
            <div class="card-header">
              <h3>📥 Registrar Entrada de Inventario</h3>
            </div>
            <div class="card-body">
              <div id="product-info-panel"></div>
              <div class="form-grid">
                <div class="form-group full-width">
                  <label>Producto *</label>
                  <select id="ent-producto" style="width:100%">
                    <option value="">Seleccionar producto...</option>
                    ${this.productos.map(p => `<option value="${p.id_producto}">[${p.codigo}] ${p.descripcion} — Stock: ${p.stock_actual}</option>`).join('')}
                  </select>
                </div>
                <div class="form-group">
                  <label>Bodega *</label>
                  <select id="ent-bodega">
                    ${this.bodegas.map(b => `<option value="${b.id_bodega}">${b.nombre}</option>`).join('')}
                  </select>
                </div>
                <div class="form-group">
                  <label>Cantidad *</label>
                  <input type="number" id="ent-cantidad" min="1" value="1" placeholder="Cantidad">
                </div>
                <div class="form-group full-width">
                  <label>Referencia</label>
                  <input type="text" id="ent-referencia" placeholder="Ej: REC-010, OC-005">
                </div>
              </div>
              <div class="mt-2">
                <button class="btn btn-success" id="btn-registrar-entrada" style="width:100%">
                  📥 Registrar Entrada
                </button>
              </div>
            </div>
          </div>

          <!-- Movimientos recientes -->
          <div class="card">
            <div class="card-header">
              <h3>🕐 Últimas Entradas</h3>
            </div>
            <div class="card-body" style="padding:0">
              <div class="table-container">
                <table>
                  <thead>
                    <tr><th>Producto</th><th>Cant.</th><th>Bodega</th><th>Ref.</th><th>Fecha</th></tr>
                  </thead>
                  <tbody>
                    ${movimientos.length === 0
                      ? '<tr><td colspan="5"><div class="empty-state"><p>Sin entradas registradas</p></div></td></tr>'
                      : movimientos.slice(0, 15).map(m => `
                        <tr>
                          <td><span class="badge badge-neutral">${m.producto_codigo}</span></td>
                          <td class="font-bold text-success">+${m.cantidad}</td>
                          <td class="text-muted">${m.bodega_nombre}</td>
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
      document.getElementById('ent-producto').addEventListener('change', (e) => {
        this._showProductInfo(parseInt(e.target.value));
      });

      document.getElementById('btn-registrar-entrada').addEventListener('click', () => {
        this.handleSubmit();
      });

    } catch (error) {
      App.showToast(error.message, 'error');
    }
  },

  _showProductInfo(idProducto) {
    const panel = document.getElementById('product-info-panel');
    if (!idProducto) {
      panel.innerHTML = '';
      this.selectedProduct = null;
      return;
    }
    const p = this.productos.find(pr => pr.id_producto === idProducto);
    if (!p) return;
    this.selectedProduct = p;

    panel.innerHTML = `
      <div class="product-info-card">
        <div class="info-item">
          <label>Stock Actual</label>
          <span>${App.getStockBadge(p.stock_actual, p.stock_minimo)}</span>
        </div>
        <div class="info-item">
          <label>Stock Mínimo</label>
          <span>${p.stock_minimo}</span>
        </div>
        <div class="info-item">
          <label>Stock Máximo</label>
          <span>${p.stock_max}</span>
        </div>
        <div class="info-item">
          <label>Precio Costo</label>
          <span>$${parseFloat(p.precio_costo).toFixed(2)}</span>
        </div>
      </div>
    `;
  },

  async handleSubmit() {
    const id_producto = parseInt(document.getElementById('ent-producto').value);
    const cantidad = parseInt(document.getElementById('ent-cantidad').value);
    const id_bodega = parseInt(document.getElementById('ent-bodega').value);
    const referencia = document.getElementById('ent-referencia').value.trim();

    if (!id_producto) {
      App.showToast('Selecciona un producto', 'warning');
      return;
    }
    if (!cantidad || cantidad <= 0) {
      App.showToast('La cantidad debe ser mayor a 0', 'warning');
      return;
    }

    try {
      const { data } = await API.registrarEntrada({ id_producto, cantidad, id_bodega, referencia });

      App.showToast(
        `Entrada registrada: +${cantidad} unidades de ${data.producto.codigo}. Stock: ${data.movimiento.stock_anterior} → ${data.movimiento.stock_nuevo}`,
        'success'
      );

      // Si se generó alerta, mostrar warning
      if (data.alerta) {
        App.showToast(
          `⚠️ ALERTA: Stock bajo para ${data.alerta.codigo}. Stock actual: ${data.alerta.stock_actual} (mín: ${data.alerta.stock_minimo}). Se generó solicitud de compra.`,
          'warning'
        );
        App.updateAlertasBadge();
      }

      // Re-renderizar
      this.render();

    } catch (error) {
      App.showToast(error.message, 'error');
    }
  }
};
