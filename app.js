'use strict';

// Utilidades simples de UI
function toast(msg, timeout = 2400) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), timeout);
}

function $(sel) { return document.querySelector(sel); }
function $all(sel) { return Array.from(document.querySelectorAll(sel)); }

// Estado global simple
const state = {
  selectedId: null,
  map: null,
  marker: null,
  unsub: null,
  puntos: [],
};

// Inicio
window.addEventListener('DOMContentLoaded', async () => {
  const cfg = window.APP_CONFIG;
  const env = $('#env-status');
  if (!cfg) {
    env.textContent = 'Config no encontrada. Copia config.sample.js a config.js y completa los datos.';
    env.style.color = '#fbbf24';
    return;
  }
  env.innerHTML = `API: <b>${cfg.API_BASE_URL}</b> — Proyecto: <b>${cfg.FIREBASE_CONFIG?.projectId || 'sin-config'}</b>`;

  // Inicializar Firebase
  firebase.initializeApp(cfg.FIREBASE_CONFIG);
  const auth = firebase.auth();
  const db = firebase.firestore();

  // Auth UI
  const loginModal = $('#loginModal');
  const loginForm = $('#loginForm');
  const loginError = $('#loginError');
  const btnLogout = $('#btnLogout');

  // Verificar sesión
  auth.onAuthStateChanged((user) => {
    if (user) {
      loginModal.classList.remove('show');
      btnLogout.style.display = 'block';
      // Conectar UI
      setupMap();
      bindUI(db);
      subscribePuntos(db);
    } else {
      loginModal.classList.add('show');
      btnLogout.style.display = 'none';
    }
  });

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = $('#emailLogin').value.trim();
    const password = $('#passwordLogin').value;
    loginError.textContent = '';
    try {
      await auth.signInWithEmailAndPassword(email, password);
    } catch (error) {
      console.error(error);
      loginError.textContent = error.message || 'Error al iniciar sesión';
    }
  });

  btnLogout.addEventListener('click', async () => {
    await auth.signOut();
    toast('Sesión cerrada');
  });
});

function bindUI(db) {
  $('#btnNuevo').addEventListener('click', () => {
    selectRow(null);
    fillForm({ activo: true });
  });

  $('#btnEliminar').addEventListener('click', async () => {
    const id = state.selectedId;
    if (!id) { toast('Selecciona un punto para eliminar'); return; }
    const ok = confirm('¿Seguro que deseas eliminar este punto? Esta acción no se puede deshacer.');
    if (!ok) return;
    try {
      await db.collection('puntos_interes').doc(id).delete();
      toast('Punto eliminado');
      selectRow(null);
      fillForm({ activo: true });
    } catch (e) {
      console.error(e);
      toast('Error al eliminar');
    }
  });

  $('#formPunto').addEventListener('submit', async (e) => {
    e.preventDefault();
    const { data, error } = readForm();
    if (error) { toast(error); return; }

    try {
      const id = $('#puntoId').value.trim();
      if (id) {
        // Al actualizar, preservar imagenUrl e imagenPublicId existentes
        const docActual = await db.collection('puntos_interes').doc(id).get();
        if (docActual.exists) {
          const dataActual = docActual.data();
          if (dataActual.imagenUrl) data.imagenUrl = dataActual.imagenUrl;
          if (dataActual.imagenPublicId) data.imagenPublicId = dataActual.imagenPublicId;
        }
        await db.collection('puntos_interes').doc(id).set(data, { merge: true });
        toast('Actualizado');
      } else {
        const ref = await db.collection('puntos_interes').add({
          ...data,
          creadoEn: new Date().toISOString(),
        });
        $('#puntoId').value = ref.id;
        state.selectedId = ref.id;
        toast('Creado - Ahora puedes subir una imagen');
      }
      // refrescar previa imagenURL por si cambió externamente
      await reloadSelected(db);
    } catch (e) {
      console.error(e);
      toast('Error al guardar');
    }
  });

  $('#btnCancelar').addEventListener('click', () => {
    selectRow(null);
    fillForm({ activo: true });
  });

  $('#btnSubirImagen').addEventListener('click', async () => {
    const id = $('#puntoId').value.trim();
    if (!id) { toast('Guarda primero para obtener un ID'); return; }
    const file = $('#inputImagen').files?.[0];
    if (!file) { toast('Selecciona una imagen'); return; }

    try {
      const form = new FormData();
      form.append('imagen', file);
      const base = window.APP_CONFIG.API_BASE_URL.replace(/\/$/, '');
      const res = await fetch(`${base}/api/puntos-interes/${encodeURIComponent(id)}/imagen`, {
        method: 'POST',
        body: form,
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j?.error || `HTTP ${res.status}`);
      }
      const out = await res.json();
      toast(out.mensaje || 'Imagen subida');
      await reloadSelected(db);
    } catch (e) {
      console.error(e);
      toast('Error al subir imagen');
    }
  });

  // Inputs que afectan el mapa
  $('#latitud').addEventListener('change', syncMarkerFromInputs);
  $('#longitud').addEventListener('change', syncMarkerFromInputs);
}

function subscribePuntos(db) {
  if (state.unsub) state.unsub();
  const tbody = $('#tbodyPuntos');
  state.unsub = db.collection('puntos_interes').orderBy('nombre').onSnapshot((snap) => {
    state.puntos = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    // Render
    tbody.innerHTML = '';
    state.puntos.forEach((p) => {
      const tr = document.createElement('tr');
      tr.dataset.id = p.id;
      tr.innerHTML = `
        <td>${esc(p.nombre || '')}</td>
        <td>${esc(p.categoria || '')}</td>
        <td>${p.activo ? 'Sí' : 'No'}</td>
        <td>${fmtNum(p.latitud)}</td>
        <td>${fmtNum(p.longitud)}</td>`;
      tr.addEventListener('click', () => {
        selectRow(p.id);
        fillForm(p);
      });
      tbody.appendChild(tr);
    });
    $('#totalCount').textContent = `${state.puntos.length} puntos`;
  }, (err) => {
    console.error(err);
    toast('Error cargando lista');
  });
}

function readForm() {
  const nombre = $('#nombre').value.trim();
  const descripcion = $('#descripcion').value.trim();
  const categoria = $('#categoria').value.trim();
  const lat = parseFloat($('#latitud').value);
  const lng = parseFloat($('#longitud').value);
  const activo = $('#activo').checked;

  if (!nombre) return { error: 'El nombre es requerido' };
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return { error: 'Latitud y longitud válidas son requeridas' };

  const data = {
    nombre,
    descripcion: descripcion || null,
    categoria: categoria || null,
    latitud: lat,
    longitud: lng,
    activo: Boolean(activo),
    imagenUrl: null,  // Campo para URL de Cloudinary
    imagenPublicId: null,  // Campo para public_id de Cloudinary
    actualizadoEn: new Date().toISOString(),
  };
  return { data };
}

function fillForm(p) {
  const punto = p || {};
  $('#puntoId').value = punto.id || '';
  $('#nombre').value = punto.nombre || '';
  $('#descripcion').value = punto.descripcion || '';
  $('#categoria').value = punto.categoria || '';
  $('#latitud').value = punto.latitud ?? '';
  $('#longitud').value = punto.longitud ?? '';
  $('#activo').checked = punto.activo !== false;

  const url = punto.imagenUrl || '';
  $('#imagenPreview').src = url || '';
  $('#imagenUrlText').textContent = url || 'Sin imagen';
  $('#inputImagen').value = '';

  // Sin ID => nuevo, colocar marcador en centro por defecto
  if (!punto.id) {
    setMarker(5.0220, -74.0020); // Centro aproximado Cundinamarca
  } else {
    const lat = Number(punto.latitud);
    const lng = Number(punto.longitud);
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      setMarker(lat, lng);
    }
  }
  highlightSelectedRow();
}

async function reloadSelected(db) {
  const id = state.selectedId || $('#puntoId').value.trim();
  if (!id) return;
  const d = await db.collection('puntos_interes').doc(id).get();
  if (d.exists) fillForm({ id: d.id, ...d.data() });
}

function setupMap() {
  const mapEl = document.getElementById('map');
  const map = L.map(mapEl, { center: [5.0220, -74.0020], zoom: 12 });
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors'
  }).addTo(map);
  const marker = L.marker([5.0220, -74.0020], { draggable: true }).addTo(map);

  marker.on('dragend', () => {
    const pos = marker.getLatLng();
    $('#latitud').value = pos.lat.toFixed(6);
    $('#longitud').value = pos.lng.toFixed(6);
  });

  map.on('click', (e) => {
    setMarker(e.latlng.lat, e.latlng.lng);
  });

  state.map = map;
  state.marker = marker;
}

function setMarker(lat, lng) {
  if (!state.map || !state.marker) return;
  state.marker.setLatLng([lat, lng]);
  state.map.setView([lat, lng], Math.max(state.map.getZoom(), 14));
  $('#latitud').value = lat.toFixed(6);
  $('#longitud').value = lng.toFixed(6);
}

function syncMarkerFromInputs() {
  const lat = parseFloat($('#latitud').value);
  const lng = parseFloat($('#longitud').value);
  if (Number.isFinite(lat) && Number.isFinite(lng)) setMarker(lat, lng);
}

function selectRow(id) { state.selectedId = id; highlightSelectedRow(); }
function highlightSelectedRow() {
  $all('#tbodyPuntos tr').forEach(tr => {
    tr.classList.toggle('selected', tr.dataset.id === state.selectedId);
  });
}

function esc(s) { return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','\'':'&#39;'}[c])); }
function fmtNum(n) { const v = Number(n); return Number.isFinite(v) ? v.toFixed(5) : ''; }
