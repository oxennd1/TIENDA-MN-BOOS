// =============================================================================
// dashboard.js — Panel de administración Menoss
// Fuente de datos: 100 % API Flask. Sin localStorage para productos ni ventas.
// =============================================================================

Chart.defaults.font.family = "'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
Chart.defaults.color = '#666';


// =============================================================================
// 1. GRÁFICO DE LÍNEAS — Visitas vs Clics (datos estáticos de muestra)
// =============================================================================
const ctxLineas = document.getElementById('graficaLineas').getContext('2d');
new Chart(ctxLineas, {
    type: 'line',
    data: {
        labels: ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun'],
        datasets: [
            {
                label: 'Visitas a la tienda',
                data: [300, 450, 400, 550, 500, 700],
                borderColor: '#4bc0c0',
                backgroundColor: 'rgba(75, 192, 192, 0.1)',
                fill: true,
                tension: 0.4,
            },
            {
                label: 'Clics en "Comprar"',
                data: [150, 200, 180, 300, 250, 350],
                borderColor: '#e74c3c',
                borderDash: [5, 5],
                tension: 0.4,
            },
        ],
    },
    options: { responsive: true },
});


// =============================================================================
// 2. GRÁFICO DE DONA — distribución de categorías (datos estáticos)
// =============================================================================
const ctxDona = document.getElementById('graficaDona').getContext('2d');
new Chart(ctxDona, {
    type: 'doughnut',
    data: {
        labels: ['Abarrotes', 'Limpieza', 'Bebidas/Snacks'],
        datasets: [{
            data: [60, 25, 15],
            backgroundColor: ['#4bc0c0', '#f1c40f', '#e74c3c'],
            borderWidth: 0,
        }],
    },
    options: {
        responsive: true,
        cutout: '70%',
        plugins: { legend: { position: 'bottom' } },
    },
});


// =============================================================================
// 3. AGREGAR PRODUCTO → POST /api/productos
// =============================================================================
document.getElementById('formNuevoProducto').addEventListener('submit', async function (event) {
    event.preventDefault();

    const nombre    = document.getElementById('nuevoNombre').value.trim();
    const precio    = parseFloat(document.getElementById('nuevoPrecio').value);
    const categoria = document.getElementById('nuevaCategoria').value;
    const imagenRaw = document.getElementById('nuevaImagen').value.trim();

    // Normalizamos imagen: guardamos solo el nombre de archivo (sin "img/")
    const imagen = imagenRaw.replace(/^img\//i, '');

    try {
        const nuevo = await crearProductoAPI({ nombre, precio, stock: 100, categoria, imagen });
        alert(`¡Éxito! "${nuevo.nombre}" agregado al catálogo con id #${nuevo.id}.`);
        this.reset();
        await cargarInventarioAdmin();
        await actualizarMetricasNumericas();
    } catch (error) {
        alert(`Error al agregar el producto: ${error.message}`);
        console.error(error);
    }
});


// =============================================================================
// 4. HISTORIAL DE VENTAS → GET /api/ventas
// =============================================================================
async function cargarHistorialVentas() {
    const tabla = document.getElementById('tablaVentas');
    tabla.innerHTML = '<tr><td colspan="3" style="padding:15px;text-align:center;color:#999;">Cargando…</td></tr>';

    try {
        const ventas = await obtenerVentasAPI();

        tabla.innerHTML = '';

        if (ventas.length === 0) {
            tabla.innerHTML = '<tr><td colspan="3" style="padding:15px;text-align:center;color:#999;">Aún no hay ventas registradas.</td></tr>';
            return;
        }

        // Mostramos la más reciente primero
        [...ventas].reverse().forEach(venta => {
            tabla.innerHTML += `
                <tr style="border-bottom:1px solid #eee;">
                    <td style="padding:10px;color:#666;font-size:0.9rem;">${venta.fecha}</td>
                    <td style="padding:10px;font-size:0.9rem;">${venta.producto_nombre} × ${venta.cantidad}</td>
                    <td style="padding:10px;font-weight:bold;color:var(--color-barra-top);">S/ ${venta.total.toFixed(2)}</td>
                </tr>`;
        });

    } catch (error) {
        tabla.innerHTML = `<tr><td colspan="3" style="padding:15px;text-align:center;color:#e74c3c;">Error al cargar ventas: ${error.message}</td></tr>`;
        console.error(error);
    }
}


// =============================================================================
// 5. INVENTARIO — LEER → GET /api/productos
// =============================================================================
async function cargarInventarioAdmin() {
    const tabla = document.getElementById('tablaInventario');
    tabla.innerHTML = '<tr><td colspan="4" style="padding:15px;text-align:center;color:#999;">Cargando…</td></tr>';

    try {
        const productos = await obtenerCatalogoAPI();

        tabla.innerHTML = '';

        if (productos.length === 0) {
            tabla.innerHTML = '<tr><td colspan="4" style="text-align:center;padding:15px;">No hay productos en el catálogo.</td></tr>';
            return;
        }

        productos.forEach(producto => {
            tabla.innerHTML += `
                <tr style="border-bottom:1px solid #eee;">
                    <td style="padding:10px;">#${producto.id}</td>
                    <td style="padding:10px;font-weight:bold;">${producto.nombre}</td>
                    <td style="padding:10px;color:var(--color-barra-top);">S/ ${producto.precio.toFixed(2)}</td>
                    <td style="padding:12px 5px;text-align:center;">
                        <div style="display:flex;gap:5px;justify-content:center;">
                            <button onclick="editarProducto(${producto.id}, '${producto.nombre.replace(/'/g, "\\'")}', ${producto.precio})"
                                    style="background:#f1c40f;color:#333;border:none;width:28px;height:28px;border-radius:4px;cursor:pointer;font-size:0.9rem;display:inline-flex;align-items:center;justify-content:center;"
                                    title="Editar">✏️</button>
                            <button onclick="eliminarProducto(${producto.id})"
                                    style="background:#e74c3c;color:white;border:none;width:28px;height:28px;border-radius:4px;cursor:pointer;font-size:0.9rem;display:inline-flex;align-items:center;justify-content:center;"
                                    title="Eliminar">X</button>
                        </div>
                    </td>
                </tr>`;
        });

    } catch (error) {
        tabla.innerHTML = `<tr><td colspan="4" style="padding:15px;text-align:center;color:#e74c3c;">Error: ${error.message}</td></tr>`;
        console.error(error);
    }
}


// =============================================================================
// 6. ELIMINAR PRODUCTO → DELETE /api/productos/<id>
// =============================================================================
async function eliminarProducto(idProducto) {
    if (!confirm('¿Estás seguro de que deseas eliminar este producto del catálogo?')) return;

    try {
        await eliminarProductoAPI(idProducto);
        alert('Producto eliminado exitosamente.');
        await cargarInventarioAdmin();
        await actualizarMetricasNumericas();
    } catch (error) {
        alert(`No se pudo eliminar: ${error.message}`);
        console.error(error);
    }
}


// =============================================================================
// 7. EDITAR PRODUCTO → PUT /api/productos/<id>
// =============================================================================
async function editarProducto(id, nombreActual, precioActual) {
    const nuevoNombre = prompt('✏️ Editar nombre del producto:', nombreActual);
    if (nuevoNombre === null) return;

    const nuevoPrecioStr = prompt('💰 Editar precio (usa punto para decimales):', precioActual);
    if (nuevoPrecioStr === null) return;

    const nuevoPrecio = parseFloat(nuevoPrecioStr);

    if (nuevoNombre.trim() === '' || isNaN(nuevoPrecio) || nuevoPrecio < 0) {
        alert('❌ Datos inválidos. El nombre no puede estar vacío y el precio debe ser un número >= 0.');
        return;
    }

    try {
        const actualizado = await actualizarProductoAPI(id, {
            nombre: nuevoNombre.trim(),
            precio: nuevoPrecio,
        });
        alert(`✅ "${actualizado.nombre}" actualizado correctamente.`);
        await cargarInventarioAdmin();
        await actualizarMetricasNumericas();
    } catch (error) {
        alert(`No se pudo actualizar: ${error.message}`);
        console.error(error);
    }
}


// =============================================================================
// 8. MÉTRICAS NUMÉRICAS → conteo desde la API
// =============================================================================
async function actualizarMetricasNumericas() {
    try {
        const [productos, ventas] = await Promise.all([
            obtenerCatalogoAPI(),
            obtenerVentasAPI(),
        ]);

        document.getElementById('widgetTotalProductos').innerText = productos.length;

        const sumaIngresos = ventas.reduce((acc, v) => acc + v.total, 0);
        document.getElementById('widgetIngresos').innerText = `S/ ${sumaIngresos.toFixed(2)}`;

        // Actualizamos también el gráfico de barras con los datos reales
        actualizarGraficoVentas(ventas);

    } catch (error) {
        console.error('Error al actualizar métricas:', error);
    }
}


// =============================================================================
// 9. GRÁFICO DE BARRAS — ventas mensuales desde la API
// =============================================================================
function actualizarGraficoVentas(ventas) {
    // Base con datos históricos de muestra para los primeros meses
    const ventasPorMes = [2500, 3200, 2800, 4500, 5200, 0, 0, 0, 0, 0, 0, 0];

    ventas.forEach(venta => {
        if (venta && venta.fecha) {
            // La fecha viene del backend como "YYYY-MM-DD HH:MM:SS"
            const mes = new Date(venta.fecha).getMonth(); // 0-based
            if (!isNaN(mes) && mes >= 0 && mes <= 11) {
                ventasPorMes[mes] += venta.total;
            }
        }
    });

    const canvas = document.getElementById('ventasChart');
    if (!canvas) return;

    if (window.miGraficoVentas) window.miGraficoVentas.destroy();

    window.miGraficoVentas = new Chart(canvas.getContext('2d'), {
        type: 'bar',
        data: {
            labels  : ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'],
            datasets: [{
                label          : 'Ingresos Mensuales (S/)',
                data           : ventasPorMes,
                backgroundColor: '#4ac1b6',
                borderRadius   : 4,
            }],
        },
        options: {
            responsive        : true,
            maintainAspectRatio: false,
            scales : { y: { beginAtZero: true } },
            plugins: { legend: { display: false } },
        },
    });
}


// =============================================================================
// 10. LIMPIAR HISTORIAL DE VENTAS
// Nota: no existe endpoint DELETE /api/ventas. Esta acción queda deshabilitada
// hasta que se agregue dicho endpoint en el backend.
// =============================================================================
function limpiarHistorialVentas() {
    alert('⚠️ Esta función requiere un endpoint en el backend aún no implementado.\nContacta al administrador del servidor.');
}


// =============================================================================
// 11. MODALES DE INVENTARIO
// =============================================================================
function abrirModalInventario() {
    const modal = document.getElementById('modalInventario');
    if (modal) {
        modal.style.display = 'block';
        cargarInventarioAdmin();
    }
}

function cerrarModalInventario() {
    const modal = document.getElementById('modalInventario');
    if (modal) modal.style.display = 'none';
}

function cerrarModalFueraInventario(event) {
    if (event.target.id === 'modalInventario') cerrarModalInventario();
}


// =============================================================================
// 12. INICIALIZACIÓN — carga todo al abrir el Dashboard
// =============================================================================
(async function init() {
    await Promise.all([
        cargarHistorialVentas(),
        cargarInventarioAdmin(),
        actualizarMetricasNumericas(),
    ]);
})();
