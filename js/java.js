// =============================================================================
// java.js — Lógica de la tienda Menoss
// Fuente de datos: 100 % API Flask. Sin localStorage para productos.
// =============================================================================

// --- 1. VARIABLES DE ESTADO GLOBALES ---
let usuarioLogeado = false;
let carrito        = [];

/**
 * Caché local del catálogo vigente.
 * Se llena en cargarProductos() y es la ÚNICA fuente para agregarAlCarrito().
 * Nunca se escribe en localStorage.
 */
let catalogoActual = [];


// =============================================================================
// 2. SISTEMA DE LOGIN
// =============================================================================

function verificarLoginParaCarrito() {
    if (usuarioLogeado) {
        abrirModal('modalCarrito');
    } else {
        alert('Debes iniciar sesión o registrarte para ver tu carrito y comprar.');
        abrirModal('modalLogin');
    }
}

function cambiarARegistro() {
    const titulo    = document.getElementById('tituloLogin');
    const btnSubmit = document.getElementById('btnSubmitUsuario');
    if (titulo.innerText === 'Iniciar Sesión') {
        titulo.innerText    = 'Crear Cuenta Nueva';
        btnSubmit.innerText = 'Registrarse';
    } else {
        titulo.innerText    = 'Iniciar Sesión';
        btnSubmit.innerText = 'Ingresar';
    }
}

function manejarFormulario(event) {
    event.preventDefault();
    const btnSubmit         = document.getElementById('btnSubmitUsuario');
    const usuarioIngresado  = document.getElementById('inputUsuario').value;
    const passwordIngresada = document.getElementById('inputPassword').value;

    if (btnSubmit.innerText === 'Registrarse') {
        alert('¡Cuenta creada con éxito! Bienvenido a Menoss.');
        usuarioLogeado = true;
        cerrarModal('modalLogin');
    } else {
        if (usuarioIngresado === 'admin' && passwordIngresada === '1234') {
            alert('Bienvenido Administrador.');
            usuarioLogeado = true;
            cerrarModal('modalLogin');
            window.open('dashboard.html', '_blank');
        } else {
            alert('¡Sesión iniciada correctamente como cliente!');
            usuarioLogeado = true;
            cerrarModal('modalLogin');
        }
    }
    document.getElementById('formUsuario').reset();
}


// =============================================================================
// 3. CATÁLOGO — carga desde la API y rellena catalogoActual
// =============================================================================

/**
 * Obtiene los productos de la API, actualiza catalogoActual y renderiza tarjetas.
 * Es async: cualquier llamada posterior que dependa del catálogo debe esperarla
 * o trabajar sobre catalogoActual (que ya estará lleno tras la primera carga).
 *
 * @param {string} categoriaFiltro  'todas' o nombre de categoría
 */
async function cargarProductos(categoriaFiltro = 'todas') {
    const contenedor = document.getElementById('contenedorLista');
    contenedor.className = 'grid-catalogo';
    contenedor.innerHTML = '<p style="text-align:center;padding:2rem;color:#999;">Cargando productos…</p>';

    try {
        // La API filtra por categoría server-side; pasamos el filtro directamente
        const productosAPI = await obtenerCatalogoAPI(categoriaFiltro);

        // Actualizamos el caché global — de aquí en adelante agregarAlCarrito
        // puede encontrar cualquier producto sin volver a la red
        catalogoActual = productosAPI;

        if (catalogoActual.length === 0) {
            contenedor.innerHTML = '<p style="text-align:center;width:100%;color:#999;padding:2rem;">No hay productos en esta categoría en este momento.</p>';
            return;
        }

        contenedor.innerHTML = '';
        catalogoActual.forEach(producto => {
            const imgSrc = producto.imagen ? `img/${producto.imagen}` : 'img/menos.png';
            contenedor.innerHTML += `
                <article class="tarjeta-miniso">
                    <img src="${imgSrc}"
                         alt="${producto.nombre}"
                         class="tarjeta-miniso-img"
                         onerror="this.src='img/menos.png'">
                    <div class="tarjeta-miniso-info">
                        <span style="font-size:0.8rem;color:#999;text-transform:uppercase;margin-bottom:5px;">
                            ${producto.categoria}
                        </span>
                        <h4 class="tarjeta-miniso-titulo">${producto.nombre}</h4>
                        <div class="tarjeta-miniso-precio">S/ ${producto.precio.toFixed(2)}</div>
                        <button class="btn-agregar-miniso" onclick="agregarAlCarrito(${producto.id})">
                            🛒 ¡Llévatelo ahora!
                        </button>
                    </div>
                </article>`;
        });

    } catch (error) {
        console.error('Error al cargar productos:', error);
        contenedor.innerHTML = '<p style="text-align:center;width:100%;color:#e74c3c;padding:2rem;">No se pudo cargar el catálogo. Verifica que el servidor esté activo.</p>';
    }
}


// =============================================================================
// 4. CARRITO — opera exclusivamente sobre catalogoActual (no localStorage)
// =============================================================================

/**
 * Agrega un producto al carrito.
 * Busca en catalogoActual (llenado por cargarProductos).
 * Si el catálogo aún no cargó, muestra aviso en lugar de romperse.
 */
function agregarAlCarrito(idProducto) {
    // Buscamos en el caché local (ya vino de la API, sin tocar localStorage)
    const producto = catalogoActual.find(p => p.id === idProducto);

    if (!producto) {
        // Guarda de seguridad: catálogo aún vacío (carga muy lenta) o ID inválido
        console.warn(`agregarAlCarrito: producto id=${idProducto} no encontrado en catalogoActual.`);
        alert('El catálogo aún está cargando. Intenta de nuevo en un momento.');
        return;
    }

    const itemEnCarrito = carrito.find(item => item.id === idProducto);
    if (itemEnCarrito) {
        itemEnCarrito.cantidad++;
    } else {
        // Guardamos precio e imagen tal como vienen de la API
        carrito.push({
            id      : producto.id,
            nombre  : producto.nombre,
            precio  : producto.precio,
            imagen  : producto.imagen,
            cantidad: 1,
        });
    }

    actualizarCarritoVisual();
    abrirModal('modalCarrito');
}

function modificarCantidad(idProducto, cambio) {
    const index = carrito.findIndex(item => item.id === idProducto);
    if (index !== -1) {
        carrito[index].cantidad += cambio;
        if (carrito[index].cantidad <= 0) carrito.splice(index, 1);
        actualizarCarritoVisual();
    }
}

function actualizarCarritoVisual() {
    const contenedor  = document.getElementById('itemsCarrito');
    const totalPrecio = document.getElementById('totalPrecio');

    if (carrito.length === 0) {
        contenedor.innerHTML  = '<p style="text-align:center;color:#999;margin-top:2rem;">Tu bolsa está vacía.</p>';
        totalPrecio.innerText = '0.00';
        return;
    }

    contenedor.innerHTML = '';
    let total = 0;

    carrito.forEach(item => {
        total += item.precio * item.cantidad;
        const imgSrc = item.imagen ? `img/${item.imagen}` : 'img/menos.png';

        contenedor.innerHTML += `
            <div style="display:flex;gap:15px;margin-bottom:20px;border-bottom:1px solid #f5f5f5;padding-bottom:15px;">
                <img src="${imgSrc}" alt="${item.nombre}"
                     style="width:70px;height:70px;object-fit:contain;border-radius:5px;"
                     onerror="this.src='img/menos.png'">
                <div style="flex-grow:1;display:flex;flex-direction:column;justify-content:space-between;">
                    <div style="display:flex;justify-content:space-between;align-items:flex-start;">
                        <h5 style="font-size:0.9rem;color:#333;margin:0;line-height:1.3;max-width:80%;">
                            ${item.nombre}
                        </h5>
                        <button onclick="modificarCantidad(${item.id}, -${item.cantidad})"
                                style="background:none;border:none;cursor:pointer;font-size:1.2rem;color:#bbb;"
                                title="Eliminar">🗑️</button>
                    </div>
                    <div style="display:flex;justify-content:space-between;align-items:flex-end;margin-top:10px;">
                        <span style="font-weight:bold;color:var(--color-texto);">
                            S/ ${item.precio.toFixed(2)}
                        </span>
                        <div style="display:flex;align-items:center;border:1px solid #e0e0e0;border-radius:4px;overflow:hidden;">
                            <button onclick="modificarCantidad(${item.id}, -1)"
                                    style="background:#f9f9f9;border:none;padding:4px 10px;cursor:pointer;color:#333;">-</button>
                            <span style="padding:0 10px;font-size:0.9rem;">${item.cantidad}</span>
                            <button onclick="modificarCantidad(${item.id}, 1)"
                                    style="background:#f9f9f9;border:none;padding:4px 10px;cursor:pointer;color:#333;">+</button>
                        </div>
                    </div>
                </div>
            </div>`;
    });

    totalPrecio.innerText = total.toFixed(2);
}


// =============================================================================
// 5. PROCESO DE COMPRA → POST /api/ventas por cada ítem
// =============================================================================

async function procesarCompra() {
    if (carrito.length === 0) {
        alert('Tu carrito está vacío. ¡Agrega algunos productos primero!');
        return;
    }

    const totalPagado = parseFloat(document.getElementById('totalPrecio').innerText);

    try {
        // Enviamos una venta por cada línea del carrito (en paralelo)
        const resultados = await Promise.allSettled(
            carrito.map(item => enviarVentaAPI({ producto_id: item.id, cantidad: item.cantidad }))
        );

        const errores = resultados
            .filter(r => r.status === 'rejected')
            .map(r => r.reason?.message || 'Error desconocido');

        if (errores.length > 0) {
            alert(`Algunos ítems no pudieron procesarse:\n• ${errores.join('\n• ')}`);
            // Recargamos para mostrar el stock real (algunos ítems pudieron haberse vendido)
            await cargarProductos();
            return;
        }

        alert(`¡Compra realizada con éxito!\nTotal pagado: S/ ${totalPagado.toFixed(2)}\nGracias por comprar en Menoss.`);
        carrito = [];
        actualizarCarritoVisual();
        cerrarModal('modalCarrito');

        // Actualizamos tarjetas para reflejar el nuevo stock
        await cargarProductos();

    } catch (error) {
        console.error('Error al procesar la compra:', error);
        alert('No se pudo conectar con el servidor. Verifica que Flask esté corriendo.');
    }
}


// =============================================================================
// 6. FILTROS DE CATEGORÍA
// =============================================================================

function filtrarCategoria(categoria) {
    cargarProductos(categoria);
    document.getElementById('lista-compras').scrollIntoView({ behavior: 'smooth' });
}

function restablecerCatalogo() {
    cargarProductos();
    const sec = document.getElementById('lista-compras');
    if (sec) sec.scrollIntoView({ behavior: 'smooth' });
}


// =============================================================================
// 7. FUNCIONES AUXILIARES DE INTERFAZ
// =============================================================================

function abrirModal(id)  { document.getElementById(id).style.display = 'flex'; }
function cerrarModal(id) { document.getElementById(id).style.display = 'none'; }

function cerrarModalFuera(event, idModal) {
    if (event.target.id === idModal) cerrarModal(idModal);
}

function abrirModalHistoria()  { document.getElementById('modalHistoria').style.display = 'block'; }
function cerrarModalHistoria() { document.getElementById('modalHistoria').style.display = 'none';  }

function cerrarModalFueraHistoria(event) {
    if (event.target.id === 'modalHistoria') cerrarModalHistoria();
}


// =============================================================================
// 8. INICIALIZACIÓN — carga el catálogo al arrancar la página
// =============================================================================
cargarProductos();
