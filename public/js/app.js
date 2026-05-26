// ============================================================
// APP — Controlador principal SPA
// Router hash-based, gestión de vistas, toasts y modales
// ============================================================

const App = {
  currentView: 'dashboard',

  init() {
    // Navegación por sidebar
    document.querySelectorAll('.nav-item').forEach(item => {
      item.addEventListener('click', () => {
        const view = item.dataset.view;
        this.navigate(view);
      });
    });

    // Botón refrescar
    document.getElementById('refresh-btn').addEventListener('click', () => {
      this.navigate(this.currentView);
    });

    // Modal handlers
    document.getElementById('modal-close').addEventListener('click', () => this.closeModal());
    document.getElementById('modal-cancel').addEventListener('click', () => this.closeModal());
    document.getElementById('modal-overlay').addEventListener('click', (e) => {
      if (e.target === e.currentTarget) this.closeModal();
    });

    // Hash routing
    window.addEventListener('hashchange', () => {
      const view = location.hash.slice(1) || 'dashboard';
      this.navigate(view);
    });

    // Cargar vista inicial
    const initialView = location.hash.slice(1) || 'dashboard';
    this.navigate(initialView);

    // Actualizar badge de alertas
    this.updateAlertasBadge();
  },

  navigate(view) {
    this.currentView = view;

    // Actualizar menú activo
    document.querySelectorAll('.nav-item').forEach(item => {
      item.classList.toggle('active', item.dataset.view === view);
    });

    // Actualizar título
    const titles = {
      dashboard: 'Dashboard',
      productos: 'Gestión de Productos',
      entradas: 'Registro de Entradas',
      salidas: 'Registro de Salidas',
      alertas: 'Alertas y Solicitudes'
    };
    document.getElementById('page-title').textContent = titles[view] || 'Dashboard';

    // Cargar vista
    const app = document.getElementById('app');
    app.innerHTML = '<div class="loading-container"><div class="spinner"></div><p>Cargando...</p></div>';

    switch (view) {
      case 'dashboard': this.loadDashboard(); break;
      case 'productos': ProductosView.render(); break;
      case 'entradas': EntradasView.render(); break;
      case 'salidas': SalidasView.render(); break;
      case 'alertas': this.loadAlertas(); break;
      default: this.loadDashboard();
    }
  },

  async loadDashboard() {
    try {
      const { data } = await API.getDashboard();
      const app = document.getElementById('app');

      app.innerHTML = `
        <div class="stats-grid">
          <div class="stat-card blue">
            <div class="stat-icon">📦</div>
            <div class="stat-value">${data.total_productos}</div>
            <div class="stat-label">Productos Activos</div>
          </div>
          <div class="stat-card ${data.productos_stock_bajo.length > 0 ? 'red' : 'green'}">
            <div class="stat-icon">${data.productos_stock_bajo.length > 0 ? '⚠️' : '✅'}</div>
            <div class="stat-value">${data.productos_stock_bajo.length}</div>
            <div class="stat-label">Stock Bajo Mínimo</div>
          </div>
          <div class="stat-card green">
            <div class="stat-icon">🔄</div>
            <div class="stat-value">${data.total_movimientos_hoy}</div>
            <div class="stat-label">Movimientos Hoy</div>
          </div>
          <div class="stat-card yellow">
            <div class="stat-icon">🔔</div>
            <div class="stat-value">${data.alertas_pendientes}</div>
            <div class="stat-label">Alertas Pendientes</div>
          </div>
          <div class="stat-card purple">
            <div class="stat-icon">💰</div>
            <div class="stat-value">$${this.formatNumber(data.valor_total_inventario)}</div>
            <div class="stat-label">Valor del Inventario</div>
          </div>
        </div>

        <div class="two-column">
          <div class="card">
            <div class="card-header">
              <h3>⚠️ Productos con Stock Bajo</h3>
            </div>
            <div class="card-body">
              ${data.productos_stock_bajo.length === 0
                ? '<div class="empty-state"><div class="empty-icon">✅</div><p>Todos los productos tienen stock suficiente</p></div>'
                : `<div class="table-container"><table>
                    <thead><tr><th>Código</th><th>Producto</th><th>Stock</th><th>Mínimo</th></tr></thead>
                    <tbody>${data.productos_stock_bajo.map(p => `
                      <tr>
                        <td><span class="badge badge-neutral">${p.codigo}</span></td>
                        <td>${p.descripcion}</td>
                        <td><span class="badge badge-danger">📦 ${p.stock_actual}</span></td>
                        <td>${p.stock_minimo}</td>
                      </tr>`).join('')}
                    </tbody></table></div>`
              }
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <h3>🕐 Movimientos Recientes</h3>
            </div>
            <div class="card-body">
              ${data.movimientos_recientes.length === 0
                ? '<div class="empty-state"><div class="empty-icon">📋</div><p>Sin movimientos recientes</p></div>'
                : `<div class="table-container"><table>
                    <thead><tr><th>Tipo</th><th>Producto</th><th>Cant.</th><th>Fecha</th></tr></thead>
                    <tbody>${data.movimientos_recientes.map(m => `
                      <tr>
                        <td><span class="badge badge-${m.tipo_movimiento.toLowerCase()}">${this.getMovIcon(m.tipo_movimiento)} ${m.tipo_movimiento}</span></td>
                        <td>${m.producto_codigo}</td>
                        <td class="font-bold">${m.cantidad}</td>
                        <td class="text-muted">${this.formatDate(m.fecha)}</td>
                      </tr>`).join('')}
                    </tbody></table></div>`
              }
            </div>
          </div>
        </div>
      `;
    } catch (error) {
      this.showToast(error.message, 'error');
    }
  },

  async loadAlertas() {
    try {
      const [alertasRes, solicitudesRes] = await Promise.all([
        API.getAlertas(),
        API.getSolicitudes()
      ]);
      const alertas = alertasRes.data;
      const solicitudes = solicitudesRes.data;
      const app = document.getElementById('app');

      app.innerHTML = `
        <div class="card mb-2">
          <div class="card-header">
            <h3>🔔 Alertas de Reposición</h3>
            <span class="badge badge-danger">${alertas.filter(a => a.estado === 'PENDIENTE').length} pendientes</span>
          </div>
          <div class="card-body">
            ${alertas.length === 0
              ? '<div class="empty-state"><div class="empty-icon">✅</div><p>No hay alertas</p></div>'
              : `<div class="table-container"><table>
                  <thead><tr><th>ID</th><th>Producto</th><th>Stock Detectado</th><th>Stock Mínimo</th><th>Fecha</th><th>Estado</th></tr></thead>
                  <tbody>${alertas.map(a => `
                    <tr>
                      <td>#${a.id_alerta}</td>
                      <td><strong>${a.producto_codigo}</strong> — ${a.producto_desc}</td>
                      <td><span class="badge badge-danger">📦 ${a.stock_detectado}</span></td>
                      <td>${a.stock_minimo}</td>
                      <td class="text-muted">${this.formatDate(a.fecha_alerta)}</td>
                      <td><span class="badge ${a.estado === 'PENDIENTE' ? 'badge-warning' : a.estado === 'ATENDIDA' ? 'badge-success' : 'badge-neutral'}">${a.estado}</span></td>
                    </tr>`).join('')}
                  </tbody></table></div>`
            }
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <h3>📋 Solicitudes de Compra</h3>
            <span class="badge badge-info">${solicitudes.filter(s => s.estado === 'PENDIENTE').length} pendientes</span>
          </div>
          <div class="card-body">
            ${solicitudes.length === 0
              ? '<div class="empty-state"><div class="empty-icon">📋</div><p>No hay solicitudes</p></div>'
              : `<div class="table-container"><table>
                  <thead><tr><th>ID</th><th>Producto</th><th>Bodega</th><th>Cantidad Sugerida</th><th>Fecha</th><th>Estado</th></tr></thead>
                  <tbody>${solicitudes.map(s => `
                    <tr>
                      <td>#${s.id_solicitud}</td>
                      <td><strong>${s.producto_codigo}</strong> — ${s.producto_desc}</td>
                      <td>${s.bodega_nombre}</td>
                      <td class="font-bold">${s.cantidad_sugerida}</td>
                      <td class="text-muted">${this.formatDate(s.fecha_solicitud)}</td>
                      <td><span class="badge ${s.estado === 'PENDIENTE' ? 'badge-warning' : s.estado === 'APROBADA' ? 'badge-success' : 'badge-danger'}">${s.estado}</span></td>
                    </tr>`).join('')}
                  </tbody></table></div>`
            }
          </div>
        </div>
      `;
    } catch (error) {
      this.showToast(error.message, 'error');
    }
  },

  // ── Toast notifications ──
  showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    const icons = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
      <span class="toast-icon">${icons[type]}</span>
      <span class="toast-message">${message}</span>
    `;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.animation = 'slideIn 0.3s ease reverse forwards';
      setTimeout(() => toast.remove(), 300);
    }, 4000);
  },

  // ── Modal ──
  showModal(title, bodyHtml, onSave, options = {}) {
    document.getElementById('modal-title').textContent = title;
    document.getElementById('modal-body').innerHTML = bodyHtml;
    document.getElementById('modal-overlay').style.display = 'flex';

    const saveBtn = document.getElementById('modal-save');
    saveBtn.textContent = options.saveText || 'Guardar';
    saveBtn.className = `btn ${options.saveClass || 'btn-primary'}`;

    // Limpiar event listeners previos
    const newSaveBtn = saveBtn.cloneNode(true);
    saveBtn.parentNode.replaceChild(newSaveBtn, saveBtn);
    newSaveBtn.addEventListener('click', onSave);
  },

  closeModal() {
    document.getElementById('modal-overlay').style.display = 'none';
  },

  // ── Utilidades ──
  async updateAlertasBadge() {
    try {
      const { data } = await API.getAlertasPendientes();
      const badge = document.getElementById('alertas-badge');
      if (data.length > 0) {
        badge.textContent = data.length;
        badge.style.display = 'inline';
      } else {
        badge.style.display = 'none';
      }
    } catch (e) { /* silenciar */ }
  },

  formatNumber(val) {
    return parseFloat(val || 0).toLocaleString('es-EC', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  },

  formatCurrency(val) {
    return '$' + this.formatNumber(val);
  },

  formatDate(dateStr) {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    return d.toLocaleDateString('es-EC', { day: '2-digit', month: 'short', year: 'numeric' });
  },

  getMovIcon(tipo) {
    return { ENTRADA: '📥', SALIDA: '📤', AJUSTE: '🔧' }[tipo] || '📋';
  },

  getStockBadge(stock_actual, stock_minimo) {
    if (stock_actual <= stock_minimo) return `<span class="badge badge-danger">🔴 ${stock_actual}</span>`;
    if (stock_actual <= stock_minimo * 2) return `<span class="badge badge-warning">🟡 ${stock_actual}</span>`;
    return `<span class="badge badge-success">🟢 ${stock_actual}</span>`;
  },
};

document.addEventListener('DOMContentLoaded', () => App.init());
