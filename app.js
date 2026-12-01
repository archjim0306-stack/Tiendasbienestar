'use strict';
/* =====================================================================
   Tiendas Bienestar · Mini mercado PWA
   - Catálogo por departamentos, productos con tamaños/precios
   - Carrito, pedido con nombre / fecha de entrega / teléfono
   - Funciona sin internet: los pedidos se guardan y se envían solos
   - Panel de administración oculto: 5 toques en el logotipo
   ===================================================================== */

const CFG = window.APP_CONFIG || {};
const FB_VERSION = '10.12.2';
const DEFAULT_LOGO = 'logo.png';

/* ---------- utilidades ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });
const money = n => fmt.format(+n || 0);
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 10));
const digits = s => String(s || '').replace(/\D/g, '');
const clone = o => JSON.parse(JSON.stringify(o));
const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); return true; }
    catch (e) { toast('Sin espacio en el dispositivo. Usa imágenes más ligeras.'); console.warn(e); return false; }
  }
};
async function sha(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}
function todayISO(offset = 0) {
  const d = new Date(); d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function fechaLarga(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' });
}
function compressImage(file, { max = 700, type = 'image/jpeg', q = 0.8 } = {}) {
  return new Promise((res, rej) => {
    const img = new Image(); const url = URL.createObjectURL(file);
    img.onload = () => {
      let w = img.naturalWidth, h = img.naturalHeight;
      const k = Math.min(1, max / Math.max(w, h)); w = Math.round(w * k); h = Math.round(h * k);
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const x = c.getContext('2d');
      if (type === 'image/jpeg') { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); }
      x.drawImage(img, 0, 0, w, h); URL.revokeObjectURL(url);
      res(c.toDataURL(type, q));
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Imagen no válida')); };
    img.src = url;
  });
}
let toastT;
function toast(msg, ms = 2600) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), ms);
}

/* ---------- datos iniciales ---------- */
const DEFAULTS = {
  config: {
    nombre: 'Tiendas Bienestar', lema: 'Generamos felicidad',
    telefono: '', whatsapp: '', direccion: '', mapa: '', horario: 'Lunes a domingo · 8:00 a 21:00',
    mensajeContacto: '¡Con gusto te atendemos!', logo: '',
    recarga: { activo: true, nombre: 'Recargas', descripcion: 'Recarga tiempo aire al instante', compania: 'Bienestar', logo: '', montos: [20, 30, 50, 100, 150, 200] }
  },
  departamentos: [
    { id: 'cafeteria', nombre: 'Cafetería', icono: '☕', orden: 1 },
    { id: 'abarrotes', nombre: 'Abarrotes', icono: '🛒', orden: 2 },
    { id: 'bebidas', nombre: 'Bebidas', icono: '🥤', orden: 3 },
    { id: 'panaderia', nombre: 'Panadería', icono: '🥐', orden: 4 },
    { id: 'limpieza', nombre: 'Limpieza', icono: '🧼', orden: 5 }
  ],
  productos: [
    { id: 'p-cafe', nombre: 'Café americano', descripcion: 'Café de grano mexicano recién preparado.', depto: 'cafeteria', icono: '☕', img: '', oferta: false, activo: true, orden: 1,
      variantes: [{ nombre: 'Chico 12 oz', precio: 25, antes: 0 }, { nombre: 'Mediano 16 oz', precio: 32, antes: 0 }, { nombre: 'Grande 20 oz', precio: 38, antes: 0 }] },
    { id: 'p-capu', nombre: 'Capuchino', descripcion: 'Espresso con leche espumada.', depto: 'cafeteria', icono: '☕', img: '', oferta: true, activo: true, orden: 2,
      variantes: [{ nombre: 'Chico 12 oz', precio: 35, antes: 42 }, { nombre: 'Grande 16 oz', precio: 42, antes: 50 }] },
    { id: 'p-frijol', nombre: 'Frijol negro', descripcion: '', depto: 'abarrotes', icono: '🫘', img: '', oferta: false, activo: true, orden: 3,
      variantes: [{ nombre: '1 kg', precio: 32, antes: 0 }] },
    { id: 'p-arroz', nombre: 'Arroz súper extra', descripcion: '', depto: 'abarrotes', icono: '🍚', img: '', oferta: false, activo: true, orden: 4,
      variantes: [{ nombre: '1 kg', precio: 28, antes: 0 }] },
    { id: 'p-aceite', nombre: 'Aceite vegetal', descripcion: '', depto: 'abarrotes', icono: '🫗', img: '', oferta: true, activo: true, orden: 5,
      variantes: [{ nombre: '1 L', precio: 39, antes: 46 }] },
    { id: 'p-refresco', nombre: 'Refresco de cola', descripcion: '', depto: 'bebidas', icono: '🥤', img: '', oferta: false, activo: true, orden: 6,
      variantes: [{ nombre: '600 ml', precio: 18, antes: 0 }, { nombre: '2 L', precio: 38, antes: 0 }, { nombre: '3 L', precio: 48, antes: 0 }] },
    { id: 'p-agua', nombre: 'Agua natural', descripcion: '', depto: 'bebidas', icono: '💧', img: '', oferta: false, activo: true, orden: 7,
      variantes: [{ nombre: '1 L', precio: 12, antes: 0 }, { nombre: '1.5 L', precio: 16, antes: 0 }] },
    { id: 'p-pan', nombre: 'Pan dulce', descripcion: 'Conchas, cuernos y más, horneados hoy.', depto: 'panaderia', icono: '🥐', img: '', oferta: false, activo: true, orden: 8,
      variantes: [{ nombre: 'Pieza', precio: 10, antes: 0 }, { nombre: 'Bolsa con 6', precio: 55, antes: 0 }] },
    { id: 'p-jabon', nombre: 'Detergente en polvo', descripcion: '', depto: 'limpieza', icono: '🧼', img: '', oferta: true, activo: true, orden: 9,
      variantes: [{ nombre: '1 kg', precio: 42, antes: 52 }] }
  ],
  avisos: [
    { id: 'a-bienvenida', titulo: '¡Bienvenidos!', texto: 'Haz tu pedido en línea y lo tenemos listo para ti.', img: '', alAbrir: true, activo: true, orden: 1 }
  ],
  conocenos: [
    { id: 'c-1', titulo: 'Somos Tiendas Bienestar', texto: 'Una tienda de tu comunidad, con productos de calidad a precio justo.', img: '', orden: 1 }
  ]
};

/* ---------- estado ---------- */
const S = {
  config: clone(DEFAULTS.config), departamentos: [], productos: [], avisos: [], conocenos: [],
  cart: LS.get('tb_cart', []), vista: 'inicio', depto: 'todos', q: '', loaded: false
};
const COLS = ['departamentos', 'productos', 'avisos', 'conocenos'];
const byOrden = (a, b) => (a.orden ?? 999) - (b.orden ?? 999) || String(a.nombre || a.titulo).localeCompare(String(b.nombre || b.titulo));

/* =====================================================================
   BACKENDS
   ===================================================================== */

/* Modo demo: todo en este dispositivo */
const Local = {
  mode: 'local', listeners: [], orderListeners: [],
  async init() { if (!LS.get('tb_db')) LS.set('tb_db', clone(DEFAULTS)); },
  db() { return LS.get('tb_db', clone(DEFAULTS)); },
  emit() { const d = this.db(); this.listeners.forEach(f => f(d)); },
  subscribeCatalog(cb) {
    this.listeners.push(cb); cb(this.db());
    addEventListener('storage', e => { if (e.key === 'tb_db') cb(this.db()); if (e.key === 'tb_pedidos') this.emitOrders(); });
  },
  async save(col, id, data) {
    const db = this.db();
    if (col === 'config') db.config = { ...db.config, ...data };
    else {
      db[col] = db[col] || [];
      const i = db[col].findIndex(x => x.id === id), doc = { ...data, id };
      i >= 0 ? (db[col][i] = doc) : db[col].push(doc);
    }
    if (!LS.set('tb_db', db)) throw new Error('Sin espacio');
    this.emit();
  },
  async remove(col, id) { const db = this.db(); db[col] = (db[col] || []).filter(x => x.id !== id); LS.set('tb_db', db); this.emit(); },
  async sendOrder(o) {
    const p = LS.get('tb_pedidos', []);
    if (!p.some(x => x.id === o.id)) p.unshift({ ...o, creado: Date.now() });
    LS.set('tb_pedidos', p); this.emitOrders(); return true;
  },
  emitOrders() { const p = LS.get('tb_pedidos', []); this.orderListeners.forEach(f => f(p)); },
  subscribeOrders(cb) { this.orderListeners.push(cb); cb(LS.get('tb_pedidos', [])); return () => { this.orderListeners = this.orderListeners.filter(f => f !== cb); }; },
  async updateOrder(id, data) { const p = LS.get('tb_pedidos', []).map(x => x.id === id ? { ...x, ...data } : x); LS.set('tb_pedidos', p); this.emitOrders(); },
  async deleteOrder(id) { LS.set('tb_pedidos', LS.get('tb_pedidos', []).filter(x => x.id !== id)); this.emitOrders(); },
  async login(pass) { const stored = LS.get('tb_admin_hash', null) || await sha('Bien385tar'); return (await sha(pass)) === stored; },
  async changePass(oldP, newP) {
    if (!(await this.login(oldP))) throw new Error('La contraseña actual no es correcta');
    LS.set('tb_admin_hash', await sha(newP));
  },
  async logout() {}
};

/* Modo Firebase: pedidos reales en la nube */
const Fire = {
  mode: 'firebase',
  async init() {
    const base = `https://www.gstatic.com/firebasejs/${FB_VERSION}`;
    const [appM, fs, au] = await Promise.all([
      import(`${base}/firebase-app.js`), import(`${base}/firebase-firestore.js`), import(`${base}/firebase-auth.js`)
    ]);
    this.fs = fs; this.au = au;
    const app = appM.initializeApp(CFG.FIREBASE);
    try {
      this.db = fs.initializeFirestore(app, { localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() }) });
    } catch { this.db = fs.getFirestore(app); }
    this.auth = au.getAuth(app);
  },
  ref(col, id) { return col === 'config' ? this.fs.doc(this.db, 'tienda', 'config') : this.fs.doc(this.db, col, id); },
  subscribeCatalog(cb) {
    const { fs } = this; const st = {};
    const push = () => cb(st);
    fs.onSnapshot(this.ref('config'), s => { st.config = s.exists() ? s.data() : null; push(); }, e => console.warn(e));
    COLS.forEach(col => fs.onSnapshot(fs.collection(this.db, col), qs => {
      st[col] = qs.docs.map(d => ({ ...d.data(), id: d.id })); push();
    }, e => console.warn(e)));
  },
  save(col, id, data) {
    const clean = { ...data }; delete clean.id;
    return this.fs.setDoc(this.ref(col, id), clean, col === 'config' ? { merge: true } : undefined);
  },
  remove(col, id) { return this.fs.deleteDoc(this.ref(col, id)); },
  sendOrder(o) {
    return this.fs.setDoc(this.fs.doc(this.db, 'pedidos', o.id), { ...o, creado: this.fs.serverTimestamp() })
      .then(() => true)
      .catch(e => {
        // Si el pedido ya existía (reintento), las reglas niegan la sobrescritura: ya está entregado.
        if (e.code === 'permission-denied') { console.warn('Pedido ya registrado o rechazado por reglas', o.id); return true; }
        throw e;
      });
  },
  subscribeOrders(cb) {
    const { fs } = this;
    const q = fs.query(fs.collection(this.db, 'pedidos'), fs.orderBy('creado', 'desc'), fs.limit(500));
    return fs.onSnapshot(q, { includeMetadataChanges: false }, qs => cb(qs.docs.map(d => {
      const x = d.data(); return { ...x, id: d.id, creado: x.creado?.toMillis?.() || x.creadoLocal };
    })), e => { console.warn(e); toast('No se pudieron cargar los pedidos'); });
  },
  updateOrder(id, data) { return this.fs.updateDoc(this.fs.doc(this.db, 'pedidos', id), data); },
  deleteOrder(id) { return this.fs.deleteDoc(this.fs.doc(this.db, 'pedidos', id)); },
  async login(pass) {
    try {
      await this.au.signInWithEmailAndPassword(this.auth, CFG.ADMIN_EMAIL, pass);
      await this.seedIfEmpty();
      return true;
    } catch (e) {
      console.warn(e);
      if (e.code === 'auth/network-request-failed') throw new Error('Necesitas internet para entrar al panel');
      return false;
    }
  },
  async seedIfEmpty() {
    const { fs } = this;
    const snap = await fs.getDoc(this.ref('config'));
    if (snap.exists()) return;
    const b = fs.writeBatch(this.db);
    b.set(this.ref('config'), DEFAULTS.config);
    COLS.forEach(col => DEFAULTS[col].forEach(d => { const c = { ...d }; delete c.id; b.set(fs.doc(this.db, col, d.id), c); }));
    await b.commit();
  },
  async changePass(oldP, newP) {
    const u = this.auth.currentUser; if (!u) throw new Error('Sesión expirada');
    try {
      await this.au.reauthenticateWithCredential(u, this.au.EmailAuthProvider.credential(u.email, oldP));
      await this.au.updatePassword(u, newP);
    } catch (e) {
      if (e.code === 'auth/wrong-password' || e.code === 'auth/invalid-credential') throw new Error('La contraseña actual no es correcta');
      if (e.code === 'auth/weak-password') throw new Error('Usa al menos 6 caracteres');
      throw e;
    }
  },
  logout() { return this.au.signOut(this.auth); }
};

let B = null; // backend activo
const USE_FIREBASE = !!(CFG.FIREBASE && CFG.FIREBASE.apiKey);

/* =====================================================================
   PEDIDOS SIN INTERNET (bandeja de salida)
   ===================================================================== */
const outbox = () => LS.get('tb_outbox', []);
const inflight = new Set();
const waiters = {};
function removeOutbox(id) { LS.set('tb_outbox', outbox().filter(o => o.id !== id)); renderPending(); }
function flushOutbox() {
  if (!B) return;
  outbox().forEach(o => {
    if (inflight.has(o.id)) return;
    inflight.add(o.id);
    B.sendOrder(o)
      .then(() => {
        removeOutbox(o.id);
        if (waiters[o.id]) { waiters[o.id](true); delete waiters[o.id]; }
        else toast(`✅ Tu pedido ${o.folio} fue enviado`);
      })
      .catch(e => console.warn('Reintento pendiente', e))
      .finally(() => inflight.delete(o.id));
  });
}
function renderPending() {
  const n = outbox().length, bar = $('#pendingBar');
  bar.hidden = !n;
  bar.textContent = n === 1 ? '⏳ 1 pedido pendiente de envío' : `⏳ ${n} pedidos pendientes de envío`;
}
function renderNet() { $('#netBar').hidden = navigator.onLine; }
addEventListener('online', () => { renderNet(); if (!B) connect(); else flushOutbox(); });
addEventListener('offline', renderNet);
setInterval(() => { if (navigator.onLine && outbox().length) flushOutbox(); }, 30000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && navigator.onLine) flushOutbox(); });

/* =====================================================================
   CATÁLOGO
   ===================================================================== */
let firstPaint = true;
function applyCatalog(d) {
  if (!d) return;
  if (d.config !== undefined) {
    const c = d.config || DEFAULTS.config;
    S.config = { ...clone(DEFAULTS.config), ...c, recarga: { ...DEFAULTS.config.recarga, ...(c.recarga || {}) } };
  }
  COLS.forEach(col => { if (Array.isArray(d[col])) S[col] = d[col].slice().sort(byOrden); });
  if (USE_FIREBASE) { try { localStorage.setItem('tb_cache', JSON.stringify({ config: S.config, departamentos: S.departamentos, productos: S.productos, avisos: S.avisos, conocenos: S.conocenos })); } catch {} }
  S.loaded = true;
  renderBrand(); render();
  if (firstPaint && S.avisos.length) { firstPaint = false; setTimeout(showOpeningAvisos, splashRemaining() + 500); }
}
function renderBrand() {
  const c = S.config;
  $('#storeName').textContent = c.nombre || 'Mi tienda';
  $('#storeTag').textContent = c.lema || '';
  $('#logoImg').src = c.logo || DEFAULT_LOGO;
  document.title = c.nombre || 'Tienda';
}
const logoSrc = () => S.config.logo || DEFAULT_LOGO;
const activos = () => S.productos.filter(p => p.activo !== false && (p.variantes || []).length);
const deptoDe = id => S.departamentos.find(d => d.id === id);
const minVar = p => (p.variantes || []).reduce((m, v) => (+v.precio < +m.precio ? v : m), p.variantes[0]);
const iconOf = p => p.icono || deptoDe(p.depto)?.icono || '🛍️';
const descuento = v => (+v.antes > +v.precio ? Math.round((1 - v.precio / v.antes) * 100) : 0);

function cardHTML(p) {
  const v = minVar(p), multi = p.variantes.length > 1, off = descuento(v);
  return `<button class="card" data-prod="${esc(p.id)}">
    ${p.oferta || off ? `<span class="badge">${off ? `-${off}%` : 'OFERTA'}</span>` : ''}
    <div class="ph">${p.img ? `<img src="${esc(p.img)}" alt="" loading="lazy">` : esc(iconOf(p))}</div>
    <div class="bd"><span class="nm">${esc(p.nombre)}</span>
      <span class="pr">${multi ? '<small>desde</small>' : ''}${money(v.precio)}${off ? `<s>${money(v.antes)}</s>` : ''}</span></div>
    <span class="add">+</span></button>`;
}

function render() {
  const view = $('#view');
  $$('.bottom button').forEach(b => b.classList.toggle('on', b.dataset.go === S.vista));
  if (!S.loaded) { view.innerHTML = `<div class="empty"><b>⏳</b>Cargando tienda…</div>`; return; }
  const q = S.q.trim().toLowerCase();
  const prods = activos();

  if (S.vista === 'ofertas') {
    const ofs = prods.filter(p => p.oferta || p.variantes.some(descuento));
    const avs = S.avisos.filter(a => a.activo !== false);
    view.innerHTML = `
      <div class="hero-ofertas"><h2>🔥 Ofertas 🔥</h2><p>Aprovecha antes de que se acaben</p></div>
      ${avs.length ? `<h2 class="sec">📣 Avisos</h2>${avs.map(a => `
        <div class="aviso">${a.img ? `<img src="${esc(a.img)}" alt="">` : ''}<div style="${a.img ? '' : 'padding-left:12px'}">
          <strong>${esc(a.titulo)}</strong><p>${esc(a.texto)}</p></div></div>`).join('')}` : ''}
      <h2 class="sec">Productos en oferta</h2>
      ${ofs.length ? `<div class="grid">${ofs.map(cardHTML).join('')}</div>` : `<div class="empty"><b>🏷️</b>Pronto tendremos nuevas ofertas</div>`}`;
    return;
  }

  // Inicio
  let list = prods;
  if (S.depto !== 'todos') list = list.filter(p => p.depto === S.depto);
  if (q) list = prods.filter(p => (p.nombre + ' ' + (p.descripcion || '') + ' ' + (deptoDe(p.depto)?.nombre || '')).toLowerCase().includes(q));
  const ofs = prods.filter(p => p.oferta || p.variantes.some(descuento));
  const r = S.config.recarga;
  const deptosConProd = S.departamentos.filter(d => prods.some(p => p.depto === d.id));

  view.innerHTML = `
    ${r.activo && !q ? `<button class="recarga" id="openRecarga">
      ${r.logo ? `<img src="${esc(r.logo)}" alt="">` : `<span class="ico">📱</span>`}
      <div><strong>${esc(r.nombre || 'Recargas')}</strong><small>${esc(r.descripcion || '')} · ${esc(r.compania)}</small></div>
      <span class="go">Recargar</span></button>` : ''}
    ${ofs.length && !q ? `<section class="ofertas-banner"><header><h3>🔥 Ofertas</h3><button data-go="ofertas">Ver todas</button></header>
      <div class="strip">${ofs.map(cardHTML).join('')}</div></section>` : ''}
    ${!q ? `<div class="chips"><button class="chip ${S.depto === 'todos' ? 'on' : ''}" data-depto="todos">Todos</button>
      ${deptosConProd.map(d => `<button class="chip ${S.depto === d.id ? 'on' : ''}" data-depto="${esc(d.id)}">${esc(d.icono || '')} ${esc(d.nombre)}</button>`).join('')}</div>` : `<h2 class="sec">Resultados para “${esc(S.q)}”</h2>`}
    ${list.length ? (S.depto === 'todos' && !q
      ? groupByDepto(list)
      : `<div class="grid" style="margin-top:10px">${list.map(cardHTML).join('')}</div>`)
      : `<div class="empty"><b>🔍</b>No encontramos productos</div>`}`;
}
function groupByDepto(list) {
  const out = [];
  S.departamentos.forEach(d => {
    const ps = list.filter(p => p.depto === d.id);
    if (ps.length) out.push(`<h2 class="sec">${esc(d.icono || '')} ${esc(d.nombre)}</h2><div class="grid">${ps.map(cardHTML).join('')}</div>`);
  });
  const sin = list.filter(p => !deptoDe(p.depto));
  if (sin.length) out.push(`<h2 class="sec">Más productos</h2><div class="grid">${sin.map(cardHTML).join('')}</div>`);
  return out.join('');
}

/* ---------- eventos principales ---------- */
document.addEventListener('click', e => {
  const t = e.target.closest('[data-prod],[data-depto],[data-go],#openRecarga');
  if (!t || t.closest('.admin')) return;
  if (t.dataset.prod) return openProduct(t.dataset.prod);
  if (t.dataset.depto) { S.depto = t.dataset.depto; render(); return; }
  if (t.id === 'openRecarga') return openRecarga();
  if (t.dataset.go) {
    if (t.dataset.go === 'carrito') return openCart();
    S.vista = t.dataset.go; closeAll(); render(); scrollTo({ top: 0, behavior: 'smooth' });
  }
});
$('#q').addEventListener('input', e => { S.q = e.target.value; if (S.q) S.vista = 'inicio'; render(); });
$('#cartBtn').onclick = () => openCart();

/* =====================================================================
   MODALES
   ===================================================================== */
function modal(html, { center = false, onClose } = {}) {
  const l = document.createElement('div');
  l.className = 'layer' + (center ? ' center' : '');
  l.innerHTML = `<div class="sheet" role="dialog" aria-modal="true"><button class="x" aria-label="Cerrar">×</button>${html}</div>`;
  const close = () => { l.remove(); onClose && onClose(); };
  l.close = close;
  l.addEventListener('click', e => { if (e.target === l || e.target.closest('.x') && e.target.closest('.x').parentElement === l.firstChild) close(); });
  $('#layers').appendChild(l);
  return l;
}
function closeAll() { $$('#layers > .layer').forEach(l => l.remove()); closeLogoMenu(); }
addEventListener('keydown', e => { if (e.key === 'Escape') { const ls = $$('#layers > .layer'); ls.length && ls[ls.length - 1].close(); } });

/* ---------- detalle de producto ---------- */
function openProduct(id) {
  const p = S.productos.find(x => x.id === id); if (!p) return;
  let sel = 0, qty = 1;
  const m = modal(`
    <div class="pd-img">${p.img ? `<img src="${esc(p.img)}" alt="">` : esc(iconOf(p))}</div>
    <h3>${esc(p.nombre)}</h3>
    ${p.descripcion ? `<p class="pd-desc">${esc(p.descripcion)}</p>` : ''}
    ${p.variantes.length > 1 ? `<label class="f" style="margin-bottom:6px">Elige una opción</label>` : ''}
    <div class="opts">${p.variantes.map((v, i) => `<button class="opt ${i === 0 ? 'on' : ''}" data-i="${i}">
      <b>${esc(v.nombre)}</b><span>${money(v.precio)}</span>${descuento(v) ? `<s>${money(v.antes)}</s>` : ''}</button>`).join('')}</div>
    <div class="addbar"><div class="qty"><button data-q="-1">−</button><span id="qv">1</span><button data-q="1">+</button></div>
      <button class="btn" id="addBtn"></button></div>`);
  const upd = () => { $('#qv', m).textContent = qty; $('#addBtn', m).textContent = `Agregar · ${money(p.variantes[sel].precio * qty)}`; };
  upd();
  m.addEventListener('click', e => {
    const o = e.target.closest('.opt'); if (o) { sel = +o.dataset.i; $$('.opt', m).forEach(b => b.classList.toggle('on', b === o)); upd(); }
    const qb = e.target.closest('[data-q]'); if (qb) { qty = Math.max(1, Math.min(99, qty + +qb.dataset.q)); upd(); }
  });
  $('#addBtn', m).onclick = () => {
    const v = p.variantes[sel];
    addToCart({ key: `${p.id}::${v.nombre}`, prodId: p.id, nombre: p.nombre, variante: v.nombre, precio: +v.precio, cant: qty, img: p.img || '', icono: iconOf(p) });
    m.close();
  };
}

/* ---------- recargas ---------- */
function openRecarga() {
  const r = S.config.recarga; let monto = null;
  const montos = (r.montos || []).map(Number).filter(n => n > 0);
  const m = modal(`
    <div class="rc-head">${r.logo ? `<img src="${esc(r.logo)}" alt="">` : `<span class="ok-ico" style="margin:0;width:56px;height:56px;font-size:1.8rem">📱</span>`}
      <div><h3 style="margin:0">${esc(r.nombre || 'Recargas')}</h3><small style="color:var(--gris)">${esc(r.descripcion || '')}</small></div></div>
    <label class="f">Número de teléfono a recargar
      <input id="rcTel" type="tel" inputmode="numeric" maxlength="10" placeholder="10 dígitos" autocomplete="tel-national"></label>
    <div class="rc-comp"><span>Compañía</span><b>${esc(r.compania)}</b></div>
    <label class="f" style="margin-bottom:0">Monto</label>
    <div class="montos">${montos.map(n => `<button data-m="${n}">${money(n).replace('.00', '')}</button>`).join('')}</div>
    <button class="btn" id="rcAdd" disabled>Agregar recarga</button>`, { center: true });
  const tel = $('#rcTel', m), btn = $('#rcAdd', m);
  const valid = () => { btn.disabled = !(digits(tel.value).length === 10 && monto); btn.textContent = monto ? `Agregar recarga · ${money(monto)}` : 'Agregar recarga'; };
  tel.addEventListener('input', () => { tel.value = digits(tel.value).slice(0, 10); valid(); });
  m.addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (b) { monto = +b.dataset.m; $$('[data-m]', m).forEach(x => x.classList.toggle('on', x === b)); valid(); } });
  btn.onclick = () => {
    const t = digits(tel.value);
    addToCart({ key: `recarga::${t}::${monto}::${Date.now()}`, tipo: 'recarga', nombre: `Recarga ${r.compania}`, variante: `Tel. ${t}`, telefonoRecarga: t, compania: r.compania, precio: monto, cant: 1, img: r.logo || '', icono: '📱' });
    m.close();
  };
  setTimeout(() => tel.focus(), 250);
}

/* ---------- carrito ---------- */
function saveCart() { LS.set('tb_cart', S.cart); renderCartCount(); }
function renderCartCount() {
  const n = S.cart.reduce((s, i) => s + i.cant, 0), b = $('#cartCount');
  b.hidden = !n; b.textContent = n > 99 ? '99+' : n;
}
const cartTotal = () => S.cart.reduce((s, i) => s + i.precio * i.cant, 0);
function addToCart(item) {
  const ex = S.cart.find(i => i.key === item.key);
  ex ? (ex.cant = Math.min(99, ex.cant + item.cant)) : S.cart.push(item);
  saveCart();
  const cb = $('#cartBtn'); cb.classList.remove('bump'); void cb.offsetWidth; cb.classList.add('bump');
  toast('Agregado al carrito 🛒');
}
function openCart() {
  closeAll();
  const m = modal(`<h3>Tu carrito</h3><div id="cBody"></div>`);
  const draw = () => {
    const body = $('#cBody', m);
    if (!S.cart.length) { body.innerHTML = `<div class="empty"><b>🛒</b>Tu carrito está vacío<br><br><button class="btn sec" data-close>Ver productos</button></div>`; return; }
    body.innerHTML = S.cart.map((i, k) => `<div class="ci">
        <div class="th">${i.img ? `<img src="${esc(i.img)}" alt="">` : esc(i.icono || '🛍️')}</div>
        <div class="in"><b>${esc(i.nombre)}</b><small>${esc(i.variante)} · ${money(i.precio)}</small></div>
        ${i.tipo === 'recarga' ? '' : `<div class="qty"><button data-k="${k}" data-d="-1">−</button><span>${i.cant}</span><button data-k="${k}" data-d="1">+</button></div>`}
        <button class="rm" data-rm="${k}" aria-label="Quitar">🗑</button></div>`).join('') +
      `<div class="total"><span>Total</span><span>${money(cartTotal())}</span></div>
       <button class="btn" id="goCheckout">Confirmar pedido</button>`;
    $('#goCheckout', m).onclick = () => { m.close(); openCheckout(); };
  };
  m.addEventListener('click', e => {
    if (e.target.closest('[data-close]')) return m.close();
    const d = e.target.closest('[data-d]');
    if (d) { const i = S.cart[+d.dataset.k]; i.cant += +d.dataset.d; if (i.cant < 1) S.cart.splice(+d.dataset.k, 1); saveCart(); draw(); }
    const r = e.target.closest('[data-rm]');
    if (r) { S.cart.splice(+r.dataset.rm, 1); saveCart(); draw(); }
  });
  draw();
}

/* ---------- confirmar pedido ---------- */
function openCheckout() {
  if (!S.cart.length) return;
  const saved = LS.get('tb_cliente', {});
  const m = modal(`
    <h3>Confirmar pedido</h3>
    <div class="resumen">${S.cart.map(i => `<div><span>${i.cant} × ${esc(i.nombre)} <small style="color:var(--gris)">(${esc(i.variante)})</small></span><span>${money(i.precio * i.cant)}</span></div>`).join('')}
      <div class="t"><span>Total</span><span>${money(cartTotal())}</span></div></div>
    <form id="ckForm" novalidate>
      <label class="f">Nombre del cliente<input name="cliente" required maxlength="80" autocomplete="name" value="${esc(saved.cliente || '')}"></label>
      <label class="f">Fecha de entrega<input name="entrega" type="date" required min="${todayISO()}" value="${todayISO()}"></label>
      <label class="f">Número telefónico para contactarte<input name="telefono" type="tel" inputmode="numeric" maxlength="10" required placeholder="10 dígitos" autocomplete="tel-national" value="${esc(saved.telefono || '')}"></label>
      <button class="btn" type="submit">Enviar pedido · ${money(cartTotal())}</button>
    </form>`, { center: true });
  const f = $('#ckForm', m);
  f.telefono.addEventListener('input', () => (f.telefono.value = digits(f.telefono.value).slice(0, 10)));
  f.onsubmit = async e => {
    e.preventDefault();
    const cliente = f.cliente.value.trim(), telefono = digits(f.telefono.value), entrega = f.entrega.value;
    if (cliente.length < 2) return toast('Escribe tu nombre');
    if (!entrega || entrega < todayISO()) return toast('Elige una fecha de entrega válida');
    if (telefono.length !== 10) return toast('El teléfono debe tener 10 dígitos');
    LS.set('tb_cliente', { cliente, telefono });
    f.querySelector('button').disabled = true;
    m.close();
    await placeOrder({ cliente, telefono, entrega });
  };
}
async function placeOrder({ cliente, telefono, entrega }) {
  const o = {
    id: uid(),
    folio: 'P-' + Date.now().toString(36).toUpperCase().slice(-6),
    cliente, telefono, entrega,
    items: S.cart.map(i => {
      const it = { nombre: i.nombre, variante: i.variante, precio: +i.precio, cant: +i.cant, subtotal: +(i.precio * i.cant).toFixed(2) };
      if (i.tipo === 'recarga') Object.assign(it, { tipo: 'recarga', telefonoRecarga: i.telefonoRecarga, compania: i.compania });
      return it;
    }),
    total: +cartTotal().toFixed(2),
    estado: 'nuevo',
    creadoLocal: Date.now()
  };
  LS.set('tb_outbox', [...outbox(), o]);
  S.cart = []; saveCart(); renderPending();

  const wait = new Promise(res => (waiters[o.id] = res));
  const loader = modal(`<div class="center-text"><div class="ok-ico">⏳</div><h3 style="margin:0 0 6px">Enviando pedido…</h3></div>`, { center: true });
  flushOutbox();
  const sent = await Promise.race([wait, new Promise(r => setTimeout(() => r(false), navigator.onLine && B ? 7000 : 600))]);
  if (!sent) delete waiters[o.id];
  loader.close();
  const c = S.config;
  modal(`<div class="center-text">
    <div class="ok-ico">${sent ? '✅' : '📦'}</div>
    <h3 style="margin:0 0 4px">${sent ? '¡Pedido recibido!' : 'Pedido guardado'}</h3>
    <div class="folio">${o.folio}</div>
    <p style="margin:0 0 6px">Total: <b>${money(o.total)}</b><br>Entrega: <b>${esc(fechaLarga(o.entrega))}</b></p>
    <p style="color:var(--gris);margin:0 0 16px">${sent
      ? `Te contactaremos al ${esc(o.telefono)} para confirmar.`
      : 'No hay señal en este momento. Tu pedido se enviará automáticamente en cuanto vuelva la conexión. Puedes cerrar la app.'}</p>
    ${c.whatsapp ? `<a class="btn line" style="text-decoration:none;margin-bottom:8px" target="_blank" rel="noopener" href="${waLink(c.whatsapp, `Hola, hice el pedido ${o.folio} por ${money(o.total)}.`)}">Escribir por WhatsApp</a>` : ''}
    <button class="btn" data-ok>Listo</button></div>`, { center: true }).addEventListener('click', e => { if (e.target.closest('[data-ok]')) closeAll(); });
}
const waLink = (num, text = '') => { let d = digits(num); if (d.length === 10) d = '52' + d; return `https://wa.me/${d}${text ? '?text=' + encodeURIComponent(text) : ''}`; };

/* =====================================================================
   LOGOTIPO: 1 toque = menú · 5 toques = panel de administración
   ===================================================================== */
let taps = 0, tapT;
$('#logoBtn').addEventListener('click', () => {
  taps++; clearTimeout(tapT);
  if (taps >= 5) { taps = 0; closeLogoMenu(); openLogin(); return; }
  tapT = setTimeout(() => { if (taps === 1) toggleLogoMenu(); taps = 0; }, 380);
});
function toggleLogoMenu() { $('.logo-menu') ? closeLogoMenu() : openLogoMenu(); }
function openLogoMenu() {
  const scrim = document.createElement('div'); scrim.className = 'scrim'; scrim.onclick = closeLogoMenu;
  const menu = document.createElement('div'); menu.className = 'logo-menu';
  menu.innerHTML = `<button data-m="contacto"><span>📞</span>Contáctanos</button><button data-m="conocenos"><span>💛</span>Conócenos</button>`;
  menu.onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; closeLogoMenu(); b.dataset.m === 'contacto' ? openContacto() : openConocenos(); };
  document.body.append(scrim, menu);
}
function closeLogoMenu() { $('.logo-menu')?.remove(); $('.scrim')?.remove(); }

function openContacto() {
  const c = S.config;
  const mapQ = c.direccion || '';
  const mapLink = /^https?:\/\//i.test(c.mapa || '') ? c.mapa : (mapQ ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQ)}` : '');
  modal(`<h3>Contáctanos</h3>
    <div class="contact-line"><span>🏪</span><div><b>Tienda</b>${esc(c.nombre)}</div></div>
    ${c.direccion ? `<div class="contact-line"><span>📍</span><div><b>Ubicación</b>${esc(c.direccion)}</div></div>` : ''}
    ${c.telefono ? `<div class="contact-line"><span>📞</span><div><b>Teléfono</b>${esc(c.telefono)}</div></div>` : ''}
    ${c.horario ? `<div class="contact-line"><span>🕘</span><div><b>Horario</b>${esc(c.horario)}</div></div>` : ''}
    ${mapQ && navigator.onLine ? `<iframe class="map" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="https://www.google.com/maps?q=${encodeURIComponent(mapQ)}&output=embed"></iframe>` : ''}
    ${c.mensajeContacto ? `<p style="color:var(--gris);text-align:center">${esc(c.mensajeContacto)}</p>` : ''}
    <div style="display:grid;gap:8px;margin-top:10px">
      ${c.telefono ? `<a class="btn" style="text-decoration:none" href="tel:${esc(digits(c.telefono))}">📞 Llamar</a>` : ''}
      ${c.whatsapp ? `<a class="btn line" style="text-decoration:none" target="_blank" rel="noopener" href="${waLink(c.whatsapp, 'Hola, quiero información.')}">💬 WhatsApp</a>` : ''}
      ${mapLink ? `<a class="btn sec" style="text-decoration:none" target="_blank" rel="noopener" href="${esc(mapLink)}">🗺️ Cómo llegar</a>` : ''}
    </div>
    ${!c.telefono && !c.direccion ? `<p class="empty">Datos de contacto próximamente.</p>` : ''}`);
}
function openConocenos() {
  const posts = S.conocenos;
  modal(`<div style="text-align:center;margin-bottom:12px"><img class="logo-round" src="${esc(logoSrc())}" alt="" style="width:110px;height:110px;margin:0 auto;border:3px solid var(--vino)"></div>
    <h3 style="text-align:center;margin-right:0">Conócenos</h3>
    ${posts.length ? posts.map(p => `<article class="post">${p.img ? `<img src="${esc(p.img)}" alt="" loading="lazy">` : ''}
      <div>${p.titulo ? `<strong>${esc(p.titulo)}</strong>` : ''}${p.texto ? `<p>${esc(p.texto)}</p>` : ''}</div></article>`).join('')
      : `<p class="empty">Muy pronto más información.</p>`}`);
}

/* ---------- avisos al abrir ---------- */
function showOpeningAvisos() {
  const avs = S.avisos.filter(a => a.activo !== false && a.alAbrir);
  if (!avs.length || sessionStorage.getItem('tb_avisos_vistos')) return;
  sessionStorage.setItem('tb_avisos_vistos', '1');
  modal(`<h3>📣 ${esc(S.config.nombre)}</h3>${avs.map(a => `<article class="post">${a.img ? `<img src="${esc(a.img)}" alt="">` : ''}
    <div><strong>${esc(a.titulo)}</strong><p>${esc(a.texto)}</p></div></article>`).join('')}
    <button class="btn" data-ok>¡Entendido!</button>`, { center: true }).addEventListener('click', function (e) { if (e.target.closest('[data-ok]')) this.close(); });
}

/* ---------- ¿Cómo instalarnos? ---------- */
let deferredPrompt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredPrompt = e; });
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
if (isStandalone()) $('#installDot').hidden = true;
addEventListener('appinstalled', () => { $('#installDot').hidden = true; toast('¡Listo! Ya nos tienes en tu pantalla 🎉'); });
$('#installDot').onclick = () => {
  const m = modal(`<h3>¿Cómo instalarnos?</h3>
    <p style="margin-top:-4px;color:var(--gris)">Agrega la tienda a la pantalla principal de tu teléfono y ábrela como una app, incluso sin internet.</p>
    ${deferredPrompt ? `<button class="btn" id="instNow" style="margin-bottom:14px">📲 Instalar ahora</button>` : ''}
    <div class="tabs2"><button data-t="ios" class="${isIOS() ? 'on' : ''}">iPhone</button><button data-t="and" class="${isIOS() ? '' : 'on'}">Android</button></div>
    <ol class="steps" data-p="ios" ${isIOS() ? '' : 'hidden'}>
      <li><span>Abre esta página en <b>Safari</b>.</span></li>
      <li><span>Toca el botón <b>Compartir</b> <span style="font-size:1.2rem">⬆️</span> (cuadro con flecha, abajo al centro).</span></li>
      <li><span>Desliza y elige <b>“Agregar a inicio”</b>.</span></li>
      <li><span>Toca <b>“Agregar”</b>. ¡Listo! Verás nuestro logotipo en tu pantalla.</span></li>
    </ol>
    <ol class="steps" data-p="and" ${isIOS() ? 'hidden' : ''}>
      <li><span>Abre esta página en <b>Google Chrome</b>.</span></li>
      <li><span>Toca el menú <b>⋮</b> (tres puntos, arriba a la derecha).</span></li>
      <li><span>Elige <b>“Agregar a la pantalla principal”</b> o <b>“Instalar app”</b>.</span></li>
      <li><span>Confirma con <b>“Agregar”</b> o <b>“Instalar”</b>. ¡Listo!</span></li>
    </ol>
    <button class="btn sec" data-ok>Entendido</button>`, { center: true });
  m.addEventListener('click', async e => {
    const t = e.target.closest('[data-t]');
    if (t) { $$('[data-t]', m).forEach(b => b.classList.toggle('on', b === t)); $$('[data-p]', m).forEach(o => (o.hidden = o.dataset.p !== t.dataset.t)); }
    if (e.target.closest('[data-ok]')) m.close();
    if (e.target.closest('#instNow') && deferredPrompt) { deferredPrompt.prompt(); await deferredPrompt.userChoice; deferredPrompt = null; m.close(); }
  });
};

/* =====================================================================
   PANEL DE ADMINISTRACIÓN
   ===================================================================== */
function openLogin() {
  const m = modal(`<div class="center-text"><img class="logo-round" src="${esc(logoSrc())}" alt="" style="width:84px;height:84px;margin:0 auto 10px;border:3px solid var(--vino)"></div>
    <h3 style="text-align:center;margin-right:0">Acceso administrador</h3>
    <form id="lgForm"><label class="f">Contraseña<input name="p" type="password" autocomplete="current-password" required></label>
    <button class="btn" type="submit">Entrar</button></form>`, { center: true });
  const f = $('#lgForm', m);
  setTimeout(() => f.p.focus(), 250);
  f.onsubmit = async e => {
    e.preventDefault();
    if (!B) return toast('Conectando… intenta de nuevo en unos segundos');
    const btn = f.querySelector('button'); btn.disabled = true; btn.textContent = 'Verificando…';
    try {
      if (await B.login(f.p.value)) { m.close(); openAdmin(); }
      else { toast('Contraseña incorrecta'); f.p.value = ''; f.p.focus(); }
    } catch (err) { toast(err.message || 'No se pudo entrar'); }
    btn.disabled = false; btn.textContent = 'Entrar';
  };
}

const ESTADOS = [['nuevo', 'Nuevo'], ['preparando', 'Preparando'], ['listo', 'Listo'], ['entregado', 'Entregado'], ['cancelado', 'Cancelado']];
const A = { tab: 'pedidos', orders: [], filtro: 'activos', unsub: null, known: null };

function openAdmin() {
  closeAll();
  const el = document.createElement('div'); el.className = 'admin'; el.id = 'admin';
  el.innerHTML = `
    <div class="admin-top"><img class="logo-round" src="${esc(logoSrc())}" alt="">
      <strong>Panel de control<small>${esc(S.config.nombre)} · <span class="mode">${B.mode === 'firebase' ? 'En línea' : 'Modo demo'}</span></small></strong>
      <button id="admExit">Salir</button></div>
    <nav class="admin-tabs">
      ${[['pedidos', '📦 Pedidos'], ['productos', '🛍️ Productos'], ['departamentos', '🗂️ Departamentos'], ['ofertas', '🔥 Ofertas y avisos'], ['recargas', '📱 Recargas'], ['tienda', '🏪 Tienda y contacto'], ['conocenos', '💛 Conócenos'], ['seguridad', '🔒 Seguridad']]
        .map(([k, t]) => `<button data-tab="${k}" class="${A.tab === k ? 'on' : ''}">${t}${k === 'pedidos' ? '<i id="newCount" hidden></i>' : ''}</button>`).join('')}
    </nav>
    <div class="admin-body" id="admBody"></div>`;
  document.body.appendChild(el);
  document.body.style.overflow = 'hidden';
  el.querySelector('.admin-tabs').onclick = e => { const b = e.target.closest('[data-tab]'); if (!b) return; A.tab = b.dataset.tab; $$('.admin-tabs button').forEach(x => x.classList.toggle('on', x === b)); renderAdmin(); };
  $('#admExit').onclick = async () => {
    A.unsub && A.unsub(); A.unsub = null; A.known = null;
    try { await B.logout(); } catch {}
    el.remove(); document.body.style.overflow = '';
  };
  A.unsub = B.subscribeOrders(list => {
    const nuevos = list.filter(o => o.estado === 'nuevo');
    if (A.known && nuevos.some(o => !A.known.has(o.id))) { beep(); toast('🔔 ¡Nuevo pedido!'); }
    A.known = new Set(list.map(o => o.id));
    A.orders = list;
    const nc = $('#newCount'); if (nc) { nc.hidden = !nuevos.length; nc.textContent = nuevos.length; }
    if (A.tab === 'pedidos') renderAdmin();
  });
  renderAdmin();
}
function beep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.18].forEach(t => {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = 880; o.connect(g); g.connect(ctx.destination);
      g.gain.setValueAtTime(0.25, ctx.currentTime + t); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.15);
      o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.16);
    });
  } catch {}
}
function refreshAdminIfOpen() { if ($('#admin') && ['productos', 'departamentos', 'ofertas', 'conocenos'].includes(A.tab)) renderAdmin(); }

function renderAdmin() {
  const body = $('#admBody'); if (!body) return;
  body.onclick = body.onchange = null;
  ({ pedidos: admPedidos, productos: admProductos, departamentos: admDeptos, ofertas: admOfertas, recargas: admRecargas, tienda: admTienda, conocenos: admConocenos, seguridad: admSeguridad })[A.tab](body);
}

async function guardar(col, id, data, msg = 'Guardado ✅') {
  try { await withTimeout(B.save(col, id, data), B.mode === 'firebase' ? 12000 : 3000); toast(msg); return true; }
  catch (e) { console.warn(e); toast(e.message === 'timeout' ? 'Guardado en el dispositivo; se sincronizará al tener señal' : 'No se pudo guardar: ' + (e.message || e)); return e.message === 'timeout'; }
}
function withTimeout(p, ms) { return Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error('timeout')), ms))]); }
async function borrar(col, id, label) {
  if (!confirm(`¿Eliminar ${label}? Esta acción no se puede deshacer.`)) return false;
  try { await B.remove(col, id); toast('Eliminado'); return true; } catch (e) { toast('No se pudo eliminar'); return false; }
}
function imgPicker(name, src, { round = false, logo = false } = {}) {
  return `<div class="img-pick" data-pick="${name}">
    <div class="pv ${round ? 'round' : ''}">${src ? `<img src="${esc(src)}" alt="">` : '🖼️'}</div>
    <div style="display:grid;gap:6px"><label class="btn sm sec">Elegir imagen<input type="file" accept="image/*" data-logo="${logo ? 1 : ''}"></label>
    <button type="button" class="btn sm danger" data-clear>Quitar</button></div>
    <input type="hidden" name="${name}" value="${esc(src || '')}"></div>`;
}
function wirePickers(root) {
  $$('[data-pick]', root).forEach(box => {
    const hidden = box.querySelector('input[type=hidden]'), pv = box.querySelector('.pv'), file = box.querySelector('input[type=file]');
    file.onchange = async () => {
      const f = file.files[0]; if (!f) return;
      try {
        const logo = !!file.dataset.logo;
        const data = await compressImage(f, logo ? { max: 400, type: 'image/png' } : { max: 700, type: 'image/jpeg', q: 0.78 });
        hidden.value = data; pv.innerHTML = `<img src="${data}" alt="">`;
      } catch { toast('No se pudo leer la imagen'); }
      file.value = '';
    };
    box.querySelector('[data-clear]').onclick = () => { hidden.value = ''; pv.textContent = '🖼️'; };
  });
}

/* ---------- Pedidos ---------- */
function admPedidos(body) {
  const all = A.orders;
  const count = k => all.filter(o => k === 'todos' ? true : k === 'activos' ? ['nuevo', 'preparando', 'listo'].includes(o.estado) : o.estado === k).length;
  const list = all.filter(o => A.filtro === 'todos' ? true : A.filtro === 'activos' ? ['nuevo', 'preparando', 'listo'].includes(o.estado) : o.estado === A.filtro);
  const hoy = todayISO();
  const ventasHoy = all.filter(o => o.estado !== 'cancelado' && new Date(o.creado || o.creadoLocal).toDateString() === new Date().toDateString()).reduce((s, o) => s + (+o.total || 0), 0);
  body.innerHTML = `
    <div class="row" style="margin-bottom:12px">
      <div class="panel" style="margin:0;text-align:center"><small style="color:var(--gris)">Nuevos</small><div style="font-size:1.6rem;font-weight:800;color:var(--vino)">${count('nuevo')}</div></div>
      <div class="panel" style="margin:0;text-align:center"><small style="color:var(--gris)">Para entregar hoy</small><div style="font-size:1.6rem;font-weight:800;color:var(--vino)">${all.filter(o => o.entrega === hoy && !['entregado', 'cancelado'].includes(o.estado)).length}</div></div>
      <div class="panel" style="margin:0;text-align:center"><small style="color:var(--gris)">Pedidos de hoy</small><div style="font-size:1.2rem;font-weight:800;color:var(--vino);padding-top:5px">${money(ventasHoy)}</div></div>
    </div>
    <div class="chips" style="margin-top:0">${[['activos', 'Activos'], ...ESTADOS, ['todos', 'Todos']].map(([k, t]) => `<button class="chip ${A.filtro === k ? 'on' : ''}" data-f="${k}">${t} (${count(k)})</button>`).join('')}</div>
    <div style="margin-top:10px">${list.length ? list.map(orderHTML).join('') : `<div class="empty"><b>📭</b>No hay pedidos aquí</div>`}</div>
    ${B.mode === 'local' ? `<p class="hint" style="margin-top:12px">Modo demo: solo ves los pedidos hechos en este mismo dispositivo. Conecta Firebase (ver README) para recibir los pedidos de todos tus clientes.</p>` : ''}`;
  body.onclick = async e => {
    const f = e.target.closest('[data-f]'); if (f) { A.filtro = f.dataset.f; return renderAdmin(); }
    const del = e.target.closest('[data-del]');
    if (del && confirm('¿Eliminar este pedido definitivamente?')) { try { await B.deleteOrder(del.dataset.del); toast('Pedido eliminado'); } catch { toast('No se pudo eliminar'); } }
  };
  body.onchange = async e => {
    const s = e.target.closest('[data-estado]'); if (!s) return;
    try { await B.updateOrder(s.dataset.estado, { estado: s.value }); toast('Estado actualizado'); } catch { toast('No se pudo actualizar'); }
  };
}
function orderHTML(o) {
  const fecha = new Date(o.creado || o.creadoLocal);
  const msg = `Hola ${o.cliente}, te escribimos de ${S.config.nombre} sobre tu pedido ${o.folio} por ${money(o.total)}.`;
  return `<div class="order ${esc(o.estado)}">
    <div class="oh"><div><b>${esc(o.cliente)}</b><small>${esc(o.folio || '')} · ${fecha.toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' })}</small>
      <small>🗓️ Entrega: <b style="color:var(--texto);font-size:.85rem">${esc(fechaLarga(o.entrega))}</b></small></div>
      <b>${money(o.total)}</b></div>
    <ul>${(o.items || []).map(i => `<li>${i.cant} × ${esc(i.nombre)} <small style="color:var(--gris)">(${esc(i.variante)})</small> — ${money(i.subtotal ?? i.precio * i.cant)}
      ${i.tipo === 'recarga' ? `<br><span class="tag red">RECARGA</span> ${esc(i.compania)} · <b>${esc(i.telefonoRecarga)}</b>` : ''}</li>`).join('')}</ul>
    <div class="ot"><span>📞 <a href="tel:${esc(o.telefono)}" style="color:var(--vino);font-weight:700">${esc(o.telefono)}</a></span>
      <select data-estado="${esc(o.id)}">${ESTADOS.map(([k, t]) => `<option value="${k}" ${o.estado === k ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
    <div class="acts">
      <a class="btn sm" target="_blank" rel="noopener" href="${waLink(o.telefono, msg)}">💬 WhatsApp</a>
      <a class="btn sm sec" href="tel:${esc(o.telefono)}">📞 Llamar</a>
      <button class="btn sm danger" data-del="${esc(o.id)}">Eliminar</button></div></div>`;
}

/* ---------- Productos ---------- */
function admProductos(body) {
  body.innerHTML = `<button class="btn" id="newProd" style="margin-bottom:12px">+ Agregar producto</button>
    ${S.productos.length ? S.productos.map(p => `<div class="list-item">
      <div class="th">${p.img ? `<img src="${esc(p.img)}" alt="">` : esc(iconOf(p))}</div>
      <div class="in"><b>${esc(p.nombre)}</b><small>${esc(deptoDe(p.depto)?.nombre || 'Sin departamento')} · ${(p.variantes || []).length} opción(es) · desde ${money(minVar(p)?.precio)}</small><br>
        ${p.oferta ? '<span class="tag red">OFERTA</span>' : ''}${p.activo === false ? '<span class="tag off">OCULTO</span>' : ''}</div>
      <button class="btn sm sec" data-edit="${esc(p.id)}">Editar</button></div>`).join('') : `<div class="empty"><b>🛍️</b>Aún no hay productos</div>`}`;
  $('#newProd').onclick = () => editProduct(null);
  body.onclick = e => { const b = e.target.closest('[data-edit]'); if (b) editProduct(b.dataset.edit); };
}
function editProduct(id) {
  const p = id ? clone(S.productos.find(x => x.id === id)) : { id: uid(), nombre: '', descripcion: '', depto: S.departamentos[0]?.id || '', icono: '', img: '', oferta: false, activo: true, orden: S.productos.length + 1, variantes: [{ nombre: 'Único', precio: 0, antes: 0 }] };
  const varRow = v => `<div class="var-row"><input placeholder="Ej. Grande" value="${esc(v.nombre)}" data-v="nombre"><input type="number" step="0.01" min="0" inputmode="decimal" placeholder="$" value="${v.precio || ''}" data-v="precio"><input type="number" step="0.01" min="0" inputmode="decimal" placeholder="—" value="${v.antes || ''}" data-v="antes"><button type="button" data-rmv>✕</button></div>`;
  const m = modal(`<h3>${id ? 'Editar producto' : 'Nuevo producto'}</h3>
    <form id="pf">
      ${imgPicker('img', p.img)}
      <label class="f">Nombre<input name="nombre" required maxlength="80" value="${esc(p.nombre)}"></label>
      <label class="f">Descripción<textarea name="descripcion" maxlength="500">${esc(p.descripcion)}</textarea></label>
      <div class="row"><label class="f">Departamento<select name="depto">${S.departamentos.map(d => `<option value="${esc(d.id)}" ${p.depto === d.id ? 'selected' : ''}>${esc(d.icono || '')} ${esc(d.nombre)}</option>`).join('')}<option value="" ${!p.depto ? 'selected' : ''}>Sin departamento</option></select></label>
        <label class="f" style="flex:.5">Ícono<input name="icono" maxlength="4" placeholder="🛍️" value="${esc(p.icono || '')}"></label></div>
      <label class="f" style="margin-bottom:6px">Tamaños / presentaciones y precios</label>
      <div class="var-head"><span>Opción</span><span>Precio</span><span>Precio antes</span><span></span></div>
      <div id="vars">${p.variantes.map(varRow).join('')}</div>
      <button type="button" class="btn sm sec" id="addVar" style="margin:4px 0 14px">+ Agregar tamaño</button>
      <p class="hint">“Precio antes” es opcional: si es mayor al precio, se muestra tachado con el % de descuento.</p>
      <label class="chk"><input type="checkbox" name="oferta" ${p.oferta ? 'checked' : ''}> Mostrar en Ofertas 🔥</label>
      <label class="chk"><input type="checkbox" name="activo" ${p.activo !== false ? 'checked' : ''}> Visible para clientes</label>
      <label class="f">Orden<input name="orden" type="number" value="${p.orden ?? ''}"></label>
      <button class="btn" type="submit">Guardar producto</button>
      ${id ? `<button type="button" class="btn danger" id="delProd" style="margin-top:8px">Eliminar producto</button>` : ''}
    </form>`);
  const f = $('#pf', m); wirePickers(m);
  $('#addVar', m).onclick = () => $('#vars', m).insertAdjacentHTML('beforeend', varRow({ nombre: '', precio: '', antes: '' }));
  $('#vars', m).onclick = e => { if (e.target.closest('[data-rmv]')) { if ($$('.var-row', m).length > 1) e.target.closest('.var-row').remove(); else toast('Debe tener al menos una opción'); } };
  f.onsubmit = async e => {
    e.preventDefault();
    const variantes = $$('.var-row', m).map(r => ({ nombre: r.querySelector('[data-v=nombre]').value.trim() || 'Único', precio: +r.querySelector('[data-v=precio]').value || 0, antes: +r.querySelector('[data-v=antes]').value || 0 }));
    if (!f.nombre.value.trim()) return toast('Escribe el nombre');
    if (variantes.some(v => v.precio <= 0)) return toast('Cada opción necesita un precio mayor a 0');
    const data = { nombre: f.nombre.value.trim(), descripcion: f.descripcion.value.trim(), depto: f.depto.value, icono: f.icono.value.trim(), img: f.img.value, oferta: f.oferta.checked, activo: f.activo.checked, orden: f.orden.value === '' ? 999 : +f.orden.value, variantes };
    if (await guardar('productos', p.id, data)) { m.close(); refreshAdminIfOpen(); }
  };
  const del = $('#delProd', m); if (del) del.onclick = async () => { if (await borrar('productos', p.id, `“${p.nombre}”`)) { m.close(); refreshAdminIfOpen(); } };
}

/* ---------- Departamentos ---------- */
function admDeptos(body) {
  body.innerHTML = `<div class="panel"><h4>Nuevo departamento</h4>
      <form id="df" class="row" style="align-items:flex-end;flex-wrap:wrap">
        <label class="f" style="flex:.4;min-width:70px">Ícono<input name="icono" maxlength="4" placeholder="🛒"></label>
        <label class="f" style="flex:2;min-width:150px">Nombre<input name="nombre" required maxlength="40"></label>
        <button class="btn" style="flex:1;min-width:120px;margin-bottom:12px">Agregar</button></form></div>
    ${S.departamentos.map(d => `<div class="list-item"><div class="th">${esc(d.icono || '🗂️')}</div>
      <div class="in"><b>${esc(d.nombre)}</b><small>${S.productos.filter(p => p.depto === d.id).length} producto(s) · orden ${d.orden ?? '-'}</small></div>
      <button class="btn sm sec" data-edit="${esc(d.id)}">Editar</button></div>`).join('') || `<div class="empty"><b>🗂️</b>Sin departamentos</div>`}`;
  $('#df').onsubmit = async e => {
    e.preventDefault(); const f = e.target;
    if (await guardar('departamentos', uid(), { nombre: f.nombre.value.trim(), icono: f.icono.value.trim(), orden: S.departamentos.length + 1 })) refreshAdminIfOpen();
  };
  body.onclick = e => {
    const b = e.target.closest('[data-edit]'); if (!b) return;
    const d = S.departamentos.find(x => x.id === b.dataset.edit);
    const m = modal(`<h3>Editar departamento</h3><form id="de">
      <div class="row"><label class="f" style="flex:.4">Ícono<input name="icono" maxlength="4" value="${esc(d.icono || '')}"></label>
      <label class="f">Nombre<input name="nombre" required maxlength="40" value="${esc(d.nombre)}"></label></div>
      <label class="f">Orden<input name="orden" type="number" value="${d.orden ?? ''}"></label>
      <button class="btn">Guardar</button><button type="button" class="btn danger" id="dd" style="margin-top:8px">Eliminar</button></form>`, { center: true });
    $('#de', m).onsubmit = async ev => { ev.preventDefault(); const f = ev.target; if (await guardar('departamentos', d.id, { nombre: f.nombre.value.trim(), icono: f.icono.value.trim(), orden: f.orden.value === '' ? 999 : +f.orden.value })) { m.close(); refreshAdminIfOpen(); } };
    $('#dd', m).onclick = async () => {
      const n = S.productos.filter(p => p.depto === d.id).length;
      if (n && !confirm(`Este departamento tiene ${n} producto(s). Quedarán como “Sin departamento”. ¿Continuar?`)) return;
      if (await borrar('departamentos', d.id, `“${d.nombre}”`)) { m.close(); refreshAdminIfOpen(); }
    };
  };
}

/* ---------- Ofertas y avisos ---------- */
function admOfertas(body) {
  const ofs = S.productos.filter(p => p.oferta);
  body.innerHTML = `
    <div class="panel"><h4>🔥 Productos en oferta</h4>
      <p class="hint">Activa o quita productos de la sección Ofertas. Para cambiar el precio de oferta edita el producto (Precio / Precio antes).</p>
      ${S.productos.map(p => `<label class="chk" style="justify-content:space-between;border-bottom:1px solid var(--linea);padding-bottom:10px">
        <span>${esc(iconOf(p))} ${esc(p.nombre)} <small style="color:var(--gris);font-weight:400">${money(minVar(p)?.precio)}</small></span>
        <input type="checkbox" data-of="${esc(p.id)}" ${p.oferta ? 'checked' : ''}></label>`).join('')}
      <small style="color:var(--gris)">${ofs.length} producto(s) en oferta</small></div>
    <div class="panel"><h4>📣 Avisos</h4>
      <p class="hint">Los avisos aparecen en Ofertas. Si marcas “Mostrar al abrir”, salen en una ventana cuando el cliente abre la app.</p>
      <button class="btn" id="newAv" style="margin-bottom:12px">+ Nuevo aviso</button>
      ${S.avisos.map(a => `<div class="list-item"><div class="th">${a.img ? `<img src="${esc(a.img)}" alt="">` : '📣'}</div>
        <div class="in"><b>${esc(a.titulo)}</b><small>${esc((a.texto || '').slice(0, 60))}</small><br>
          ${a.alAbrir ? '<span class="tag red">AL ABRIR</span>' : ''}${a.activo === false ? '<span class="tag off">OCULTO</span>' : ''}</div>
        <button class="btn sm sec" data-av="${esc(a.id)}">Editar</button></div>`).join('')}</div>`;
  body.onchange = async e => {
    const c = e.target.closest('[data-of]'); if (!c) return;
    const p = S.productos.find(x => x.id === c.dataset.of);
    await guardar('productos', p.id, { ...p, oferta: c.checked }, c.checked ? 'Agregado a ofertas 🔥' : 'Quitado de ofertas');
  };
  body.onclick = e => {
    if (e.target.closest('#newAv')) return editAviso(null);
    const b = e.target.closest('[data-av]'); if (b) editAviso(b.dataset.av);
  };
}
function editAviso(id) {
  const a = id ? S.avisos.find(x => x.id === id) : { id: uid(), titulo: '', texto: '', img: '', alAbrir: true, activo: true, orden: S.avisos.length + 1 };
  const m = modal(`<h3>${id ? 'Editar aviso' : 'Nuevo aviso'}</h3><form id="af">
    ${imgPicker('img', a.img)}
    <label class="f">Título<input name="titulo" required maxlength="80" value="${esc(a.titulo)}"></label>
    <label class="f">Mensaje<textarea name="texto" maxlength="800">${esc(a.texto)}</textarea></label>
    <label class="chk"><input type="checkbox" name="alAbrir" ${a.alAbrir ? 'checked' : ''}> Mostrar al abrir la app</label>
    <label class="chk"><input type="checkbox" name="activo" ${a.activo !== false ? 'checked' : ''}> Activo</label>
    <label class="f">Orden<input name="orden" type="number" value="${a.orden ?? ''}"></label>
    <button class="btn">Guardar aviso</button>
    ${id ? `<button type="button" class="btn danger" id="da" style="margin-top:8px">Eliminar</button>` : ''}</form>`);
  wirePickers(m);
  $('#af', m).onsubmit = async e => {
    e.preventDefault(); const f = e.target;
    if (await guardar('avisos', a.id, { titulo: f.titulo.value.trim(), texto: f.texto.value.trim(), img: f.img.value, alAbrir: f.alAbrir.checked, activo: f.activo.checked, orden: f.orden.value === '' ? 999 : +f.orden.value })) { m.close(); refreshAdminIfOpen(); }
  };
  const d = $('#da', m); if (d) d.onclick = async () => { if (await borrar('avisos', a.id, 'este aviso')) { m.close(); refreshAdminIfOpen(); } };
}

/* ---------- Recargas ---------- */
function admRecargas(body) {
  const r = S.config.recarga;
  body.innerHTML = `<div class="panel"><h4>📱 Producto de recargas</h4><form id="rf">
    <p class="hint">Logotipo con el que se muestra la recarga en la tienda.</p>
    ${imgPicker('logo', r.logo, { logo: true })}
    <label class="chk"><input type="checkbox" name="activo" ${r.activo ? 'checked' : ''}> Mostrar recargas en la tienda</label>
    <label class="f">Nombre<input name="nombre" maxlength="40" value="${esc(r.nombre)}"></label>
    <label class="f">Descripción corta<input name="descripcion" maxlength="80" value="${esc(r.descripcion || '')}"></label>
    <label class="f">Compañía<input name="compania" maxlength="40" value="${esc(r.compania)}"></label>
    <label class="f">Montos disponibles (separados por coma)<input name="montos" inputmode="numeric" value="${esc((r.montos || []).join(', '))}"></label>
    <button class="btn">Guardar recargas</button></form></div>`;
  wirePickers(body);
  $('#rf').onsubmit = async e => {
    e.preventDefault(); const f = e.target;
    const montos = [...new Set(f.montos.value.split(/[,\s]+/).map(Number).filter(n => n > 0))].sort((a, b) => a - b);
    if (!montos.length) return toast('Agrega al menos un monto');
    await guardar('config', null, { recarga: { activo: f.activo.checked, nombre: f.nombre.value.trim() || 'Recargas', descripcion: f.descripcion.value.trim(), compania: f.compania.value.trim() || 'Bienestar', logo: f.logo.value, montos } });
  };
}

/* ---------- Tienda y contacto ---------- */
function admTienda(body) {
  const c = S.config;
  body.innerHTML = `<form id="tf">
    <div class="panel"><h4>Logotipo</h4>
      <p class="hint">Se muestra redondo en la esquina superior izquierda. Usa una imagen cuadrada.</p>
      ${imgPicker('logo', c.logo || DEFAULT_LOGO, { round: true, logo: true })}
      <p class="hint">Si lo quitas se usa el logotipo original. El ícono de la pantalla de inicio del teléfono se cambia en la carpeta <b></b> del repositorio.</p></div>
    <div class="panel"><h4>Datos de la tienda</h4>
      <label class="f">Nombre de la tienda<input name="nombre" required maxlength="60" value="${esc(c.nombre)}"></label>
      <label class="f">Lema<input name="lema" maxlength="60" value="${esc(c.lema)}"></label>
      <label class="f">Teléfono<input name="telefono" type="tel" maxlength="20" value="${esc(c.telefono)}"></label>
      <label class="f">WhatsApp (10 dígitos)<input name="whatsapp" type="tel" maxlength="20" value="${esc(c.whatsapp)}"></label>
      <label class="f">Dirección / ubicación<textarea name="direccion" maxlength="300" placeholder="Calle, número, colonia, municipio">${esc(c.direccion)}</textarea></label>
      <label class="f">Enlace de Google Maps (opcional)<input name="mapa" maxlength="500" placeholder="https://maps.app.goo.gl/…" value="${esc(c.mapa)}"></label>
      <label class="f">Horario<input name="horario" maxlength="100" value="${esc(c.horario)}"></label>
      <label class="f">Mensaje en Contáctanos<input name="mensajeContacto" maxlength="140" value="${esc(c.mensajeContacto || '')}"></label>
    </div>
    <button class="btn">Guardar cambios</button></form>`;
  wirePickers(body);
  $('#tf').onsubmit = async e => {
    e.preventDefault(); const f = e.target;
    const logo = f.logo.value === DEFAULT_LOGO ? '' : f.logo.value;
    await guardar('config', null, { logo, nombre: f.nombre.value.trim(), lema: f.lema.value.trim(), telefono: f.telefono.value.trim(), whatsapp: f.whatsapp.value.trim(), direccion: f.direccion.value.trim(), mapa: f.mapa.value.trim(), horario: f.horario.value.trim(), mensajeContacto: f.mensajeContacto.value.trim() });
  };
}

/* ---------- Conócenos ---------- */
function admConocenos(body) {
  body.innerHTML = `<p class="hint" style="margin:0 0 12px">Información y publicidad que tus clientes ven al tocar el logotipo → Conócenos.</p>
    <button class="btn" id="newPost" style="margin-bottom:12px">+ Nueva publicación</button>
    ${S.conocenos.map(p => `<div class="list-item"><div class="th">${p.img ? `<img src="${esc(p.img)}" alt="">` : '💛'}</div>
      <div class="in"><b>${esc(p.titulo || '(sin título)')}</b><small>${esc((p.texto || '').slice(0, 60))}</small></div>
      <button class="btn sm sec" data-post="${esc(p.id)}">Editar</button></div>`).join('') || `<div class="empty"><b>💛</b>Sin publicaciones</div>`}`;
  body.onclick = e => {
    const n = e.target.closest('#newPost'), b = e.target.closest('[data-post]');
    if (!n && !b) return;
    const p = b ? S.conocenos.find(x => x.id === b.dataset.post) : { id: uid(), titulo: '', texto: '', img: '', orden: S.conocenos.length + 1 };
    const m = modal(`<h3>${b ? 'Editar publicación' : 'Nueva publicación'}</h3><form id="cf">
      ${imgPicker('img', p.img)}
      <label class="f">Título<input name="titulo" maxlength="80" value="${esc(p.titulo)}"></label>
      <label class="f">Texto<textarea name="texto" maxlength="1500">${esc(p.texto)}</textarea></label>
      <label class="f">Orden<input name="orden" type="number" value="${p.orden ?? ''}"></label>
      <button class="btn">Guardar</button>
      ${b ? `<button type="button" class="btn danger" id="dc" style="margin-top:8px">Eliminar</button>` : ''}</form>`);
    wirePickers(m);
    $('#cf', m).onsubmit = async ev => { ev.preventDefault(); const f = ev.target; if (!f.titulo.value.trim() && !f.texto.value.trim() && !f.img.value) return toast('Agrega título, texto o imagen'); if (await guardar('conocenos', p.id, { titulo: f.titulo.value.trim(), texto: f.texto.value.trim(), img: f.img.value, orden: f.orden.value === '' ? 999 : +f.orden.value })) { m.close(); refreshAdminIfOpen(); } };
    const d = $('#dc', m); if (d) d.onclick = async () => { if (await borrar('conocenos', p.id, 'esta publicación')) { m.close(); refreshAdminIfOpen(); } };
  };
}

/* ---------- Seguridad ---------- */
function admSeguridad(body) {
  body.innerHTML = `<div class="panel"><h4>🔒 Cambiar contraseña</h4><form id="sf">
      <label class="f">Contraseña actual<input name="a" type="password" required autocomplete="current-password"></label>
      <label class="f">Nueva contraseña<input name="n" type="password" required minlength="6" autocomplete="new-password"></label>
      <label class="f">Repite la nueva contraseña<input name="r" type="password" required minlength="6" autocomplete="new-password"></label>
      <button class="btn">Actualizar contraseña</button></form></div>
    <div class="panel"><h4>Estado</h4>
      <p style="margin:0">Modo: <b>${B.mode === 'firebase' ? 'En línea (Firebase)' : 'Demo (solo este dispositivo)'}</b></p>
      ${B.mode === 'local' ? '<p class="hint" style="margin-top:8px">Contraseña inicial del modo demo: Bien385tar</p>' : `<p class="hint" style="margin-top:8px">Usuario: ${esc(CFG.ADMIN_EMAIL)}</p>`}
      <p style="margin:6px 0 0">Pedidos pendientes de envío en este dispositivo: <b>${outbox().length}</b></p></div>`;
  $('#sf').onsubmit = async e => {
    e.preventDefault(); const f = e.target;
    if (f.n.value.length < 6) return toast('Usa al menos 6 caracteres');
    if (f.n.value !== f.r.value) return toast('Las contraseñas no coinciden');
    try { await B.changePass(f.a.value, f.n.value); toast('Contraseña actualizada 🔒'); f.reset(); }
    catch (err) { toast(err.message || 'No se pudo cambiar'); }
  };
}

/* =====================================================================
   ARRANQUE
   ===================================================================== */
let connecting = false;
async function connect() {
  if (B || connecting) return;
  connecting = true;
  try {
    if (USE_FIREBASE) { await Fire.init(); B = Fire; }
    else { await Local.init(); B = Local; }
    B.subscribeCatalog(d => { applyCatalog(d); refreshAdminIfOpen(); });
    flushOutbox();
  } catch (e) {
    console.warn('Sin conexión con el servidor; se reintentará', e);
  } finally { connecting = false; }
}

/* ---------- pantalla de inicio ---------- */
const SPLASH_MS = 3400; // dos vueltas de la estrella fugaz
const splashRemaining = () => { const el = document.getElementById('splash'); if (!el || el.classList.contains('out')) return 0; return Math.max(0, SPLASH_MS - (Date.now() - (window.__splashT0 || Date.now()))); };
function hideSplash() {
  const el = document.getElementById('splash'); if (!el) return;
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 700); }, splashRemaining());
}

(function boot() {
  hideSplash();
  renderNet(); renderPending(); renderCartCount();
  const cache = LS.get('tb_cache', null);
  if (cache) applyCatalog(cache);
  else if (!USE_FIREBASE) applyCatalog(LS.get('tb_db', null) || DEFAULTS);
  else render();
  connect();
  if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(e => console.warn(e)));
})();
