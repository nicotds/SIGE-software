// ============================================================
// VISTA: Gestión de Productos (CRUD)
// Correspondencia UML: Clase Producto — diagrama de clases
// Funcionalidad MVP #1: Crear, listar, editar, eliminar productos
// ============================================================

const ProductosView = {
  productos: [],
  categorias: [],
  bodegas: [],

  async render() {
    try {
      const { data } = await API.getProductos();
      this.productos = data.productos;
      this.categorias = data.categorias;
      this.bodegas = data.bodegas;

      const app = document.getElementById('app');
      app.innerHTML = `
        <div class="section-header">
          <div class="flex gap-2" style="align-items:center">
            <div class="search-bar">
              <input type="text" id="search-productos" placeholder="Buscar producto..." value="">
            </div>
            <select id="filter-categoria" class="btn btn-ghost btn-sm" style="padding:8px 12px;font-size:13px;background:var(--bg-primary);color:var(--text-primary);border:1px solid var(--border);border-radius:var(--radius-xs)">
              <option value="">Todas las categorías</option>
              ${this.categorias.map(c => `<option value="${c.categoria_id}">${'—'.repeat(c.nivel - 1)} ${c.nombre}</option>`).join('')}
            </select>
          </div>
          <button class="btn btn-primary" id="btn-nuevo-producto">
            ➕ Nuevo Producto
          </button>
        </div>

        <div class="card">
          <div class="card-body" style="padding:0">
            <div class="table-container">
              <table>
                <thead>
                  <tr>
                    <th>Código</th>
                    <th>Descripción</th>
                    <th>Categoría</th>
                    <th>Marca</th>
                    <th>Talla</th>
                    <th>Color</th>
                    <th style="text-align:right">P. Costo</th>
                    <th style="text-align:right">P. Venta</th>
                    <th style="text-align:center">Stock</th>
                    <th style="text-align:center">Mín</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody id="productos-tbody">
                  ${this._renderRows(this.productos)}
                </tbody>
              </table>
            </div>
          </div>
        </div>
        <p class="text-muted" style="font-size:12px;margin-top:8px">
          Mostrando ${this.productos.length} productos activos
        </p>
      `;

      // Event listeners
      document.getElementById('btn-nuevo-producto').addEventListener('click', () => this.showCreateModal());

      document.getElementById('search-productos').addEventListener('input', (e) => {
        this._filterAndRender();
      });

      document.getElementById('filter-categoria').addEventListener('change', () => {
        this._filterAndRender();
      });

      this._bindTableActions();

    } catch (error) {
      App.showToast(error.message, 'error');
    }
  },

  _renderRows(productos) {
    if (productos.length === 0) {
      return `<tr><td colspan="11"><div class="empty-state"><div class="empty-icon">📦</div><p>No se encontraron productos</p></div></td></tr>`;
    }
    return productos.map(p => `
      <tr data-id="${p.id_producto}">
        <td><span class="badge badge-neutral">${p.codigo}</span></td>
        <td><strong>${p.descripcion}</strong></td>
        <td class="text-muted">${p.categoria_nombre || '—'}</td>
        <td>${p.marca || '—'}</td>
        <td>${p.talla || '—'}</td>
        <td>${p.color || '—'}</td>
        <td class="text-right">$${parseFloat(p.precio_costo).toFixed(2)}</td>
        <td class="text-right">$${parseFloat(p.precio_venta).toFixed(2)}</td>
        <td style="text-align:center">${App.getStockBadge(p.stock_actual, p.stock_minimo)}</td>
        <td style="text-align:center" class="text-muted">${p.stock_minimo}</td>
        <td>
          <div class="actions-cell">
            <button class="btn-action" title="Editar" onclick="ProductosView.showEditModal(${p.id_producto})">✏️</button>
            <button class="btn-action delete" title="Eliminar" onclick="ProductosView.handleDelete(${p.id_producto}, '${p.descripcion.replace(/'/g, "\\'")}')">🗑️</button>
          </div>
        </td>
      </tr>
    `).join('');
  },

  async _filterAndRender() {
    const search = document.getElementById('search-productos').value;
    const categoria = document.getElementById('filter-categoria').value;
    try {
      const { data } = await API.getProductos({ search, categoria_id: categoria });
      this.productos = data.productos;
      document.getElementById('productos-tbody').innerHTML = this._renderRows(this.productos);
      this._bindTableActions();
    } catch (e) { /* silenciar */ }
  },

  _bindTableActions() {
    // Los onclick están inline en los botones
  },

  showCreateModal() {
    const html = this._getFormHtml();
    App.showModal('Nuevo Producto', html, () => this.handleCreate());
  },

  async showEditModal(id) {
    try {
      const { data: producto } = await API.getProducto(id);
      const html = this._getFormHtml(producto);
      App.showModal('Editar Producto', html, () => this.handleEdit(id), { saveText: 'Actualizar' });
    } catch (error) {
      App.showToast(error.message, 'error');
    }
  },

  _getFormHtml(p = {}) {
    return `
      <div class="form-grid">
        <div class="form-group">
          <label>Código *</label>
          <input type="text" id="f-codigo" value="${p.codigo || ''}" placeholder="ZAP-X-001" required>
        </div>
        <div class="form-group">
          <label>Categoría *</label>
          <select id="f-categoria">
            <option value="">Seleccionar...</option>
            ${this.categorias.map(c => `<option value="${c.categoria_id}" ${p.categoria_id == c.categoria_id ? 'selected' : ''}>${'—'.repeat(c.nivel - 1)} ${c.nombre}</option>`).join('')}
          </select>
        </div>
        <div class="form-group full-width">
          <label>Descripción *</label>
          <input type="text" id="f-descripcion" value="${p.descripcion || ''}" placeholder="Zapato Oxford Caballero Negro 40">
        </div>
        <div class="form-group">
          <label>Marca</label>
          <input type="text" id="f-marca" value="${p.marca || ''}" placeholder="Nike">
        </div>
        <div class="form-group">
          <label>Modelo</label>
          <input type="text" id="f-modelo" value="${p.modelo || ''}" placeholder="Air Max">
        </div>
        <div class="form-group">
          <label>Talla</label>
          <input type="text" id="f-talla" value="${p.talla || ''}" placeholder="42">
        </div>
        <div class="form-group">
          <label>Color</label>
          <input type="text" id="f-color" value="${p.color || ''}" placeholder="Negro">
        </div>
        <div class="form-group">
          <label>Precio Costo ($)</label>
          <input type="number" id="f-precio-costo" value="${p.precio_costo || 0}" min="0" step="0.01">
        </div>
        <div class="form-group">
          <label>Precio Venta ($)</label>
          <input type="number" id="f-precio-venta" value="${p.precio_venta || 0}" min="0" step="0.01">
        </div>
        ${!p.id_producto ? `
        <div class="form-group">
          <label>Stock Inicial</label>
          <input type="number" id="f-stock-actual" value="0" min="0">
        </div>` : ''}
        <div class="form-group">
          <label>Stock Mínimo</label>
          <input type="number" id="f-stock-minimo" value="${p.stock_minimo || 5}" min="0">
        </div>
        <div class="form-group">
          <label>Stock Máximo</label>
          <input type="number" id="f-stock-max" value="${p.stock_max || 100}" min="1">
        </div>
      </div>
    `;
  },

  _getFormData() {
    return {
      codigo: document.getElementById('f-codigo').value.trim(),
      descripcion: document.getElementById('f-descripcion').value.trim(),
      categoria_id: parseInt(document.getElementById('f-categoria').value) || null,
      marca: document.getElementById('f-marca').value.trim(),
      modelo: document.getElementById('f-modelo').value.trim(),
      talla: document.getElementById('f-talla').value.trim(),
      color: document.getElementById('f-color').value.trim(),
      precio_costo: parseFloat(document.getElementById('f-precio-costo').value) || 0,
      precio_venta: parseFloat(document.getElementById('f-precio-venta').value) || 0,
      stock_actual: document.getElementById('f-stock-actual')?.value ? parseInt(document.getElementById('f-stock-actual').value) : undefined,
      stock_minimo: parseInt(document.getElementById('f-stock-minimo').value) || 5,
      stock_max: parseInt(document.getElementById('f-stock-max').value) || 100,
    };
  },

  async handleCreate() {
    const data = this._getFormData();
    if (!data.codigo || !data.descripcion || !data.categoria_id) {
      App.showToast('Código, descripción y categoría son requeridos', 'warning');
      return;
    }
    try {
      await API.createProducto(data);
      App.closeModal();
      App.showToast(`Producto "${data.descripcion}" creado exitosamente`, 'success');
      this.render();
    } catch (error) {
      App.showToast(error.message, 'error');
    }
  },

  async handleEdit(id) {
    const data = this._getFormData();
    if (!data.codigo || !data.descripcion || !data.categoria_id) {
      App.showToast('Código, descripción y categoría son requeridos', 'warning');
      return;
    }
    try {
      await API.updateProducto(id, data);
      App.closeModal();
      App.showToast('Producto actualizado correctamente', 'success');
      this.render();
    } catch (error) {
      App.showToast(error.message, 'error');
    }
  },

  async handleDelete(id, nombre) {
    App.showModal(
      'Confirmar Eliminación',
      `<p style="font-size:14px">¿Estás seguro de eliminar el producto <strong>"${nombre}"</strong>?</p>
       <p class="text-muted mt-1" style="font-size:13px">El producto se marcará como inactivo y no aparecerá en las listas.</p>`,
      async () => {
        try {
          await API.deleteProducto(id);
          App.closeModal();
          App.showToast(`Producto eliminado correctamente`, 'success');
          this.render();
        } catch (error) {
          App.showToast(error.message, 'error');
        }
      },
      { saveText: 'Eliminar', saveClass: 'btn btn-danger' }
    );
  }
};
