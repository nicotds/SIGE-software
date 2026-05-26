# SIGE — Módulo B: Control de Inventarios

## MVP — Prototipo Funcional

**Materia:** ICC405 — Ingeniería de Software II  
**Universidad del Azuay** — Febrero–Junio 2026  
**Caso de aplicación:** Zapatería PYME Ecuatoriana

### Integrantes
- Nicolás Toledo
- Juan Zumba
- Juan Salamea

---

## Descripción del Módulo

El Módulo B actúa como el **núcleo central del SIGE**: administra el catálogo completo de productos (calzado) y controla el movimiento de stock entre bodegas. Es la entidad maestra que custodia el dato físico del inventario y garantiza su consistencia en todo momento.

## Funcionalidades Implementadas

| # | Funcionalidad | Vinculación UML |
|---|---|---|
| 1 | **Gestión de productos** (Crear, listar, editar, eliminar) | Clase `Producto` → diagrama de clases |
| 2 | **Registro de entradas de inventario** (actualiza stock) | CU `Registrar entrada` → secuencia Esc. 3 |
| 3 | **Registro de salidas + alerta de stock mínimo** | Clase `MovimientoInventario` + Patrón Observer |

## Tecnologías Usadas

| Capa | Tecnología |
|---|---|
| Frontend | HTML + CSS + JavaScript (vanilla) |
| Backend | Node.js + Express |
| Persistencia | SQLite (better-sqlite3) |

## Instalación y Ejecución

### Requisitos
- **Node.js** v18 o superior

### Pasos

```bash
# 1. Clonar el repositorio
git clone <URL_DEL_REPOSITORIO>

# 2. Entrar al directorio
cd mvp-inventarios

# 3. Instalar dependencias
npm install

# 4. Ejecutar el servidor
npm start
```

### Resultado esperado
```
🏪 SIGE — Módulo B: Control de Inventarios
📦 Servidor ejecutándose en http://localhost:3000
🗄️  Base de datos SQLite inicializada
```

**Abrir en el navegador:** `http://localhost:3000`

> Los datos de prueba (10 categorías, 5 bodegas, 20 productos) se cargan automáticamente al iniciar por primera vez.

---

## Correspondencia Código ↔ Artefactos UML

### Diagrama de Clases → Código

| Clase UML | Archivo en el código | Atributos principales |
|---|---|---|
| `Producto` (Subject) | `models/Producto.js` | id_producto, codigo, descripcion, stock_actual, stock_minimo |
| `MovimientoInventario` (abstracta) | `models/MovimientoInventario.js` | id_movimiento, cantidad, fecha, tipo_movimiento |
| `EntradaInventario` | `models/EntradaInventario.js` | Hereda + id_proveedor |
| `SalidaInventario` | `models/SalidaInventario.js` | Hereda + id_factura_venta |
| `InventarioService` | `services/InventarioService.js` | Coordinador Observer |
| `INotificacionCompras` | `services/NotificacionComprasObserver.js` | ConcreteObserver |

### Diagramas de Secuencia → Métodos

| Escenario | Método en el código |
|---|---|
| Esc. 1: Consulta de disponibilidad | `InventarioService.consultarDisponibilidad()` |
| Esc. 2: Salida por venta | `InventarioService.procesarSalidaVenta()` |
| Esc. 3: Entrada de mercadería + alerta | `InventarioService.procesarEntradaCompra()` |

### Patrones de Diseño Implementados

| Patrón | Ubicación en el código |
|---|---|
| **Observer** | `Producto` (Subject) + `NotificacionComprasObserver` (ConcreteObserver) + `InventarioService` (Coordinator) |
| **Template Method** | `MovimientoInventario.registrar()` → `validar()` → `aplicarCambioStock()` → `actualizarKardex()` |

---

## Estructura del Proyecto

```
mvp-inventarios/
├── server.js                    # Servidor Express
├── database/
│   └── init.js                  # Schema SQLite + datos de prueba
├── models/                      # Clases del dominio (diagrama UML)
│   ├── Producto.js              # Subject (Observer)
│   ├── MovimientoInventario.js  # Template Method (abstracta)
│   ├── EntradaInventario.js     # aplicarIncrementoStock()
│   └── SalidaInventario.js      # aplicarDescuentoStock()
├── services/
│   ├── InventarioService.js     # Coordinador (3 escenarios)
│   └── NotificacionComprasObserver.js  # Observer del Módulo C
├── routes/
│   ├── productos.js             # API CRUD productos
│   ├── movimientos.js           # API entradas/salidas
│   └── alertas.js               # API alertas + dashboard
└── public/
    ├── index.html               # SPA
    ├── css/styles.css            # Estilos dark theme
    └── js/
        ├── api.js               # Cliente HTTP
        ├── app.js               # Router SPA
        ├── productos.js         # Vista CRUD
        ├── entradas.js          # Vista entradas
        └── salidas.js           # Vista salidas + alertas
```
