"""
migrar_datos.py — Script de migración / seed para menoss.db
===========================================================
Autor : Administrador de Base de Datos — Menoss
Acción: Borra los registros actuales de 'productos' y repuebla
        la tabla con el catálogo completo extraído del frontend (java.js).

Uso:
    python migrar_datos.py

Requisitos:
    - Python 3.x  (sqlite3 viene incluido en la librería estándar)
    - Ejecutar desde la raíz del proyecto (donde está menoss.db)
"""

import sqlite3
import os

# ---------------------------------------------------------------------------
# Configuración
# ---------------------------------------------------------------------------
DB_PATH     = os.path.join(os.path.dirname(__file__), "menoss.db")
STOCK_INIT  = 100   # Stock inicial para todos los productos

# ---------------------------------------------------------------------------
# Catálogo completo — extraído del array original de js/java.js
# Campos: (nombre, precio, stock, categoria, imagen)
# ---------------------------------------------------------------------------
PRODUCTOS = [
    # ── Abarrotes ────────────────────────────────────────────────────────────
    ("arroz costeño",               3.50,  STOCK_INIT, "abarrotes", "arroz.png"),
    ("azúcar morena",               4.00,  STOCK_INIT, "abarrotes", "azucar.jpeg"),
    ("aceite primor",               8.00,  STOCK_INIT, "abarrotes", "aceite.png"),
    ("fideo codito",                1.00,  STOCK_INIT, "abarrotes", "codito.jpg"),
    ("lentejas pequeñas",          12.00,  STOCK_INIT, "abarrotes", "lenteja.png"),
    ("sal de mesa",                 2.20,  STOCK_INIT, "abarrotes", "sal.jpg"),
    ("avena",                       1.50,  STOCK_INIT, "abarrotes", "avena.png"),
    ("filete de atún",              5.50,  STOCK_INIT, "abarrotes", "lata.jpg"),
    ("harina de trigo",             4.50,  STOCK_INIT, "abarrotes", "harina.png"),
    ("pack de salsas",             15.00,  STOCK_INIT, "abarrotes", "salsa.png"),

    # ── Limpieza ─────────────────────────────────────────────────────────────
    ("detergente liquido",         11.50,  STOCK_INIT, "limpieza",  "ace.png"),
    ("lejía",                       3.50,  STOCK_INIT, "limpieza",  "cloro.png"),
    ("Lavavajillas (pasta)",        8.00,  STOCK_INIT, "limpieza",  "ayudin.png"),
    ("Limpiador líquido para pisos",12.00, STOCK_INIT, "limpieza",  "piso.png"),
    ("Bolsas para basura",          1.00,  STOCK_INIT, "limpieza",  "bolsa.jpg"),
    ("Papel higiénico",             9.00,  STOCK_INIT, "limpieza",  "ph.png"),
    ("Esponjas para cocina",        1.20,  STOCK_INIT, "limpieza",  "es.jpg"),
    ("Desinfectante en aerosol",    6.50,  STOCK_INIT, "limpieza",  "clo.jpg"),
    ("Suavizante para ropa",        7.50,  STOCK_INIT, "limpieza",  "dow.png"),
    ("Jabón de lavar (en barra)",   3.00,  STOCK_INIT, "limpieza",  "bol.png"),

    # ── Bebidas y Snacks ─────────────────────────────────────────────────────
    ("coca cola",                   2.00,  STOCK_INIT, "bebidas",   "coca.jpg"),
    ("oréo",                        1.00,  STOCK_INIT, "bebidas",   "galle.jpg"),
    ("papas lays",                  4.20,  STOCK_INIT, "bebidas",   "papa.png"),
    ("pulp",                        3.50,  STOCK_INIT, "bebidas",   "pul.jpg"),
    ("agua mineral",                1.00,  STOCK_INIT, "bebidas",   "agua.png"),
    ("chocolate",                   4.50,  STOCK_INIT, "bebidas",   "choco.png"),
    ("camote frito",                3.50,  STOCK_INIT, "bebidas",   "camo.jpg"),
    ("gomitas",                     2.00,  STOCK_INIT, "bebidas",   "go.jpg"),
    ("sporade",                     2.50,  STOCK_INIT, "bebidas",   "spo.png"),

    # ── Lácteos y Fiambres ───────────────────────────────────────────────────
    ("queso",                       4.00,  STOCK_INIT, "lacteos",   "que.jpg"),
    ("jamón serrano",              16.00,  STOCK_INIT, "lacteos",   "jam.jpg"),
    ("leche gloria",                4.20,  STOCK_INIT, "lacteos",   "le.jpg"),
    ("yogur",                       3.50,  STOCK_INIT, "lacteos",   "yog.png"),
    ("mantequilla",                 1.50,  STOCK_INIT, "lacteos",   "sell.png"),
    ("hot dog",                     1.80,  STOCK_INIT, "lacteos",   "hot.jpg"),
    ("Manjar blanco",               4.50,  STOCK_INIT, "lacteos",   "man.png"),
]

# ---------------------------------------------------------------------------
# Migración
# ---------------------------------------------------------------------------

def migrar():
    if not os.path.exists(DB_PATH):
        print(f"[ERROR] No se encontró la base de datos en: {DB_PATH}")
        print("        Asegúrate de ejecutar este script desde la raíz del proyecto.")
        return

    con = sqlite3.connect(DB_PATH)
    cur = con.cursor()

    try:
        # 1. Borrar registros actuales de productos (respeta la estructura de la tabla)
        cur.execute("DELETE FROM productos")
        print(f"[OK] Registros anteriores eliminados.")

        # 2. Reiniciar el autoincremento para que los IDs empiecen desde 1
        cur.execute("DELETE FROM sqlite_sequence WHERE name = 'productos'")
        print("[OK] Secuencia de IDs reiniciada.")

        # 3. Insertar el catálogo completo
        cur.executemany(
            """
            INSERT INTO productos (nombre, precio, stock, categoria, imagen)
            VALUES (?, ?, ?, ?, ?)
            """,
            PRODUCTOS
        )
        print(f"[OK] {len(PRODUCTOS)} productos insertados con stock inicial de {STOCK_INIT}.")

        con.commit()
        print("\n✅  Migración completada exitosamente.")
        print(f"    Base de datos: {DB_PATH}")

        # 4. Resumen por categoría
        print("\n📦  Resumen por categoría:")
        categorias = cur.execute(
            "SELECT categoria, COUNT(*) as total FROM productos GROUP BY categoria ORDER BY categoria"
        ).fetchall()
        for cat, total in categorias:
            print(f"    • {cat:<12} → {total} productos")

    except sqlite3.Error as e:
        con.rollback()
        print(f"[ERROR] Falló la migración: {e}")
        raise

    finally:
        con.close()


if __name__ == "__main__":
    migrar()
