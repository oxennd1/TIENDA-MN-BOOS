import sqlite3
from flask import Flask, render_template, send_from_directory, jsonify, request, g

# ---------------------------------------------------------------------------
# Configuración de Flask
# ---------------------------------------------------------------------------
app = Flask(
    __name__,
    static_folder=".",    # La raíz del proyecto actúa como base estática
    template_folder="."   # index.html y dashboard.html están en la raíz
)

DATABASE = "menoss.db"

# ---------------------------------------------------------------------------
# Helpers de base de datos
# ---------------------------------------------------------------------------

def get_db():
    """Retorna la conexión a SQLite reutilizando la del contexto de la petición."""
    if "db" not in g:
        g.db = sqlite3.connect(DATABASE)
        g.db.row_factory = sqlite3.Row   # permite acceder a columnas por nombre
    return g.db


@app.teardown_appcontext
def close_db(error):
    """Cierra la conexión al finalizar cada petición."""
    db = g.pop("db", None)
    if db is not None:
        db.close()


def init_db():
    """Crea las tablas y, si productos está vacía, inserta datos de prueba."""
    db = sqlite3.connect(DATABASE)
    db.row_factory = sqlite3.Row
    cursor = db.cursor()

    # ── Tabla productos ──────────────────────────────────────────────────────
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS productos (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            nombre      TEXT    NOT NULL,
            precio      REAL    NOT NULL CHECK(precio >= 0),
            stock       INTEGER NOT NULL DEFAULT 0 CHECK(stock >= 0),
            categoria   TEXT    NOT NULL DEFAULT 'general',
            imagen      TEXT
        )
    """)

    # ── Tabla ventas ─────────────────────────────────────────────────────────
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS ventas (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            producto_id     INTEGER NOT NULL,
            cantidad        INTEGER NOT NULL CHECK(cantidad > 0),
            total           REAL    NOT NULL CHECK(total >= 0),
            fecha           TEXT    NOT NULL DEFAULT (datetime('now', 'localtime')),
            FOREIGN KEY (producto_id) REFERENCES productos(id)
        )
    """)

    # ── Datos de prueba (solo si la tabla está vacía) ─────────────────────
    if cursor.execute("SELECT COUNT(*) FROM productos").fetchone()[0] == 0:
        productos_prueba = [
            ("Arroz 1kg",       22.50, 100, "abarrotes",  "arroz.png"),
            ("Aceite 1L",       38.00,  60, "abarrotes",  "aceite.png"),
            ("Azúcar 1kg",      18.00,  80, "abarrotes",  "azucar.jpeg"),
            ("Harina 1kg",      15.50,  50, "abarrotes",  "harina.png"),
            ("Sal 1kg",          8.00, 120, "abarrotes",  "sal.jpg"),
        ]
        cursor.executemany(
            "INSERT INTO productos (nombre, precio, stock, categoria, imagen) "
            "VALUES (?, ?, ?, ?, ?)",
            productos_prueba
        )

    db.commit()
    db.close()


# ---------------------------------------------------------------------------
# Rutas de archivos estáticos (configuración preexistente)
# ---------------------------------------------------------------------------

@app.route("/")
def index():
    return render_template("index.html")


@app.route("/css/<path:filename>")
def css(filename):
    return send_from_directory("css", filename)


@app.route("/js/<path:filename>")
def js(filename):
    return send_from_directory("js", filename)


@app.route("/img/<path:filename>")
def img(filename):
    return send_from_directory("img", filename)

@app.route("/dashboard.html")
def dashboard():
    return render_template("dashboard.html")


# ---------------------------------------------------------------------------
# API REST — Productos
# ---------------------------------------------------------------------------

@app.route("/api/productos", methods=["GET"])
def get_productos():
    """
    GET /api/productos
    Devuelve la lista completa del inventario.
    Acepta query param ?categoria=<valor> para filtrar.
    """
    db = get_db()
    categoria = request.args.get("categoria")

    if categoria:
        rows = db.execute(
            "SELECT * FROM productos WHERE categoria = ? ORDER BY nombre",
            (categoria,)
        ).fetchall()
    else:
        rows = db.execute(
            "SELECT * FROM productos ORDER BY nombre"
        ).fetchall()

    return jsonify([dict(row) for row in rows]), 200


@app.route("/api/productos", methods=["POST"])
def add_producto():
    """
    POST /api/productos
    Body JSON: { "nombre", "precio", "stock", "categoria"?, "imagen"? }
    Retorna el producto creado con su id asignado.
    """
    data = request.get_json(silent=True)
    if not data:
        return jsonify({"error": "El cuerpo de la petición debe ser JSON válido."}), 400

    nombre    = data.get("nombre", "").strip()
    precio    = data.get("precio")
    stock     = data.get("stock", 0)
    categoria = data.get("categoria", "general").strip()
    imagen    = data.get("imagen", "").strip() or None

    # Validaciones básicas
    if not nombre:
        return jsonify({"error": "El campo 'nombre' es obligatorio."}), 422
    if precio is None or not isinstance(precio, (int, float)) or precio < 0:
        return jsonify({"error": "El campo 'precio' debe ser un número >= 0."}), 422
    if not isinstance(stock, int) or stock < 0:
        return jsonify({"error": "El campo 'stock' debe ser un entero >= 0."}), 422

    db = get_db()
    cursor = db.execute(
        "INSERT INTO productos (nombre, precio, stock, categoria, imagen) "
        "VALUES (?, ?, ?, ?, ?)",
        (nombre, precio, stock, categoria, imagen)
    )
    db.commit()

    nuevo = dict(db.execute(
        "SELECT * FROM productos WHERE id = ?", (cursor.lastrowid,)
    ).fetchone())

    return jsonify(nuevo), 201


# ---------------------------------------------------------------------------
# API REST — Productos (operaciones individuales)
# ---------------------------------------------------------------------------

@app.route("/api/productos/<int:producto_id>", methods=["PUT"])
def update_producto(producto_id):
    """
    PUT /api/productos/<id>
    Body JSON: { "nombre"?, "precio"?, "stock"?, "categoria"?, "imagen"? }
    Actualiza los campos enviados. Retorna el producto actualizado.
    """
    data = request.get_json(silent=True)
    if not data:
        return jsonify({"error": "El cuerpo de la petición debe ser JSON válido."}), 400

    db = get_db()
    producto = db.execute(
        "SELECT * FROM productos WHERE id = ?", (producto_id,)
    ).fetchone()

    if not producto:
        return jsonify({"error": f"No existe un producto con id={producto_id}."}), 404

    # Solo actualizamos los campos que vienen en el body
    nombre    = data.get("nombre",    producto["nombre"]).strip()
    precio    = data.get("precio",    producto["precio"])
    stock     = data.get("stock",     producto["stock"])
    categoria = data.get("categoria", producto["categoria"]).strip()
    imagen    = data.get("imagen",    producto["imagen"])

    if not nombre:
        return jsonify({"error": "El campo 'nombre' no puede estar vacío."}), 422
    if not isinstance(precio, (int, float)) or precio < 0:
        return jsonify({"error": "El campo 'precio' debe ser un número >= 0."}), 422
    if not isinstance(stock, int) or stock < 0:
        return jsonify({"error": "El campo 'stock' debe ser un entero >= 0."}), 422

    db.execute(
        "UPDATE productos SET nombre=?, precio=?, stock=?, categoria=?, imagen=? WHERE id=?",
        (nombre, precio, stock, categoria, imagen, producto_id)
    )
    db.commit()

    actualizado = dict(db.execute(
        "SELECT * FROM productos WHERE id = ?", (producto_id,)
    ).fetchone())

    return jsonify(actualizado), 200


@app.route("/api/productos/<int:producto_id>", methods=["DELETE"])
def delete_producto(producto_id):
    """
    DELETE /api/productos/<id>
    Elimina el producto. Retorna confirmación.
    """
    db = get_db()
    producto = db.execute(
        "SELECT * FROM productos WHERE id = ?", (producto_id,)
    ).fetchone()

    if not producto:
        return jsonify({"error": f"No existe un producto con id={producto_id}."}), 404

    db.execute("DELETE FROM productos WHERE id = ?", (producto_id,))
    db.commit()

    return jsonify({"mensaje": f"Producto id={producto_id} eliminado correctamente."}), 200


# ---------------------------------------------------------------------------
# API REST — Ventas
# ---------------------------------------------------------------------------

@app.route("/api/ventas", methods=["GET"])
def get_ventas():
    """
    GET /api/ventas
    Devuelve el historial completo de ventas ordenado por fecha descendente.
    """
    db = get_db()
    rows = db.execute("""
        SELECT v.*, p.nombre AS producto_nombre
        FROM ventas v
        JOIN productos p ON v.producto_id = p.id
        ORDER BY v.fecha DESC
    """).fetchall()
    return jsonify([dict(row) for row in rows]), 200


@app.route("/api/ventas", methods=["POST"])
def registrar_venta():
    """
    POST /api/ventas
    Body JSON: { "producto_id", "cantidad" }
    Descuenta stock y registra la venta. Retorna el detalle de la venta.
    """
    data = request.get_json(silent=True)
    if not data:
        return jsonify({"error": "El cuerpo de la petición debe ser JSON válido."}), 400

    producto_id = data.get("producto_id")
    cantidad    = data.get("cantidad")

    # Validaciones
    if not isinstance(producto_id, int) or producto_id <= 0:
        return jsonify({"error": "El campo 'producto_id' debe ser un entero positivo."}), 422
    if not isinstance(cantidad, int) or cantidad <= 0:
        return jsonify({"error": "El campo 'cantidad' debe ser un entero > 0."}), 422

    db = get_db()

    producto = db.execute(
        "SELECT * FROM productos WHERE id = ?", (producto_id,)
    ).fetchone()

    if not producto:
        return jsonify({"error": f"No existe un producto con id={producto_id}."}), 404
    if producto["stock"] < cantidad:
        return jsonify({
            "error": "Stock insuficiente.",
            "stock_disponible": producto["stock"]
        }), 409

    total = round(producto["precio"] * cantidad, 2)

    # Registrar venta y descontar stock en una sola transacción
    cursor = db.execute(
        "INSERT INTO ventas (producto_id, cantidad, total) VALUES (?, ?, ?)",
        (producto_id, cantidad, total)
    )
    db.execute(
        "UPDATE productos SET stock = stock - ? WHERE id = ?",
        (cantidad, producto_id)
    )
    db.commit()

    venta = dict(db.execute(
        "SELECT * FROM ventas WHERE id = ?", (cursor.lastrowid,)
    ).fetchone())
    venta["producto_nombre"] = producto["nombre"]

    return jsonify(venta), 201


# ---------------------------------------------------------------------------
# Arranque
# ---------------------------------------------------------------------------

if __name__ == "__main__":
    init_db()          # Inicializa tablas y datos de prueba al arrancar
    app.run(debug=True)
