// ════════════════════════════════════════════════════════
// PANEL: ubicación de la casa en el mapa (agregar y editar propiedad)
// Lo carga index.html solo cuando se abre el panel de admin; la página pública no lo baja.
// ════════════════════════════════════════════════════════
window.PanelUbicacion = { iniciar({ db, fs, propiedades, esc, toast, cargarMapa }) {
const { collection, doc, getDoc, setDoc, deleteDoc, updateDoc } = fs;
let allProps = propiedades();
const actualizar = () => { allProps = propiedades(); };
// ─── Ubicación en el mapa (agregar y editar propiedad) ───
// En `properties` solo va el punto público: exacto si se marca "Mostrar ubicación exacta" o, si no, el centro
// de la zona ya desplazado 300 a 600 m. El punto real de las casas aproximadas va en `ubicacionesPrivadas`,
// que solo el admin puede leer (firestore.rules).
const privadasCol = collection(db, 'ubicacionesPrivadas');
function zonasExistentes(excepto) {
  actualizar();
  const zonas = new Map();
  for (const p of allProps) {
    if (p.id === excepto || p.ubicacionExacta || !p.zonaId || typeof p.lat !== 'number') continue;
    const z = zonas.get(p.zonaId) || { id: p.zonaId, lat: p.lat, lng: p.lng, municipio: p.municipio, casas: [] };
    z.casas.push(p.tituloMapa || p.title);
    zonas.set(p.zonaId, z);
  }
  return [...zonas.values()];
}
function bloqueUbicacion(el) {
  el.innerHTML = `
    <label>Ubicación en el mapa</label>
    <div class="au-mapa"><div class="pm-cargando">Cargando mapa…</div></div>
    <div class="au-fila">
      <label class="au-interruptor"><input type="checkbox" data-exacta> Mostrar ubicación exacta</label>
      <span class="au-estado" data-estado>Toca el mapa para poner el punto.</span>
    </div>
    <div class="au-fila" data-fila-zona>
      <span>Zona</span>
      <select data-zona></select>
    </div>
    <div class="au-fila"><span>Título en el mapa</span><input type="text" data-titulo placeholder="ej. Casa de 3 recámaras, Tlajomulco (sin el nombre del fraccionamiento)"></div>
    <div class="au-razones">
      <span style="font-size:.85rem;color:var(--text-muted)">¿Por qué esta ubicación? (3 razones cortas)</span>
      <input type="text" data-razon placeholder="ej. Bodega Aurrerá en la zona">
      <input type="text" data-razon placeholder="ej. 2 primarias y 1 secundaria en la zona">
      <input type="text" data-razon placeholder="ej. Salida rápida a la Av. Adolf B. Horn">
    </div>
    <div class="au-revisar"><button type="button" data-revisar>Marcar como revisadas</button><span class="au-estado" data-estado-razones></span></div>`;
  const q = s => el.querySelector(s);
  const st = { punto: null, revisadas: false, publico: null, selector: null, cargado: false };
  const estado = t => { q('[data-estado]').textContent = t; };
  const pintarRevisadas = () => {
    q('[data-revisar]').disabled = st.revisadas;
    q('[data-estado-razones]').textContent = st.revisadas ? '✓ Revisadas: ya no sale la etiqueta "Borrador"' : 'En borrador: en el mapa sale la etiqueta "Borrador"';
  };
  const pintarZonas = (excepto, elegida) => {
    q('[data-zona]').innerHTML = '<option value="">Zona nueva para esta casa</option>' + zonasExistentes(excepto).map(z =>
      `<option value="${esc(z.id)}"${z.id === elegida ? ' selected' : ''}>Misma zona que: ${esc(z.casas.slice(0, 2).join(' / '))}${z.casas.length > 2 ? ` y ${z.casas.length - 2} más` : ''}${z.municipio ? ' (' + esc(z.municipio) + ')' : ''}</option>`).join('');
  };
  const pintarExacta = () => { q('[data-fila-zona]').style.display = q('[data-exacta]').checked ? 'none' : ''; };
  q('[data-exacta]').addEventListener('change', pintarExacta);
  q('[data-revisar]').addEventListener('click', () => { st.revisadas = true; pintarRevisadas(); });
  el.querySelectorAll('[data-razon]').forEach(i => i.addEventListener('input', () => { st.revisadas = false; pintarRevisadas(); }));
  q('[data-zona]').addEventListener('change', () => {
    const z = zonasExistentes().find(z => z.id === q('[data-zona]').value);
    if (z && st.selector && !st.punto) st.selector.mapa.jumpTo({ center: [z.lng, z.lat], zoom: 13.5 });
  });
  async function asegurarMapa() {
    if (st.cargado) return;
    st.cargado = true;
    try {
      await cargarMapa();
      st.selector = window.MapaCasas.selectorUbicacion(q('.au-mapa'), { punto: st.punto, alCambiar: p => { st.punto = p; estado(`Punto: ${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}`); } });
    } catch (e) { st.cargado = false; q('.au-mapa').innerHTML = '<div class="pm-cargando">No se pudo cargar el mapa.</div>'; }
  }
  const api = {
    st, q,
    reiniciar() {
      st.punto = null; st.revisadas = false; st.publico = null;
      q('[data-exacta]').checked = false; q('[data-titulo]').value = '';
      el.querySelectorAll('[data-razon]').forEach(i => i.value = '');
      pintarZonas(null, ''); pintarExacta(); pintarRevisadas();
      estado('Toca el mapa para poner el punto.');
      asegurarMapa().then(() => st.selector && st.selector.mapa.fitBounds([[-103.56, 20.45], [-103.2, 20.86]], { duration: 0 }));
    },
    async cargarDe(p) {
      api.reiniciar();
      st.id = p.id;
      q('[data-exacta]').checked = !!p.ubicacionExacta;
      q('[data-titulo]').value = p.tituloMapa || '';
      const rz = Array.isArray(p.razones) ? p.razones : [];
      el.querySelectorAll('[data-razon]').forEach((i, n) => i.value = rz[n] || '');
      st.revisadas = !!p.razonesRevisadas;
      pintarZonas(p.id, p.zonaId || '');
      pintarExacta(); pintarRevisadas();
      if (typeof p.lat === 'number') st.publico = { lat: p.lat, lng: p.lng };
      await asegurarMapa();
      if (p.ubicacionExacta && st.publico) { st.punto = st.publico; estado('Punto exacto guardado.'); }
      else if (typeof p.lat === 'number') {
        // El punto real está en la colección privada
        try {
          const snap = await getDoc(doc(privadasCol, p.id));
          if (snap.exists()) { const d = snap.data(); st.punto = { lat: d.lat, lng: d.lng }; estado('Punto real (privado). En la página sale como zona aproximada.'); }
          else estado('Sin punto real guardado. Toca el mapa para ponerlo.');
        } catch (e) { estado('No se pudo leer el punto real (revisa las reglas de Firestore).'); }
      } else estado('Esta casa aún no tiene ubicación. Toca el mapa para ponerla.');
      if (st.selector && (st.punto || st.publico)) st.selector.setPunto(st.punto || st.publico);
    },
  };
  pintarZonas(null, ''); pintarExacta(); pintarRevisadas();
  return api;
}
async function guardarUbicacion(id, b) {
  const st = b.st, q = b.q;
  const razones = [...document.querySelectorAll(`#${q('[data-razon]').closest('.admin-ubicacion').id} [data-razon]`)].map(i => i.value.trim()).filter(Boolean);
  const datos = { razones, razonesRevisadas: st.revisadas && razones.length > 0, tituloMapa: q('[data-titulo]').value.trim() };
  const exacta = q('[data-exacta]').checked;
  const zonaElegida = exacta ? '' : q('[data-zona]').value;
  const zona = zonaElegida && zonasExistentes(id).find(z => z.id === zonaElegida);
  if (!st.punto && !zona) {
    // Sin punto: solo se guardan título y razones
    await updateDoc(doc(db, 'properties', id), datos);
    return;
  }
  if (exacta) {
    Object.assign(datos, { lat: st.punto.lat, lng: st.punto.lng, ubicacionExacta: true, zonaId: null, municipio: window.MapaCasas.municipioDe(st.punto) });
    await updateDoc(doc(db, 'properties', id), datos);
    try { await deleteDoc(doc(privadasCol, id)); } catch (e) { /* no había punto privado */ }
    return;
  }
  const zonaId = zona ? zona.id : (st.publico && st.id === id && allProps.find(p => p.id === id)?.zonaId) || 'z-' + Math.random().toString(36).slice(2, 8);
  const publico = zona ? { lat: zona.lat, lng: zona.lng } : window.MapaCasas.desplazar(st.punto, zonaId);
  // Primero el punto real (privado); si no se puede guardar, no se cambia la ubicación pública
  try {
    if (st.punto) await setDoc(doc(privadasCol, id), { lat: st.punto.lat, lng: st.punto.lng, zonaId, actualizado: new Date().toISOString() });
  } catch (e) {
    console.error(e);
    toast('No se pudo guardar el punto privado. Revisa las reglas de Firestore; la ubicación no cambió.');
    await updateDoc(doc(db, 'properties', id), datos);
    return;
  }
  Object.assign(datos, { lat: publico.lat, lng: publico.lng, ubicacionExacta: false, zonaId, municipio: window.MapaCasas.municipioDe(publico) || zona?.municipio || '' });
  await updateDoc(doc(db, 'properties', id), datos);
}


return {
  agregar: bloqueUbicacion(document.getElementById('a-ubic')),
  editar: bloqueUbicacion(document.getElementById('e-ubic')),
  guardar: guardarUbicacion,
};
} };
