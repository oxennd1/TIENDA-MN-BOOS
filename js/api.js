/**
 * api.js — Capa de comunicación con el backend Flask
 * ====================================================
 * Fuente única de toda llamada HTTP. Ningún otro archivo
 * debe usar fetch() directamente.
 *
 * Funciones expuestas al scope global:
 *   obtenerCatalogoAPI(categoria?)   → GET    /api/productos
 *   crearProductoAPI(datos)          → POST   /api/productos
 *   actualizarProductoAPI(id, datos) → PUT    /api/productos/<id>
 *   eliminarProductoAPI(id)          → DELETE /api/productos/<id>
 *   enviarVentaAPI(datosVenta)       → POST   /api/ventas
 *   obtenerVentasAPI()               → GET    /api/ventas
 *
 * REGLA: cargar este script ANTES que java.js y dashboard.js.
 */

const BASE_URL = '';   // Mismo origen que Flask; cambiar si se despliega en otro host

// ---------------------------------------------------------------------------
// Helper interno — procesa respuestas y lanza errores con mensaje legible
// ---------------------------------------------------------------------------
async function _manejarRespuesta(response) {
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
        const err = new Error(body.error || `Error ${response.status}`);
        err.status = response.status;
        err.data   = body;
        throw err;
    }
    return body;
}

// ---------------------------------------------------------------------------
// GET /api/productos  — catálogo (con filtro opcional de categoría)
// ---------------------------------------------------------------------------
async function obtenerCatalogoAPI(categoria = 'todas') {
    const url = categoria !== 'todas'
        ? `${BASE_URL}/api/productos?categoria=${encodeURIComponent(categoria)}`
        : `${BASE_URL}/api/productos`;

    const response = await fetch(url, {
        method : 'GET',
        cache  : 'no-cache',
        headers: { 'Accept': 'application/json' },
    });
    return _manejarRespuesta(response);
}

// ---------------------------------------------------------------------------
// POST /api/productos  — crear producto
// ---------------------------------------------------------------------------
async function crearProductoAPI(datos) {
    const response = await fetch(`${BASE_URL}/api/productos`, {
        method : 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body   : JSON.stringify(datos),
    });
    return _manejarRespuesta(response);
}

// ---------------------------------------------------------------------------
// PUT /api/productos/<id>  — actualizar producto
// ---------------------------------------------------------------------------
async function actualizarProductoAPI(id, datos) {
    const response = await fetch(`${BASE_URL}/api/productos/${id}`, {
        method : 'PUT',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body   : JSON.stringify(datos),
    });
    return _manejarRespuesta(response);
}

// ---------------------------------------------------------------------------
// DELETE /api/productos/<id>  — eliminar producto
// ---------------------------------------------------------------------------
async function eliminarProductoAPI(id) {
    const response = await fetch(`${BASE_URL}/api/productos/${id}`, {
        method : 'DELETE',
        headers: { 'Accept': 'application/json' },
    });
    return _manejarRespuesta(response);
}

// ---------------------------------------------------------------------------
// POST /api/ventas  — registrar venta (descuenta stock en el backend)
// ---------------------------------------------------------------------------
async function enviarVentaAPI(datosVenta) {
    const response = await fetch(`${BASE_URL}/api/ventas`, {
        method : 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body   : JSON.stringify(datosVenta),
    });
    return _manejarRespuesta(response);
}

// ---------------------------------------------------------------------------
// GET /api/ventas  — historial de ventas
// ---------------------------------------------------------------------------
async function obtenerVentasAPI() {
    const response = await fetch(`${BASE_URL}/api/ventas`, {
        method : 'GET',
        cache  : 'no-cache',
        headers: { 'Accept': 'application/json' },
    });
    return _manejarRespuesta(response);
}
