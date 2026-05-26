// ============================================================
// API CLIENT — Módulo de comunicación con el backend
// Centraliza todas las llamadas fetch() a las APIs REST
// ============================================================

const API = {
  /** Wrapper genérico para peticiones HTTP */
  async request(url, options = {}) {
    try {
      const config = {
        headers: { 'Content-Type': 'application/json' },
        ...options,
      };
      if (config.body && typeof config.body === 'object') {
        config.body = JSON.stringify(config.body);
      }
      const response = await fetch(url, config);
      const data = await response.json();
      if (!data.success) {
        throw new Error(data.error || 'Error en la operación');
      }
      return data;
    } catch (error) {
      if (error.message === 'Failed to fetch') {
        throw new Error('No se puede conectar al servidor');
      }
      throw error;
    }
  },

  // ── Productos ──
  async getProductos(filters = {}) {
    const params = new URLSearchParams();
    if (filters.search) params.set('search', filters.search);
    if (filters.categoria_id) params.set('categoria_id', filters.categoria_id);
    if (filters.estado) params.set('estado', filters.estado);
    const qs = params.toString();
    return this.request(`/api/productos${qs ? '?' + qs : ''}`);
  },

  async getProducto(id) {
    return this.request(`/api/productos/${id}`);
  },

  async createProducto(data) {
    return this.request('/api/productos', { method: 'POST', body: data });
  },

  async updateProducto(id, data) {
    return this.request(`/api/productos/${id}`, { method: 'PUT', body: data });
  },

  async deleteProducto(id) {
    return this.request(`/api/productos/${id}`, { method: 'DELETE' });
  },

  // ── Movimientos ──
  async registrarEntrada(data) {
    return this.request('/api/movimientos/entrada', { method: 'POST', body: data });
  },

  async registrarSalida(data) {
    return this.request('/api/movimientos/salida', { method: 'POST', body: data });
  },

  async getMovimientos(filters = {}) {
    const params = new URLSearchParams();
    if (filters.id_producto) params.set('id_producto', filters.id_producto);
    if (filters.tipo_movimiento) params.set('tipo_movimiento', filters.tipo_movimiento);
    const qs = params.toString();
    return this.request(`/api/movimientos${qs ? '?' + qs : ''}`);
  },

  async getKardex(idProducto) {
    return this.request(`/api/movimientos/kardex/${idProducto}`);
  },

  // ── Alertas ──
  async getAlertas() { return this.request('/api/alertas'); },
  async getAlertasPendientes() { return this.request('/api/alertas/pendientes'); },
  async getSolicitudes() { return this.request('/api/alertas/solicitudes'); },
  async getDashboard() { return this.request('/api/alertas/dashboard'); },
};
