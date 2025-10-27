function Producto({ id, nombre, categoria, precio, stock, img }) {
    this.id = id;
    this.nombre = nombre;
    this.categoria = categoria;
    this.precio = precio;
    this.stock = stock;
    this.img = img;
}
function ItemCarrito(id, qty) {
    this.id = id;
    this.qty = qty;
}

const STATE = {
    productos: [],
    filtrados: [],
    carrito: cargarCarrito()
};

const elGrid = document.getElementById("grid");
const elBuscar = document.getElementById("buscarInput");
const elCategoria = document.getElementById("categoriaSelect");
const elOrden = document.getElementById("ordenSelect");
const elLimpiar = document.getElementById("btnLimpiar");
const elBadge = document.getElementById("badgeCarrito");
const btnCarrito = document.getElementById("btnCarrito");
const modalCarrito = document.getElementById("modalCarrito");
const carritoBody = document.getElementById("carritoBody");
const btnVaciar = document.getElementById("btnVaciar");
const cerrarModal = document.getElementById("cerrarModal");
const formCheckout = document.getElementById("formCheckout");

document.addEventListener("DOMContentLoaded", async () => {
    await cargarProductos();
    hidratarCategorias();
    aplicarFiltros();
    actualizarBadge();
});

async function cargarProductos() {
    const res = await fetch("./data/productos.json");
    const data = await res.json();
    STATE.productos = data.map(p => new Producto(p));
}

function cargarCarrito() {
    try {
        const raw = localStorage.getItem("carrito");
        return raw ? JSON.parse(raw) : [];
    } catch {
        return [];
    }
}
function guardarCarrito() {
    localStorage.setItem("carrito", JSON.stringify(STATE.carrito));
}
function actualizarBadge() {
    const count = STATE.carrito.reduce((acc, it) => acc + it.qty, 0);
    elBadge.textContent = count;
}
elBuscar.addEventListener("input", aplicarFiltros);
elCategoria.addEventListener("change", aplicarFiltros);
elOrden.addEventListener("change", aplicarFiltros);
elLimpiar.addEventListener("click", () => {
    elBuscar.value = "";
    elCategoria.value = "__todas__";
    elOrden.value = "relevancia";
    aplicarFiltros();
});

function hidratarCategorias() {
    const cats = [...new Set(STATE.productos.map(p => p.categoria))];
    cats.forEach(c => {
        const opt = document.createElement("option");
        opt.value = c;
        opt.textContent = c;
        elCategoria.appendChild(opt);
    });
}

function aplicarFiltros() {
    const q = elBuscar.value.trim().toLowerCase();
    const cat = elCategoria.value;
    // filter según texto y categoría
    let arr = STATE.productos.filter(p => {
        const txt = `${p.nombre} ${p.categoria}`.toLowerCase();
        const okTxt = txt.includes(q);
        const okCat = cat === "__todas__" ? true : p.categoria === cat;
        return okTxt && okCat;
    });

    // Orden del select
    switch (elOrden.value) {
        case "precioAsc":
            arr = arr.slice().sort((a, b) => a.precio - b.precio);
            break;
        case "precioDesc":
            arr = arr.slice().sort((a, b) => b.precio - a.precio);
            break;
        case "nombreAsc":
            arr = arr.slice().sort((a, b) => a.nombre.localeCompare(b.nombre));
            break;
        case "nombreDesc":
            arr = arr.slice().sort((a, b) => b.nombre.localeCompare(a.nombre));
            break;
        default:
            break;
    }

    STATE.filtrados = arr;
    renderGrid();
}

function renderGrid() {
    if (STATE.filtrados.length === 0) {
        elGrid.innerHTML = `<div class="card">No se encontraron productos.</div>`;
        return;
    }

    elGrid.innerHTML = STATE.filtrados.map(p => `
    <article class="card">
      <img src="${p.img}" alt="${p.nombre}">
      <h4>${p.nombre}</h4>
      <div class="muted">${p.categoria}</div>
      <div class="row">
        <span class="stock">Stock: ${p.stock}</span>
        <span class="price">$${p.precio.toLocaleString('es-AR')}</span>
      </div>
      <div class="row" style="margin-top:8px">
        <input class="qty" type="number" min="1" max="${p.stock}" value="1" data-id="${p.id}">
        <button class="btn primary btn-add" data-id="${p.id}" ${p.stock <= 0 ? 'disabled' : ''}>Agregar</button>
      </div>
    </article>
  `).join("");
    document.querySelectorAll('.btn-add').forEach(btn => {
        btn.addEventListener('click', () => {
            const id = Number(btn.dataset.id);
            const qtyInput = document.querySelector(`.qty[data-id="${id}"]`);
            const qty = Math.max(1, Math.min(Number(qtyInput.value) || 1, 999));
            agregarAlCarrito(id, qty);
        });
    });
}

function agregarAlCarrito(id, qty) {
    const prod = STATE.productos.find(p => p.id === id);
    if (!prod || prod.stock <= 0) return;

    const enCarrito = STATE.carrito.find(i => i.id === id);
    const siguiente = (enCarrito?.qty || 0) + qty;

    if (siguiente > prod.stock) {
        Swal.fire({ icon: 'info', title: 'Stock insuficiente', text: `Solo hay ${prod.stock} unidades disponibles.` });
        return;
    }

    if (enCarrito) enCarrito.qty += qty; else STATE.carrito.push(new ItemCarrito(id, qty));
    guardarCarrito();
    actualizarBadge();
    toast('Producto agregado');
}

btnCarrito.addEventListener('click', () => {
    dibujarCarrito();
    modalCarrito.showModal();
});

cerrarModal.addEventListener('click', (e) => {
    e.preventDefault();
    modalCarrito.close();
});

btnVaciar.addEventListener('click', async (e) => {
    e.preventDefault();
    const ok = await confirmar('¿Vaciar carrito?', 'Se eliminarán todos los ítems.');
    if (!ok) return;
    STATE.carrito = [];
    guardarCarrito();
    actualizarBadge();
    dibujarCarrito();
    toast('Carrito vaciado');
});

function dibujarCarrito() {
    if (STATE.carrito.length === 0) {
        carritoBody.innerHTML = `<div class="card">Tu carrito está vacío.</div>`;
        return;
    }

    const filas = STATE.carrito.map(it => {
        const p = STATE.productos.find(x => x.id === it.id);
        const subtotal = p.precio * it.qty;
        return `
      <table>
        <tr>
          <th style="width:45%">Producto</th>
          <th style="width:15%">Precio</th>
          <th style="width:25%">Cantidad</th>
          <th style="width:15%">Subtotal</th>
        </tr>
        <tr>
          <td>
            <strong>${p.nombre}</strong><br>
            <span class="muted">${p.categoria}</span>
          </td>
          <td>$${p.precio.toLocaleString('es-AR')}</td>
          <td>
            <div class="row">
              <button class="btn icon btn-qty" data-id="${p.id}" data-d="-1">−</button>
              <span>${it.qty}</span>
              <button class="btn icon btn-qty" data-id="${p.id}" data-d="1">+</button>
              <button class="btn danger btn-remove" data-id="${p.id}">Eliminar</button>
            </div>
          </td>
          <td class="right">$${subtotal.toLocaleString('es-AR')}</td>
        </tr>
      </table>
    `;
    }).join('');

    const tot = calcularTotales();
    const totHtml = `
    <div class="card" style="margin-top:8px">
      <div class="row" style="justify-content:flex-end;gap:24px">
        <div>Subtotal: <strong>$${tot.subtotal.toLocaleString('es-AR')}</strong></div>
        <div>IVA (21%): <strong>$${tot.iva.toLocaleString('es-AR')}</strong></div>
        <div>Total: <strong>$${tot.total.toLocaleString('es-AR')}</strong></div>
      </div>
    </div>
  `;

    carritoBody.innerHTML = filas + totHtml;

    carritoBody.querySelectorAll('.btn-qty').forEach(b => {
        b.addEventListener('click', () => cambiarCantidad(Number(b.dataset.id), Number(b.dataset.d)));
    });
    carritoBody.querySelectorAll('.btn-remove').forEach(b => {
        b.addEventListener('click', () => eliminarItem(Number(b.dataset.id)));
    });
}

function cambiarCantidad(id, delta) {
    const item = STATE.carrito.find(i => i.id === id);
    const prod = STATE.productos.find(p => p.id === id);
    if (!item || !prod) return;

    const next = item.qty + delta;
    if (next <= 0) return eliminarItem(id);
    if (next > prod.stock) return toast('Sin stock suficiente');

    item.qty = next;
    guardarCarrito();
    actualizarBadge();
    dibujarCarrito();
}

function eliminarItem(id) {
    STATE.carrito = STATE.carrito.filter(i => i.id !== id);
    guardarCarrito();
    actualizarBadge();
    dibujarCarrito();
}

function calcularTotales() {
    const subtotal = STATE.carrito.reduce((acc, it) => {
        const p = STATE.productos.find(x => x.id === it.id);
        return acc + p.precio * it.qty;
    }, 0);
    const iva = Math.round(subtotal * 0.21);
    const total = subtotal + iva;
    return { subtotal, iva, total };
}

formCheckout.addEventListener('submit', async (e) => {
    e.preventDefault();

    if (STATE.carrito.length === 0) {
        Swal.fire({ icon: 'info', title: 'Carrito vacío', text: 'Agregá productos antes de confirmar.' });
        return;
    }

    const fd = new FormData(formCheckout);
    const datos = Object.fromEntries(fd.entries());

    const base = calcularTotales();
    let ajuste = 0;
    if (datos.pago === 'efectivo') ajuste = Math.round(base.total * -0.10);
    if (datos.pago === 'tarjeta') ajuste = Math.round(base.total * 0.05);
    const envio = datos.envio === 'domicilio' ? 3500 : 0;
    const totalFinal = base.total + ajuste + envio;

    const html = `
    <div>
      <div><strong>Cliente:</strong> ${datos.nombre} (${datos.email})</div>
      <div><strong>Pago:</strong> ${datos.pago} | <strong>Envío:</strong> ${datos.envio} ${envio ? `($${envio.toLocaleString('es-AR')})` : ''}</div>
      <hr>
      <div>Subtotal: $${base.subtotal.toLocaleString('es-AR')}</div>
      <div>IVA (21%): $${base.iva.toLocaleString('es-AR')}</div>
      <div>Ajuste: $${ajuste.toLocaleString('es-AR')}</div>
      <div class="muted">Obs: ${datos.obs || '-'}</div>
      <div style="margin-top:6px" class="price">Total: <strong>$${totalFinal.toLocaleString('es-AR')}</strong></div>
    </div>
  `;

    const ok = await Swal.fire({ title: 'Confirmar pedido', html, showCancelButton: true, confirmButtonText: 'Confirmar', cancelButtonText: 'Cancelar' });
    if (!ok.isConfirmed) return;

    for (const it of STATE.carrito) {
        const p = STATE.productos.find(x => x.id === it.id);
        p.stock = Math.max(0, p.stock - it.qty);
    }

    const orden = {
        id: 'HP-' + Date.now(),
        cliente: datos,
        items: [...STATE.carrito],
        totales: { ...calcularTotales(), ajuste, envio, totalFinal },
        fecha: new Date().toISOString()
    };

    localStorage.setItem('ultimaOrden', JSON.stringify(orden));
    STATE.carrito = [];
    guardarCarrito();
    actualizarBadge();
    dibujarCarrito();
    aplicarFiltros();

    Swal.fire({ icon: 'success', title: '¡Pedido confirmado!', html: `Tu número de orden es <strong>${orden.id}</strong>.`, confirmButtonText: 'OK' });
});

function toast(texto) {
    Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: texto, showConfirmButton: false, timer: 1400, timerProgressBar: true });
}
async function confirmar(title, text) {
    const r = await Swal.fire({ title, text, icon: 'warning', showCancelButton: true, confirmButtonText: 'Sí', cancelButtonText: 'No' });
    return r.isConfirmed;
}
