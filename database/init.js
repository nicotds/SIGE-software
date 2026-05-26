// ============================================================
// INICIALIZACIÓN DE BASE DE DATOS — Módulo B: Control de Inventarios
// Usa sql.js (SQLite compilado a WebAssembly — sin dependencias nativas)
// Wrapper de compatibilidad para mantener API tipo better-sqlite3
// ============================================================

import initSqlJs from 'sql.js';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { readFileSync, writeFileSync, existsSync } from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

/**
 * Wrapper que emula la API de better-sqlite3 sobre sql.js.
 * Permite que los modelos y rutas usen db.prepare().all/get/run sin cambios.
 */
class DatabaseWrapper {
  constructor(sqlJsDb, dbPath) {
    this._db = sqlJsDb;
    this._dbPath = dbPath;
    this._inTransaction = false;
  }

  /** Guarda la BD a disco */
  _save() {
    const data = this._db.export();
    writeFileSync(this._dbPath, Buffer.from(data));
  }

  /** Emula db.prepare(sql) de better-sqlite3 */
  prepare(sql) {
    const self = this;
    return {
      /** Ejecuta y devuelve todas las filas como array de objetos */
      all(...params) {
        const stmt = self._db.prepare(sql);
        if (params.length > 0) stmt.bind(params);
        const results = [];
        while (stmt.step()) {
          results.push(stmt.getAsObject());
        }
        stmt.free();
        return results;
      },

      /** Ejecuta y devuelve la primera fila como objeto, o undefined */
      get(...params) {
        const stmt = self._db.prepare(sql);
        if (params.length > 0) stmt.bind(params);
        let result = undefined;
        if (stmt.step()) {
          result = stmt.getAsObject();
        }
        stmt.free();
        return result;
      },

      /** Ejecuta un INSERT/UPDATE/DELETE y devuelve { lastInsertRowid, changes } */
      run(...params) {
        self._db.run(sql, params);
        const lastId = self._db.exec("SELECT last_insert_rowid()")[0]?.values[0][0] || 0;
        const changes = self._db.getRowsModified();
        // Solo guardar a disco si NO estamos dentro de una transacción
        if (!self._inTransaction) {
          self._save();
        }
        return { lastInsertRowid: lastId, changes };
      }
    };
  }

  /** Ejecuta SQL raw (para DDL, múltiples statements) */
  exec(sql) {
    this._db.exec(sql);
    if (!this._inTransaction) {
      this._save();
    }
  }

  /** Emula db.pragma() — no-op para sql.js */
  pragma(str) {
    try { this._db.run(`PRAGMA ${str}`); } catch (e) { /* ignorar */ }
  }

  /** Emula db.transaction(fn) — wraps en BEGIN/COMMIT */
  transaction(fn) {
    const self = this;
    return function (...args) {
      self._inTransaction = true;
      self._db.run("BEGIN");
      try {
        const result = fn(...args);
        self._db.run("COMMIT");
        self._inTransaction = false;
        self._save();
        return result;
      } catch (e) {
        try { self._db.run("ROLLBACK"); } catch (re) { /* ya rolledback */ }
        self._inTransaction = false;
        throw e;
      }
    };
  }
}

let db;

/**
 * Inicializa la base de datos SQLite (async por sql.js WASM).
 * Crea tablas y carga datos de prueba si la BD está vacía.
 * @returns {Promise<DatabaseWrapper>}
 */
export async function initDatabase() {
  const dbPath = join(__dirname, '..', 'inventarios.db');
  const SQL = await initSqlJs();

  // Cargar BD existente o crear nueva
  let sqlJsDb;
  if (existsSync(dbPath)) {
    const buffer = readFileSync(dbPath);
    sqlJsDb = new SQL.Database(buffer);
  } else {
    sqlJsDb = new SQL.Database();
  }

  db = new DatabaseWrapper(sqlJsDb, dbPath);

  // Habilitar foreign keys
  db.pragma('foreign_keys = ON');

  // Crear esquema
  createSchema();

  // Cargar datos de prueba si la BD está vacía
  try {
    const count = db.prepare('SELECT COUNT(*) as total FROM productos').get();
    if (count.total === 0) {
      seedData();
      console.log('📋 Datos de prueba cargados (10 categorías, 5 bodegas, 20 productos, 20 movimientos)');
    }
  } catch (e) {
    // Tabla no existe aún, seedear
    seedData();
    console.log('📋 Datos de prueba cargados (10 categorías, 5 bodegas, 20 productos, 20 movimientos)');
  }

  return db;
}

export function getDb() {
  return db;
}

function createSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS categorias_producto (
      categoria_id       INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre             TEXT    NOT NULL,
      descripcion        TEXT,
      categoria_padre_id INTEGER REFERENCES categorias_producto(categoria_id),
      nivel              INTEGER NOT NULL DEFAULT 1,
      estado             INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS bodegas (
      id_bodega   INTEGER PRIMARY KEY AUTOINCREMENT,
      codigo      TEXT NOT NULL UNIQUE,
      nombre      TEXT NOT NULL,
      ubicacion   TEXT,
      responsable TEXT,
      estado      TEXT NOT NULL DEFAULT 'ACTIVA' CHECK(estado IN ('ACTIVA','INACTIVA'))
    );

    CREATE TABLE IF NOT EXISTS productos (
      id_producto        INTEGER PRIMARY KEY AUTOINCREMENT,
      codigo             TEXT    NOT NULL UNIQUE,
      descripcion        TEXT    NOT NULL,
      categoria_id       INTEGER NOT NULL REFERENCES categorias_producto(categoria_id),
      marca              TEXT,
      modelo             TEXT,
      talla              TEXT,
      color              TEXT,
      precio_costo       REAL    NOT NULL DEFAULT 0.00,
      precio_venta       REAL    NOT NULL DEFAULT 0.00,
      stock_actual       INTEGER NOT NULL DEFAULT 0,
      stock_minimo       INTEGER NOT NULL DEFAULT 5,
      stock_max          INTEGER NOT NULL DEFAULT 100,
      estado             TEXT    NOT NULL DEFAULT 'ACTIVO' CHECK(estado IN ('ACTIVO','INACTIVO')),
      unidad_medida      TEXT    DEFAULT 'PAR',
      fecha_creacion     TEXT    NOT NULL DEFAULT (datetime('now','localtime')),
      fecha_modificacion TEXT    DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS movimientos_inventario (
      id_movimiento   INTEGER PRIMARY KEY AUTOINCREMENT,
      id_producto     INTEGER NOT NULL REFERENCES productos(id_producto),
      id_bodega       INTEGER NOT NULL REFERENCES bodegas(id_bodega),
      tipo_movimiento TEXT    NOT NULL CHECK(tipo_movimiento IN ('ENTRADA','SALIDA','AJUSTE')),
      cantidad        INTEGER NOT NULL CHECK(cantidad > 0),
      fecha           TEXT    NOT NULL DEFAULT (datetime('now','localtime')),
      stock_anterior  INTEGER,
      stock_nuevo     INTEGER,
      referencia      TEXT,
      usuario_id      INTEGER,
      motivo          TEXT
    );

    CREATE TABLE IF NOT EXISTS kardex (
      kardex_id        INTEGER PRIMARY KEY AUTOINCREMENT,
      id_producto      INTEGER NOT NULL REFERENCES productos(id_producto),
      id_bodega        INTEGER NOT NULL REFERENCES bodegas(id_bodega),
      fecha            TEXT    NOT NULL DEFAULT (datetime('now','localtime')),
      tipo_movimiento  TEXT    NOT NULL CHECK(tipo_movimiento IN ('ENTRADA','SALIDA','AJUSTE')),
      cantidad_entrada INTEGER NOT NULL DEFAULT 0,
      cantidad_salida  INTEGER NOT NULL DEFAULT 0,
      stock_resultante INTEGER NOT NULL,
      costo_unitario   REAL    NOT NULL DEFAULT 0.00,
      costo_total      REAL    NOT NULL DEFAULT 0.00,
      referencia       TEXT
    );

    CREATE TABLE IF NOT EXISTS alertas_reposicion (
      id_alerta       INTEGER PRIMARY KEY AUTOINCREMENT,
      id_producto     INTEGER NOT NULL REFERENCES productos(id_producto),
      stock_detectado INTEGER NOT NULL,
      fecha_alerta    TEXT    NOT NULL DEFAULT (datetime('now','localtime')),
      estado          TEXT    NOT NULL DEFAULT 'PENDIENTE' CHECK(estado IN ('PENDIENTE','ATENDIDA','CANCELADA'))
    );

    CREATE TABLE IF NOT EXISTS solicitudes_compra (
      id_solicitud      INTEGER PRIMARY KEY AUTOINCREMENT,
      id_producto       INTEGER NOT NULL REFERENCES productos(id_producto),
      id_bodega         INTEGER NOT NULL REFERENCES bodegas(id_bodega),
      cantidad_sugerida INTEGER NOT NULL,
      fecha_solicitud   TEXT    NOT NULL DEFAULT (datetime('now','localtime')),
      estado            TEXT    NOT NULL DEFAULT 'PENDIENTE' CHECK(estado IN ('PENDIENTE','APROBADA','RECHAZADA'))
    );
  `);

  // Crear índices (ignorar errores si ya existen)
  try {
    db.exec(`
      CREATE INDEX IF NOT EXISTS idx_mov_producto ON movimientos_inventario(id_producto);
      CREATE INDEX IF NOT EXISTS idx_mov_bodega   ON movimientos_inventario(id_bodega);
      CREATE INDEX IF NOT EXISTS idx_mov_fecha    ON movimientos_inventario(fecha);
      CREATE INDEX IF NOT EXISTS idx_kardex_producto ON kardex(id_producto);
      CREATE INDEX IF NOT EXISTS idx_producto_categoria ON productos(categoria_id);
      CREATE INDEX IF NOT EXISTS idx_alerta_producto ON alertas_reposicion(id_producto);
    `);
  } catch (e) { /* índices ya existen */ }
}

function seedData() {
  const insertMany = db.transaction(() => {
    // ── Categorías (10 filas — jerarquía recursiva) ──
    const insertCat = db.prepare(`INSERT INTO categorias_producto (categoria_id, nombre, descripcion, categoria_padre_id, nivel) VALUES (?, ?, ?, ?, ?)`);
    insertCat.run(1, 'Calzado', 'Categoría raíz del módulo', null, 1);
    insertCat.run(2, 'Zapatos Formales', 'Calzado de vestir para dama y caballero', 1, 2);
    insertCat.run(3, 'Zapatos Casuales', 'Calzado de uso diario', 1, 2);
    insertCat.run(4, 'Deportivos', 'Calzado para actividad física', 1, 2);
    insertCat.run(5, 'Botas', 'Botas cortas y largas', 1, 2);
    insertCat.run(6, 'Sandalias', 'Calzado abierto para temporada cálida', 1, 2);
    insertCat.run(7, 'Mocasines', 'Subcategoría de formales', 2, 3);
    insertCat.run(8, 'Oxford', 'Subcategoría de formales con cordones', 2, 3);
    insertCat.run(9, 'Running', 'Subcategoría de deportivos', 4, 3);
    insertCat.run(10, 'Botines', 'Botas cortas de moda', 5, 3);

    // ── Bodegas (5 filas) ──
    const insertBod = db.prepare(`INSERT INTO bodegas (id_bodega, codigo, nombre, ubicacion, responsable, estado) VALUES (?, ?, ?, ?, ?, ?)`);
    insertBod.run(1, 'BOD-01', 'Bodega Principal', 'Calle Larga 3-45, Cuenca', 'Carlos Vasquez', 'ACTIVA');
    insertBod.run(2, 'BOD-02', 'Bodega Secundaria', 'Av. Remigio Crespo 7-23', 'Maria Flores', 'ACTIVA');
    insertBod.run(3, 'BOD-03', 'Showroom Ventas', 'Centro Comercial Millenium', 'Ana Torres', 'ACTIVA');
    insertBod.run(4, 'BOD-04', 'Bodega Outlet', 'Av. de las Americas', 'Pedro Leon', 'ACTIVA');
    insertBod.run(5, 'BOD-05', 'Bodega Transito', 'Zona Industrial Norte', 'Luis Mora', 'ACTIVA');

    // ── Productos (20 filas) ──
    const insertProd = db.prepare(`INSERT INTO productos (id_producto, codigo, descripcion, categoria_id, marca, modelo, talla, color, precio_costo, precio_venta, stock_actual, stock_minimo, stock_max, estado) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    insertProd.run(1,'ZAP-F-001','Zapato Oxford Caballero Negro 40',8,'Bata','Oxford Classic','40','Negro',35.00,75.00,30,5,80,'ACTIVO');
    insertProd.run(2,'ZAP-F-002','Zapato Oxford Caballero Negro 41',8,'Bata','Oxford Classic','41','Negro',35.00,75.00,25,5,80,'ACTIVO');
    insertProd.run(3,'ZAP-F-003','Zapato Oxford Caballero Cafe 42',8,'Bata','Oxford Classic','42','Cafe',35.00,75.00,20,5,80,'ACTIVO');
    insertProd.run(4,'ZAP-F-004','Mocasin Dama Beige 36',7,'Andrea','Moc Confort','36','Beige',28.00,65.00,18,5,70,'ACTIVO');
    insertProd.run(5,'ZAP-F-005','Mocasin Dama Beige 37',7,'Andrea','Moc Confort','37','Beige',28.00,65.00,22,5,70,'ACTIVO');
    insertProd.run(6,'ZAP-C-001','Zapato Casual Caballero Gris 42',3,'Vans','Era','42','Gris',40.00,90.00,15,5,60,'ACTIVO');
    insertProd.run(7,'ZAP-C-002','Zapato Casual Dama Blanco 37',3,'Vans','Era','37','Blanco',40.00,90.00,12,5,60,'ACTIVO');
    insertProd.run(8,'ZAP-D-001','Zapatilla Running Hombre 43',9,'Nike','Air Max','43','Rojo',60.00,130.00,20,5,100,'ACTIVO');
    insertProd.run(9,'ZAP-D-002','Zapatilla Running Dama 38',9,'Nike','Air Max','38','Rosa',60.00,130.00,18,5,100,'ACTIVO');
    insertProd.run(10,'ZAP-D-003','Zapatilla Crossfit 41',4,'Adidas','Ultraboost','41','Azul',55.00,120.00,25,5,100,'ACTIVO');
    insertProd.run(11,'ZAP-B-001','Bota Cuero Caballero 42',5,'Timberland','Field Boot','42','Cafe',70.00,160.00,10,3,40,'ACTIVO');
    insertProd.run(12,'ZAP-B-002','Botin Dama Tacon 37',10,'Nine West','Botte','37','Negro',50.00,115.00,14,3,50,'ACTIVO');
    insertProd.run(13,'ZAP-B-003','Botin Dama Tacon 38',10,'Nine West','Botte','38','Negro',50.00,115.00,11,3,50,'ACTIVO');
    insertProd.run(14,'ZAP-S-001','Sandalia Playa Dama 36',6,'Havaianas','Slim','36','Turquesa',12.00,30.00,35,8,120,'ACTIVO');
    insertProd.run(15,'ZAP-S-002','Sandalia Playa Dama 37',6,'Havaianas','Slim','37','Turquesa',12.00,30.00,30,8,120,'ACTIVO');
    insertProd.run(16,'ZAP-S-003','Sandalia Hombre Negra 42',6,'Havaianas','Top','42','Negro',15.00,35.00,28,8,120,'ACTIVO');
    insertProd.run(17,'ZAP-D-004','Zapatilla Basketball 44',4,'Puma','Hoops','44','Blanco',65.00,140.00,16,5,90,'ACTIVO');
    insertProd.run(18,'ZAP-C-003','Zapato Casual Urbano 40',3,'Converse','Chuck Taylor','40','Blanco',38.00,85.00,22,5,70,'ACTIVO');
    insertProd.run(19,'ZAP-F-006','Zapato Ejecutivo Negro 43',8,'Bata','Executive','43','Negro',42.00,95.00,8,5,60,'ACTIVO');
    insertProd.run(20,'ZAP-C-004','Zapato Skate Negro 41',3,'DC Shoes','Pure','41','Negro',42.00,98.00,9,5,60,'ACTIVO');

    // ── Movimientos de inventario (20 filas) ──
    const insertMov = db.prepare(`INSERT INTO movimientos_inventario (id_producto, id_bodega, tipo_movimiento, cantidad, fecha, stock_anterior, stock_nuevo, referencia, motivo) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    insertMov.run(1,1,'ENTRADA',30,'2026-01-05 08:00:00',0,30,'REC-001','Recepcion inicial compra');
    insertMov.run(2,1,'ENTRADA',25,'2026-01-05 08:00:00',0,25,'REC-001','Recepcion inicial compra');
    insertMov.run(3,1,'ENTRADA',20,'2026-01-05 08:00:00',0,20,'REC-001','Recepcion inicial compra');
    insertMov.run(8,1,'ENTRADA',20,'2026-01-06 09:00:00',0,20,'REC-002','Recepcion Nike Air Max');
    insertMov.run(9,1,'ENTRADA',18,'2026-01-06 09:00:00',0,18,'REC-002','Recepcion Nike Air Max');
    insertMov.run(10,1,'ENTRADA',25,'2026-01-07 10:00:00',0,25,'REC-003','Recepcion Adidas');
    insertMov.run(1,1,'SALIDA',5,'2026-01-10 14:30:00',30,25,'FAC-001','Venta a cliente');
    insertMov.run(8,1,'SALIDA',3,'2026-01-11 11:00:00',20,17,'FAC-002','Venta a cliente');
    insertMov.run(4,3,'ENTRADA',18,'2026-01-12 08:00:00',0,18,'REC-004','Traslado a showroom');
    insertMov.run(5,3,'ENTRADA',22,'2026-01-12 08:00:00',0,22,'REC-004','Traslado a showroom');
    insertMov.run(2,1,'SALIDA',4,'2026-02-01 10:00:00',25,21,'FAC-003','Venta a cliente');
    insertMov.run(11,2,'ENTRADA',10,'2026-02-03 09:00:00',0,10,'REC-005','Recepcion Timberland');
    insertMov.run(12,3,'ENTRADA',14,'2026-02-05 08:30:00',0,14,'REC-006','Recepcion Nine West');
    insertMov.run(14,1,'ENTRADA',35,'2026-02-10 08:00:00',0,35,'REC-007','Recepcion Havaianas');
    insertMov.run(15,1,'ENTRADA',30,'2026-02-10 08:00:00',0,30,'REC-007','Recepcion Havaianas');
    insertMov.run(9,1,'SALIDA',5,'2026-02-15 16:00:00',18,13,'FAC-004','Venta a cliente');
    insertMov.run(18,2,'ENTRADA',22,'2026-02-18 09:00:00',0,22,'REC-008','Recepcion Converse');
    insertMov.run(6,1,'AJUSTE',2,'2026-02-20 12:00:00',15,17,'AJU-001','Ajuste por conteo fisico');
    insertMov.run(19,3,'ENTRADA',8,'2026-02-22 08:00:00',0,8,'REC-009','Recepcion Bata');
    insertMov.run(20,3,'ENTRADA',9,'2026-02-22 08:00:00',0,9,'REC-009','Recepcion DC Shoes');

    // ── Kardex (20 filas) ──
    const insertKardex = db.prepare(`INSERT INTO kardex (id_producto, id_bodega, fecha, tipo_movimiento, cantidad_entrada, cantidad_salida, stock_resultante, costo_unitario, costo_total, referencia) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    insertKardex.run(1,1,'2026-01-05 08:00:00','ENTRADA',30,0,30,35.00,1050.00,'REC-001');
    insertKardex.run(2,1,'2026-01-05 08:00:00','ENTRADA',25,0,25,35.00,875.00,'REC-001');
    insertKardex.run(3,1,'2026-01-05 08:00:00','ENTRADA',20,0,20,35.00,700.00,'REC-001');
    insertKardex.run(8,1,'2026-01-06 09:00:00','ENTRADA',20,0,20,60.00,1200.00,'REC-002');
    insertKardex.run(9,1,'2026-01-06 09:00:00','ENTRADA',18,0,18,60.00,1080.00,'REC-002');
    insertKardex.run(10,1,'2026-01-07 10:00:00','ENTRADA',25,0,25,55.00,1375.00,'REC-003');
    insertKardex.run(1,1,'2026-01-10 14:30:00','SALIDA',0,5,25,35.00,175.00,'FAC-001');
    insertKardex.run(8,1,'2026-01-11 11:00:00','SALIDA',0,3,17,60.00,180.00,'FAC-002');
    insertKardex.run(4,3,'2026-01-12 08:00:00','ENTRADA',18,0,18,28.00,504.00,'REC-004');
    insertKardex.run(5,3,'2026-01-12 08:00:00','ENTRADA',22,0,22,28.00,616.00,'REC-004');
    insertKardex.run(2,1,'2026-02-01 10:00:00','SALIDA',0,4,21,35.00,140.00,'FAC-003');
    insertKardex.run(11,2,'2026-02-03 09:00:00','ENTRADA',10,0,10,70.00,700.00,'REC-005');
    insertKardex.run(12,3,'2026-02-05 08:30:00','ENTRADA',14,0,14,50.00,700.00,'REC-006');
    insertKardex.run(14,1,'2026-02-10 08:00:00','ENTRADA',35,0,35,12.00,420.00,'REC-007');
    insertKardex.run(15,1,'2026-02-10 08:00:00','ENTRADA',30,0,30,12.00,360.00,'REC-007');
    insertKardex.run(9,1,'2026-02-15 16:00:00','SALIDA',0,5,13,60.00,300.00,'FAC-004');
    insertKardex.run(18,2,'2026-02-18 09:00:00','ENTRADA',22,0,22,38.00,836.00,'REC-008');
    insertKardex.run(6,1,'2026-02-20 12:00:00','AJUSTE',2,0,17,40.00,80.00,'AJU-001');
    insertKardex.run(19,3,'2026-02-22 08:00:00','ENTRADA',8,0,8,42.00,336.00,'REC-009');
    insertKardex.run(20,3,'2026-02-22 08:00:00','ENTRADA',9,0,9,42.00,378.00,'REC-009');

    // ── Alertas de reposición (5 filas) ──
    const insertAlerta = db.prepare(`INSERT INTO alertas_reposicion (id_alerta, id_producto, stock_detectado, fecha_alerta, estado) VALUES (?, ?, ?, ?, ?)`);
    insertAlerta.run(1, 11, 3, '2026-02-01 10:00:00', 'PENDIENTE');
    insertAlerta.run(2, 12, 2, '2026-02-03 09:30:00', 'ATENDIDA');
    insertAlerta.run(3, 13, 1, '2026-02-05 14:20:00', 'PENDIENTE');
    insertAlerta.run(4, 18, 4, '2026-02-08 11:00:00', 'CANCELADA');
    insertAlerta.run(5, 20, 5, '2026-02-10 16:00:00', 'PENDIENTE');

    // ── Solicitudes de compra (5 filas) ──
    const insertSol = db.prepare(`INSERT INTO solicitudes_compra (id_solicitud, id_producto, id_bodega, cantidad_sugerida, fecha_solicitud, estado) VALUES (?, ?, ?, ?, ?, ?)`);
    insertSol.run(1, 11, 1, 30, '2026-02-01 10:30:00', 'PENDIENTE');
    insertSol.run(2, 12, 1, 25, '2026-02-03 10:00:00', 'APROBADA');
    insertSol.run(3, 13, 2, 40, '2026-02-05 15:00:00', 'PENDIENTE');
    insertSol.run(4, 18, 3, 20, '2026-02-08 11:30:00', 'RECHAZADA');
    insertSol.run(5, 20, 1, 15, '2026-02-10 16:30:00', 'PENDIENTE');
  });

  insertMany();
}
