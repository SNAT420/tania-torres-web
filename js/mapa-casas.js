// ════════════════════════════════════════════════════════
// MAPA DE CASAS
// Lo usan la página principal (vista Mapa y sección Ubicación del detalle), /mapa-casas y el panel.
// Se carga solo cuando hace falta: este archivo, MapLibre y los datos del mapa no bajan con la página.
//
// Ubicación de cada casa: campos de Firestore (lat, lng, ubicacionExacta, zonaId, municipio, tituloMapa,
// razones, razonesRevisadas) o, si la casa aún no los tiene, mapa/ubicaciones.json como respaldo.
// En las casas sin pin exacto la coordenada pública YA viene desplazada; aquí no se conoce la real.
// ════════════════════════════════════════════════════════
(() => {
if (window.MapaCasas) return;

const MAPLIBRE = 'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl';
const ESTILO = 'https://tiles.openfreemap.org/styles/dark';
const WA = '523322775288';
const ORO = '#c9a96e', ORO_CLARO = '#e4c98a';
const ZONA_KM = 1.5;     // "en la zona": a menos de 1.5 km del centro público (el círculo mide 1 km)
const ZOOM_LUGARES = 13; // los lugares de referencia aparecen de aquí para arriba

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const esCompu = matchMedia('(hover: hover) and (pointer: fine)').matches;

const ICONOS = {
  compras: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 8h14l-1 12H6z"/><path d="M9 8a3 3 0 0 1 6 0"/></svg>',
  salud: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  escuelas: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2 9 2 12 0v-5"/></svg>',
  transporte: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="3" width="12" height="13" rx="3"/><path d="M6 11h12M9 20l-2 2M15 20l2 2M9 16v.01M15 16v.01"/></svg>',
  avion: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 14 3 12l1-2 7 1 4-6h2l-2 7 5 1 1-2h1l-1 4 1 4h-1l-1-2-5 1 2 7h-2l-4-6z"/></svg>',
  centro: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 21V10l8-6 8 6v11"/><path d="M10 21v-6h4v6"/></svg>',
};
const ICO = {
  cama: '<svg viewBox="0 0 24 24" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 18V7M3 14h18v4M21 14v-3a3 3 0 0 0-3-3h-7v6"/><circle cx="7" cy="11" r="1.6"/></svg>',
  bano: '<svg viewBox="0 0 24 24" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h16v3a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4zM6 12V6a2 2 0 0 1 4 0"/></svg>',
  auto: '<svg viewBox="0 0 24 24" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 16V12l2-5h10l2 5v4M3 16h18v2H3zM7 12h10"/></svg>',
  medida: '<svg viewBox="0 0 24 24" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20 20 4M4 14v6h6M14 4h6v6"/></svg>',
  zona: '<svg viewBox="0 0 24 24" fill="none" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9" stroke-dasharray="3 3"/><circle cx="12" cy="12" r="2"/></svg>',
  calc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 11h2M12 11h2M8 15h2M12 15h2M16 11v4"/></svg>',
  wa: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.3a.5.5 0 0 0 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.2 2.2 2.2 0 0 0 .1-1.2c0-.1-.2-.2-.4-.3z"/></svg>',
  casa: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 21V10l8-6 8 6v11"/><path d="M10 21v-6h4v6"/></svg>',
  expandir: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>',
  izq: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2.4" stroke-linecap="round"><path d="m15 6-6 6 6 6"/></svg>',
  der: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2.4" stroke-linecap="round"><path d="m9 6 6 6-6 6"/></svg>',
};
const GRUPO = { plazas: 'compras', super: 'compras', salud: 'salud', escuelas: 'escuelas', escuela: 'escuelas', transporte: 'transporte' };
const NOMBRE_GRUPO = { compras: 'Súper y plazas', salud: 'Salud', escuelas: 'Escuelas', transporte: 'Transporte' };

// ── formato ──
const precioCorto = n => {
  if (!n) return 'Consultar';
  if (n >= 1e6) { const m = n / 1e6; return '$' + (m >= 10 ? Math.round(m) : (Math.round(m * 10) / 10)) + 'M'; }
  return '$' + Math.round(n / 1000) + 'K';
};
const precioLargo = (n, tipo) => n ? '$' + n.toLocaleString('es-MX') + (tipo === 'renta' ? ' al mes' : '') : 'Precio a consultar';
const banos = b => { if (!b) return ''; const e = Math.floor(b), m = b - e >= .5; return `${e}${m ? '½' : ''} ${e === 1 && !m ? 'baño' : 'baños'}`; };
const esVendida = p => /^\s*vendid[ao]/i.test(p.description || '') || p.status === 'vendida';
const esDepa = p => /departamento|depa\b/i.test(p.title || '');
const lista = a => a.length <= 1 ? (a[0] || '') : a.slice(0, -1).join(', ') + ' y ' + a.at(-1);
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
// Exacta: un decimal. Zona aproximada: medio km y nunca menos de 1 km (con distancias chicas se adivina la casa).
const fmtKm = (d, exacta) => {
  if (exacta) return (d < 10 ? d.toFixed(1) : Math.round(d)) + ' km';
  const r = Math.max(1, Math.round(d * 2) / 2);
  return 'unos ' + (Number.isInteger(r) ? r : r.toFixed(1)) + ' km';
};

// ── geometría ──
const rad = d => d * Math.PI / 180;
function km(a, b) {
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}
function puntoEnLinea(p, tramos) {
  let mejor = null; const kx = Math.cos(rad(p.lat));
  for (const t of tramos) for (let i = 0; i < t.length - 1; i++) {
    const [x1, y1] = t[i], [x2, y2] = t[i + 1];
    const dx = (x2 - x1) * kx, dy = y2 - y1, px = (p.lng - x1) * kx, py = p.lat - y1;
    const u = Math.max(0, Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy || 1e-12)));
    const q = { lng: x1 + u * (x2 - x1), lat: y1 + u * (y2 - y1) };
    const d = km(p, q);
    if (!mejor || d < mejor.d) mejor = { ...q, d };
  }
  return mejor;
}
function circulo(c, radioKm, n = 72) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * 2 * Math.PI;
    pts.push([c.lng + (radioKm / (111.32 * Math.cos(rad(c.lat)))) * Math.sin(a), c.lat + (radioKm / 110.574) * Math.cos(a)]);
  }
  return pts;
}
function tramoPeriferico(q) {
  const dy = q.lat - 20.665, dx = (q.lng + 103.355) * Math.cos(rad(20.665));
  return Math.abs(dy) > Math.abs(dx) ? (dy > 0 ? 'Periférico Norte' : 'Periférico Sur') : (dx > 0 ? 'Periférico Oriente' : 'Periférico Poniente');
}
// Centro desplazado 300 a 600 m en una dirección fija por semilla (la misma fórmula del script que armó los datos)
function fnv(s) { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function desplazar(p, semilla) {
  const rnd = mulberry(fnv(String(semilla)));
  const ang = rnd() * 2 * Math.PI, m = 300 + rnd() * 300;
  const r5 = n => Math.round(n * 1e5) / 1e5;
  return { lat: r5(p.lat + (m * Math.cos(ang)) / 111320), lng: r5(p.lng + (m * Math.sin(ang)) / (111320 * Math.cos(rad(p.lat)))) };
}
function dentro(p, anillo) {
  let s = false;
  for (let i = 0, j = anillo.length - 2; i < anillo.length; j = i, i += 2) {
    const xi = anillo[i], yi = anillo[i + 1], xj = anillo[j], yj = anillo[j + 1];
    if ((yi > p.lat) !== (yj > p.lat) && p.lng < (xj - xi) * (p.lat - yi) / (yj - yi) + xi) s = !s;
  }
  return s;
}

// ── carga perezosa ──
let D = null, cargando = null;
function cargarArchivo(tag, attrs) {
  return new Promise((ok, no) => { const el = document.createElement(tag); Object.assign(el, attrs); el.onload = ok; el.onerror = () => no(new Error('No cargó ' + (attrs.src || attrs.href))); document.head.appendChild(el); });
}
async function json(url, ms = 12000) {
  const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), ms);
  try { const r = await fetch(url, { signal: ctrl.signal }); if (!r.ok) throw new Error(r.status); return await r.json(); }
  finally { clearTimeout(t); }
}
function estiloMarca(style) {
  const set = (id, prop, val) => { const l = style.layers.find(x => x.id === id); if (l) { l.paint = l.paint || {}; l.paint[prop] = val; } };
  set('background', 'background-color', '#080810');
  set('water', 'fill-color', '#0e0e1b');
  set('waterway', 'line-color', '#0e0e1b');
  set('landuse_residential', 'fill-color', '#0c0c16');
  set('landcover_wood', 'fill-color', '#10111a');
  set('landuse_park', 'fill-color', '#10111a');
  set('building', 'fill-color', '#0b0b14');
  set('building', 'fill-outline-color', '#15151f');
  set('highway_minor', 'line-color', '#17171f');
  set('highway_major_casing', 'line-color', 'rgba(201,169,110,0.16)');
  set('highway_major_inner', 'line-color', '#111119');
  set('highway_major_subtle', 'line-color', 'rgba(201,169,110,0.12)');
  set('highway_motorway_casing', 'line-color', 'rgba(201,169,110,0.32)');
  set('highway_motorway_inner', 'line-color', '#1a1710');
  set('highway_motorway_subtle', 'line-color', 'rgba(201,169,110,0.18)');
  set('railway_transit', 'line-color', '#22222c');
  set('highway_name_other', 'text-color', '#56545a');
  set('highway_name_motorway', 'text-color', '#7d7464');
  for (const l of style.layers) if (/^place_/.test(l.id)) l.paint = { ...l.paint, 'text-color': '#6d6b72', 'text-halo-color': 'rgba(8,8,16,0.85)' };
  // Sin nombres de colonias ni fraccionamientos: junto a una zona aproximada delatarían dónde está la casa
  for (const l of style.layers) if (l.id === 'place_other' || l.id === 'place_suburb') l.layout = { ...l.layout, visibility: 'none' };
  const sinFracc = ['!', ['any', ...['fracc', 'residencial', 'coto', 'condominio'].map(t => ['in', t, ['downcase', ['coalesce', ['get', 'name'], '']]])]];
  for (const l of style.layers) if (/^place_/.test(l.id) && Array.isArray(l.filter) && l.filter[0] === 'all') l.filter = [...l.filter, sinFracc];
  // El estilo pide texturas (wood-pattern) que no vienen en el sprite
  for (const l of style.layers) if (l.paint && 'fill-pattern' in l.paint) delete l.paint['fill-pattern'];
  return style;
}
function cargar() {
  if (!cargando) cargando = (async () => {
    const css = [cargarArchivo('link', { rel: 'stylesheet', href: MAPLIBRE + '.css' }), cargarArchivo('link', { rel: 'stylesheet', href: '/css/mapa-casas.css' })];
    const js = window.maplibregl ? Promise.resolve() : cargarArchivo('script', { src: MAPLIBRE + '.js' });
    const [estilo, lugares, locales, zmg, ubic] = await Promise.all([
      json(ESTILO, 15000), json('/mapa/lugares.json'), json('/mapa/lugares-locales.json'), json('/mapa/zmg.json'), json('/mapa/ubicaciones.json'), js, ...css,
    ]);
    locales.lugares.forEach((l, i) => { l.id = 'l' + i; l.grupo = GRUPO[l.cat]; });
    lugares.puntos.forEach(l => { l.grupo = GRUPO[l.tipo]; });
    D = { estilo: estiloMarca(estilo), lugares, locales: locales.lugares, zmg, ubic,
      porId: new Map(ubic.casas.map(u => [u.id, u])), porSlug: new Map(ubic.casas.filter(u => u.slug).map(u => [u.slug, u])),
      vendidas: new Set(ubic.vendidas.flatMap(v => [v.id, v.slug])) };
    return D;
  })().catch(e => { cargando = null; throw e; });
  return cargando;
}

// ── ubicación de una casa ──
function municipioDe(p) {
  if (!D) return '';
  const m = D.zmg.zmg.find(z => z.anillos.some(a => dentro(p, a)));
  return m ? m.nombre : '';
}
function ubicacionDe(p) {
  if (!D || !p || esVendida(p) || D.vendidas.has(p.id) || (p.slug && D.vendidas.has(p.slug))) return null;
  let u;
  if (typeof p.lat === 'number' && typeof p.lng === 'number') {
    u = { lat: p.lat, lng: p.lng, ubicacionExacta: !!p.ubicacionExacta, zonaId: p.zonaId, municipio: p.municipio, tituloMapa: p.tituloMapa, razones: p.razones, razonesRevisadas: p.razonesRevisadas };
  } else {
    u = D.porId.get(p.id) || (p.slug && D.porSlug.get(p.slug));
    if (!u) return null;
  }
  const exacta = !!u.ubicacionExacta;
  const municipio = u.municipio || municipioDe(u);
  const generico = `${esDepa(p) ? 'Departamento' : 'Casa'}${p.beds ? ` de ${p.beds} ${p.beds === 1 ? 'recámara' : 'recámaras'}` : ''}${municipio ? ', ' + municipio : ''}`;
  return {
    lat: u.lat, lng: u.lng, exacta,
    zona: exacta ? 'casa-' + p.id : (u.zonaId || 'z-' + p.id),
    municipio,
    // En las aproximadas nunca se usa el título de la casa: suele traer el nombre del fraccionamiento
    titulo: u.tituloMapa || (exacta ? p.title : generico),
    razones: Array.isArray(u.razones) ? u.razones.filter(Boolean) : [],
    revisadas: !!u.razonesRevisadas,
  };
}

// Lugares cerca de una casa. Exacta: los más cercanos con distancia. Aproximada: lo que hay "en la zona"
// sin distancias, y solo lugares a más de 1.5 km con distancia redondeada.
function cercaDe(c, tipos) {
  const u = c.u, o = { lat: u.lat, lng: u.lng };
  const permite = g => !tipos || tipos.has(g);
  const cand = [];
  for (const l of D.lugares.puntos) if (permite(l.grupo)) cand.push({ id: 'p-' + l.id, nombre: l.nombre, grupo: l.grupo, lat: l.lat, lng: l.lng, d: km(o, l) });
  for (const l of D.locales) if (permite(l.grupo)) cand.push({ id: l.id, nombre: l.nombre, grupo: l.grupo, cat: l.cat, sub: l.sub, lat: l.lat, lng: l.lng, d: km(o, l), local: true });
  if (permite('transporte')) {
    const pe = puntoEnLinea(o, D.lugares.lineas[0].coords);
    cand.push({ nombre: tramoPeriferico(pe), grupo: 'transporte', via: true, ...pe });
    const via = D.lugares.vialidades.map(v => ({ nombre: v.nombre, grupo: 'transporte', via: true, ...puntoEnLinea(o, v.coords) })).sort((a, b) => a.d - b.d)[0];
    if (via) cand.push(via);
    const est = D.lugares.lineas[1].estaciones.map(e => ({ nombre: 'Línea 3, estación ' + e.nombre, grupo: 'transporte', lat: e.lat, lng: e.lng, d: km(o, e) })).sort((a, b) => a.d - b.d)[0];
    if (est && !cand.some(x => x.nombre === est.nombre)) cand.push(est);
  }
  cand.sort((a, b) => a.d - b.d);
  // Uno o dos por tipo y nada encimado (dos lugares a menos de 400 m se verían como una sola línea)
  const porGrupo = (arr, max, n) => { const cuenta = {}, sel = []; for (const x of arr) { const g = x.via ? 'via' : x.grupo; if ((cuenta[g] || 0) >= max || sel.some(s => km(s, x) < 0.4)) continue; cuenta[g] = (cuenta[g] || 0) + 1; sel.push(x); if (sel.length === n) break; } return sel; };
  if (u.exacta) {
    const sel = porGrupo(cand, 2, 5);
    return { enZona: '', enZonaIds: [], lista: sel.map(x => ({ ...x, txt: fmtKm(x.d, true) })) };
  }
  const zona = cand.filter(x => x.local && x.d <= ZONA_KM);
  const sup = [...new Set(zona.filter(x => x.cat === 'super').map(x => x.nombre))];
  const pri = zona.filter(x => x.cat === 'escuela' && /primaria/.test(x.sub)).length, sec = zona.filter(x => x.cat === 'escuela' && /secundaria/.test(x.sub)).length;
  const sal = [...new Set(zona.filter(x => x.cat === 'salud').map(x => x.nombre))];
  const tra = [...new Set(zona.filter(x => x.cat === 'transporte').map(x => x.nombre.replace(/, estación .*/, '')))];
  const partes = [...sup.slice(0, 2), pri && plural(pri, 'primaria', 'primarias'), sec && plural(sec, 'secundaria', 'secundarias'), ...sal.slice(0, 1), ...tra.slice(0, 1)].filter(Boolean);
  const lejos = porGrupo(cand.filter(x => x.d > ZONA_KM), 1, 4);
  return { enZona: partes.length ? lista(partes) : '', enZonaIds: zona.map(x => x.id), lista: lejos.map(x => ({ ...x, txt: fmtKm(x.d, false) })) };
}

function track(nombre, datos) {
  try { window.va && window.va('event', { name: nombre, data: datos }); } catch (e) { /* sin analytics no pasa nada */ }
}
function mensajeWA(c, origen) {
  const lugar = c.u.municipio ? ` en ${c.u.municipio}` : '';
  const que = esDepa(c) ? 'el departamento' : 'la casa';
  const fin = c.u.exacta ? 'me gustaría agendar una visita.' : 'me gustaría saber la ubicación exacta.';
  return `Hola Tania, vi en ${origen || 'el mapa de tu página'} ${que} de ${precioLargo(c.price, c.type)}${lugar} y ${fin}`;
}

// Imágenes para los íconos de los lugares locales (capa de símbolos)
function iconoImagen(svg, color) {
  return new Promise(ok => {
    const s = 44, img = new Image(s, s);
    const contenido = svg.replace('<svg ', `<svg width="22" height="22" x="11" y="11" color="${color}" `);
    img.onload = () => ok(img);
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}"><circle cx="22" cy="22" r="19" fill="#14141f" stroke="rgba(240,237,232,0.45)" stroke-width="2"/>${contenido}</svg>`);
  });
}
async function ponerIconos(mapa) {
  const pares = await Promise.all(['compras', 'salud', 'escuelas', 'transporte'].map(async g => [g, await iconoImagen(ICONOS[g], '#d6d3cc')]));
  for (const [g, img] of pares) if (!mapa.hasImage('ico-' + g)) mapa.addImage('ico-' + g, img, { pixelRatio: 2 });
}
function nuevoMapa(el, opciones) {
  const mapa = new maplibregl.Map({ container: el, style: structuredClone(D.estilo), attributionControl: false, dragRotate: false, pitchWithRotate: false, maxZoom: 16, minZoom: 8.5, ...opciones });
  mapa.touchZoomRotate.disableRotation();
  mapa.on('styleimagemissing', e => { if (!mapa.hasImage(e.id)) mapa.addImage(e.id, { width: 1, height: 1, data: new Uint8Array(4) }); });
  mapa.addControl(new maplibregl.AttributionControl({ compact: false }), 'bottom-right');
  return mapa;
}
function capaZonas(mapa) {
  mapa.addSource('zonas', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  mapa.addLayer({ id: 'zonas-relleno', type: 'fill', source: 'zonas', paint: { 'fill-color': ORO, 'fill-opacity': ['case', ['boolean', ['get', 'activa'], false], 0.2, 0.1] } });
  mapa.addLayer({ id: 'zonas-borde', type: 'line', source: 'zonas', paint: { 'line-color': ORO, 'line-opacity': ['case', ['boolean', ['get', 'activa'], false], 0.95, 0.55], 'line-width': 1.4, 'line-dasharray': [3, 2] } });
}
function capaLocales(mapa, visibleDesde) {
  mapa.addSource('locales', { type: 'geojson', data: { type: 'FeatureCollection', features: D.locales.map(l => ({ type: 'Feature', id: +l.id.slice(1), properties: { id: l.id, nombre: l.nombre, grupo: l.grupo }, geometry: { type: 'Point', coordinates: [l.lng, l.lat] } })) } });
  mapa.addLayer({ id: 'locales', type: 'symbol', source: 'locales', ...(visibleDesde ? { minzoom: visibleDesde } : {}),
    layout: { 'icon-image': ['concat', 'ico-', ['get', 'grupo']], 'icon-size': 1, 'icon-allow-overlap': true, 'text-field': ['step', ['zoom'], '', 14.5, ['get', 'nombre']], 'text-font': ['Noto Sans Regular'], 'text-size': 10.5, 'text-offset': [0, 1.3], 'text-anchor': 'top', 'text-optional': true, 'text-max-width': 9 },
    paint: { 'text-color': '#bdbab3', 'text-halo-color': '#080810', 'text-halo-width': 1.4 } });
}

// ════════════════════════════════════════════════════════
// MAPA COMPLETO
// ════════════════════════════════════════════════════════
function crear(root, op = {}) {
  const o = { origenWA: 'el mapa de tu página', vista: 'pagina', ...op };
  root.innerHTML = `<div class="mc">
    <div class="mc-mapa"></div>
    <div class="mc-capas" role="group" aria-label="Lugares de referencia">${Object.keys(NOMBRE_GRUPO).map(g => `<button type="button" class="mc-capa" data-grupo="${g}" aria-pressed="true">${ICONOS[g]}${NOMBRE_GRUPO[g]}</button>`).join('')}</div>
    <div class="mc-contador" hidden></div>
    <div class="mc-avance" aria-hidden="true"><img alt=""><div><b></b><span></span></div></div>
    <aside class="mc-tarjeta" aria-hidden="true" aria-label="Detalle de la casa">
      <span class="mc-asa"></span>
      <button type="button" class="mc-cerrar" aria-label="Cerrar"><svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
      <div class="mc-scroll"></div>
    </aside>
    <div class="mc-aviso"></div>
  </div>`;
  const R = root.querySelector('.mc'), $ = s => R.querySelector(s);
  const tarjeta = $('.mc-tarjeta');
  let casas = [], unidades = [], activa = null, resaltada = null, popupLista = null, grupos = [], listo = false, encuadreHecho = false;
  const filtros = { op: 'todas', min: 0, max: 99 };
  const tipos = new Set(Object.keys(NOMBRE_GRUPO));
  const marcadoresLugar = [];

  const forma = () => { const w = R.clientWidth; return w < 640 ? 'movil' : w < 900 ? 'angosto' : 'ancho'; };
  const aplicarForma = () => { R.classList.remove('movil', 'angosto', 'ancho'); R.classList.add(forma()); };
  aplicarForma();

  const mapa = nuevoMapa($('.mc-mapa'), { bounds: [[-103.56, 20.45], [-103.2, 20.86]] });
  if (!R.classList.contains('movil')) mapa.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-left');
  const ro = new ResizeObserver(() => { aplicarForma(); mapa.resize(); });
  ro.observe(R);

  mapa.on('load', async () => {
    const zmg = D.zmg, anillo = a => { const c = []; for (let i = 0; i < a.length; i += 2) c.push([a[i], a[i + 1]]); return c; };
    mapa.addSource('municipios', { type: 'geojson', data: { type: 'FeatureCollection', features: zmg.zmg.map(m => ({ type: 'Feature', properties: { nombre: m.nombre }, geometry: { type: 'Polygon', coordinates: m.anillos.map(anillo) } })) } });
    mapa.addSource('municipios-nom', { type: 'geojson', data: { type: 'FeatureCollection', features: zmg.zmg.map(m => ({ type: 'Feature', properties: { nombre: m.nombre.toUpperCase() }, geometry: { type: 'Point', coordinates: m.etiqueta } })) } });
    mapa.addLayer({ id: 'municipios-relleno', type: 'fill', source: 'municipios', paint: { 'fill-color': ORO, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 9, 0.035, 13, 0] } });
    mapa.addLayer({ id: 'municipios-borde', type: 'line', source: 'municipios', paint: { 'line-color': ORO, 'line-opacity': ['interpolate', ['linear'], ['zoom'], 9, 0.5, 14, 0.25], 'line-width': ['interpolate', ['linear'], ['zoom'], 9, 1, 14, 1.6] } });
    mapa.addLayer({ id: 'municipios-nombre', type: 'symbol', source: 'municipios-nom', maxzoom: 13,
      layout: { 'text-field': ['get', 'nombre'], 'text-font': ['Noto Sans Regular'], 'text-size': ['interpolate', ['linear'], ['zoom'], 9, 11, 12, 14], 'text-letter-spacing': 0.3 },
      paint: { 'text-color': ORO, 'text-opacity': ['interpolate', ['linear'], ['zoom'], 9, 0.75, 13, 0.3], 'text-halo-color': '#080810', 'text-halo-width': 1.4 } });
    for (const l of D.lugares.lineas) mapa.addSource('linea-' + l.id, { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'MultiLineString', coordinates: l.coords } } });
    mapa.addLayer({ id: 'periferico', type: 'line', source: 'linea-periferico', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#9a978f', 'line-opacity': 0.55, 'line-width': ['interpolate', ['linear'], ['zoom'], 9, 1.4, 14, 3] } });
    mapa.addLayer({ id: 'linea3', type: 'line', source: 'linea-linea-3', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#e8e5df', 'line-opacity': 0.7, 'line-width': ['interpolate', ['linear'], ['zoom'], 9, 1.4, 14, 3], 'line-dasharray': [2, 1.4] } });
    capaZonas(mapa);
    mapa.addSource('rutas', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    mapa.addLayer({ id: 'rutas', type: 'line', source: 'rutas', layout: { 'line-cap': 'round' }, paint: { 'line-color': ORO_CLARO, 'line-width': 1.6, 'line-opacity': 0.9, 'line-dasharray': [1, 2.2] } });
    await ponerIconos(mapa);
    capaLocales(mapa);
    mapa.addLayer({ id: 'rutas-km', type: 'symbol', source: 'rutas', layout: { 'symbol-placement': 'line-center', 'text-field': ['get', 'km'], 'text-font': ['Noto Sans Regular'], 'text-size': 11.5, 'text-allow-overlap': true, 'text-ignore-placement': true }, paint: { 'text-color': ORO_CLARO, 'text-halo-color': '#080810', 'text-halo-width': 2.2 } });
    for (const l of D.lugares.puntos) {
      const el = document.createElement('div');
      el.className = 'mc-lugar';
      const ico = l.id === 'aeropuerto' ? ICONOS.avion : l.id === 'centro' ? ICONOS.centro : ICONOS[l.grupo];
      el.innerHTML = `<span class="mc-lugar-ico">${ico}</span><span class="mc-lugar-nom">${esc(l.nombre)}</span>`;
      marcadoresLugar.push({ l, el, m: new maplibregl.Marker({ element: el, anchor: 'left', offset: [-12, 0] }).setLngLat([l.lng, l.lat]).addTo(mapa) });
    }
    listo = true;
    construir();
    if (o.alListo) o.alListo();
  });
  mapa.on('zoom', () => mostrarLugares());
  mapa.on('moveend', () => { if (listo) agrupar(); });
  mapa.on('click', e => { if (!e.originalEvent.target.closest('.mc-precio, .mc-grupo, .maplibregl-popup')) { cerrarLista(); cerrar(); } });

  R.querySelectorAll('.mc-capa').forEach(b => b.addEventListener('click', () => {
    const g = b.dataset.grupo, on = !tipos.has(g);
    on ? tipos.add(g) : tipos.delete(g);
    b.setAttribute('aria-pressed', on);
    if (activa) abrir(activa, { sinVuelo: true }); else mostrarLugares();
  }));

  // ── casas ──
  function construir() {
    if (!listo) return;
    for (const un of unidades) un.marker.remove();
    unidades = [];
    const porClave = new Map();
    for (const c of casas) {
      if (!porClave.has(c.u.zona)) porClave.set(c.u.zona, { clave: c.u.zona, exacta: c.u.exacta, lat: c.u.lat, lng: c.u.lng, casas: [] });
      porClave.get(c.u.zona).casas.push(c);
    }
    unidades = [...porClave.values()];
    for (const un of unidades) {
      un.casas.sort((a, b) => (a.price || 0) - (b.price || 0));
      const caja = document.createElement('div');
      const el = document.createElement('button');
      el.type = 'button';
      caja.appendChild(el);
      un.el = el;
      un.marker = new maplibregl.Marker({ element: caja, anchor: un.exacta ? 'bottom' : 'center', offset: un.exacta ? [0, -4] : [0, 0] }).setLngLat([un.lng, un.lat]).addTo(mapa);
      el.addEventListener('click', e => { e.stopPropagation(); const vis = un.casas.filter(c => c.visible); vis.length === 1 ? abrir(vis[0]) : abrirLista(un); });
      if (esCompu) {
        el.addEventListener('mouseenter', () => { const vis = un.casas.filter(c => c.visible); if (vis.length === 1) mostrarAvance(vis[0], el); if (o.alPasar) o.alPasar(vis.map(c => c.id)); });
        el.addEventListener('mouseleave', () => { ocultarAvance(); if (o.alPasar) o.alPasar([]); });
      }
    }
    aplicarFiltros();
    if (!encuadreHecho && unidades.length) {
      encuadreHecho = true;
      const pts = casas.map(c => [c.u.lng, c.u.lat]);
      const b = new maplibregl.LngLatBounds(pts[0], pts[0]); pts.forEach(p => b.extend(p));
      const m = forma() === 'movil';
      mapa.fitBounds(b, { padding: m ? { top: 70, bottom: 60, left: 40, right: 40 } : { top: 70, bottom: 60, left: 60, right: 60 }, maxZoom: 12, duration: 0 });
    }
  }
  function pintarUnidades() {
    for (const un of unidades) {
      const vis = un.casas.filter(c => c.visible);
      un.visible = vis.length > 0;
      un.marker.getElement().style.display = un.visible ? '' : 'none';
      if (!un.visible) continue;
      const tiene = activa && un.casas.includes(activa);
      const res = resaltada && un.casas.some(c => resaltada.includes(c.id));
      un.el.className = 'mc-precio' + (un.exacta ? ' exacta' : '') + (tiene ? ' activa' : activa ? ' atenuada' : '') + (res && !tiene ? ' resaltada' : '');
      if (vis.length === 1) {
        un.el.textContent = precioCorto(vis[0].price);
        un.el.setAttribute('aria-label', `${vis[0].u.titulo}, ${precioLargo(vis[0].price, vis[0].type)}`);
      } else {
        const min = Math.min(...vis.map(c => c.price || Infinity));
        un.el.innerHTML = tiene ? `${precioCorto(activa.price)}<i>· ${vis.length} casas</i>` : `${vis.length} casas<i>· desde ${precioCorto(min)}</i>`;
        un.el.setAttribute('aria-label', `${vis.length} casas en esta zona, desde ${precioLargo(min)}. Ver la lista`);
      }
    }
  }
  function agrupar() {
    for (const g of grupos) g.remove();
    grupos = [];
    pintarUnidades();
    const vis = unidades.filter(un => un.visible).map(un => ({ un, cs: un.casas.filter(c => c.visible), px: mapa.project([un.lng, un.lat]), w: un.el.offsetWidth || 60 }));
    const tapa = (a, b) => Math.abs(a.px.x - b.px.x) < (a.w + b.w) / 2 + 6 && Math.abs(a.px.y - b.px.y) < 36;
    const act = activa && vis.find(x => x.un.casas.includes(activa));
    const usados = new Set(), racimos = [];
    for (const x of vis) x.un.marker.getElement().style.visibility = '';
    if (act) for (const v of vis) if (v !== act && tapa(act, v)) { usados.add(v); v.un.marker.getElement().style.visibility = 'hidden'; }
    for (const a of vis) {
      if (usados.has(a)) continue;
      const r = [a]; usados.add(a);
      if (a !== act) for (const b of vis) { if (usados.has(b) || b === act) continue; if (tapa(a, b)) { r.push(b); usados.add(b); } }
      racimos.push(r);
    }
    for (const r of racimos) {
      if (r.length < 2) continue;
      for (const x of r) x.un.marker.getElement().style.visibility = 'hidden';
      const cs = r.flatMap(x => x.cs);
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'mc-grupo';
      const min = Math.min(...cs.map(c => c.price || Infinity));
      el.innerHTML = `<b>${cs.length}</b>desde ${precioCorto(min)}`;
      el.setAttribute('aria-label', `${cs.length} casas, desde ${precioLargo(min)}. Acercar`);
      const lng = cs.reduce((a, c) => a + c.u.lng, 0) / cs.length, lat = cs.reduce((a, c) => a + c.u.lat, 0) / cs.length;
      el.addEventListener('click', e => {
        e.stopPropagation();
        const b = new maplibregl.LngLatBounds();
        for (const c of cs) b.extend([c.u.lng, c.u.lat]);
        // Lo justo para separar las etiquetas; sin llegar a nivel de calle
        const cam = mapa.cameraForBounds(b, { padding: 90, maxZoom: 14.5 });
        mapa.flyTo({ center: cam ? cam.center : [lng, lat], zoom: Math.min(14.5, Math.max(mapa.getZoom() + 1.5, cam ? cam.zoom : 0)), duration: 700 });
      });
      grupos.push(new maplibregl.Marker({ element: el }).setLngLat([lng, lat]).addTo(mapa));
    }
  }
  function zonasGeo() {
    const vistas = new Map();
    for (const c of casas) if (!c.u.exacta && c.visible) {
      const f = vistas.get(c.u.zona) || { type: 'Feature', properties: { activa: false }, geometry: { type: 'Polygon', coordinates: [circulo(c.u, 1)] } };
      if (activa && activa.u.zona === c.u.zona) f.properties.activa = true;
      vistas.set(c.u.zona, f);
    }
    mapa.getSource('zonas').setData({ type: 'FeatureCollection', features: [...vistas.values()] });
  }
  // Lugares: al inicio solo casas. Aparecen con zoom cercano o al tocar una casa (entonces solo los suyos).
  function mostrarLugares() {
    if (!listo) return;
    const cerca = mapa.getZoom() >= ZOOM_LUGARES;
    const ids = activa ? new Set([...activa.cerca.lista.map(x => x.id), ...activa.cerca.enZonaIds].filter(Boolean)) : null;
    for (const x of marcadoresLugar) {
      const ver = tipos.has(x.l.grupo) && (ids ? ids.has('p-' + x.l.id) : cerca);
      x.m.getElement().style.display = ver ? '' : 'none';
      x.el.classList.toggle('cercano', !!ids && ids.has('p-' + x.l.id));
    }
    const grupoOk = ['in', ['get', 'grupo'], ['literal', [...tipos]]];
    if (ids) mapa.setFilter('locales', ['all', grupoOk, ['in', ['get', 'id'], ['literal', [...ids]]]]);
    else mapa.setFilter('locales', ['all', grupoOk, cerca ? true : false]);
    const trans = tipos.has('transporte') ? 'visible' : 'none';
    for (const id of ['periferico', 'linea3']) mapa.setLayoutProperty(id, 'visibility', trans);
    R.classList.toggle('con-lugares', cerca || !!activa);
  }
  function aplicarFiltros() {
    let n = 0;
    for (const c of casas) {
      const m = (c.price || 0) / 1e6;
      c.visible = (filtros.op === 'todas' || c.type === filtros.op) && m >= filtros.min && m < filtros.max;
      if (c.visible) n++;
    }
    cerrarLista();
    if (activa && !activa.visible) cerrar();
    if (!listo) return;
    zonasGeo();
    agrupar();
    mostrarLugares();
    const cont = $('.mc-contador');
    cont.hidden = false;
    cont.innerHTML = n ? `<b>${n}</b> ${n === 1 ? 'casa en el mapa' : 'casas en el mapa'}` : 'Sin casas con estos filtros';
  }

  // ── lista de una zona ──
  function abrirLista(un) {
    cerrarLista(); ocultarAvance();
    const vis = un.casas.filter(c => c.visible);
    const div = document.createElement('div');
    div.innerHTML = `<h4>${vis.length} casas en esta zona</h4>` + vis.map((c, i) => {
      const foto = (c.images || [])[0];
      const datos = [c.beds ? `${c.beds} rec.` : '', c.baths ? banos(c.baths) : ''].filter(Boolean).join(' · ');
      return `<button type="button" data-i="${i}">${foto ? `<img src="${esc(foto)}" alt="" loading="lazy">` : '<span class="sin-foto"></span>'}
        <span><b>${esc(precioLargo(c.price, c.type))}</b><small>${esc(c.u.titulo)}${datos ? '<br>' + esc(datos) : ''}</small></span></button>`;
    }).join('');
    div.querySelectorAll('button').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); cerrarLista(); abrir(vis[+b.dataset.i]); }));
    const movil = forma() === 'movil';
    if (movil) mapa.easeTo({ center: [un.lng, un.lat], offset: [0, -110], duration: 350 });
    popupLista = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 22, maxWidth: Math.min(290, R.clientWidth - 32) + 'px', className: 'mc-lista', focusAfterOpen: true, ...(movil ? { anchor: 'top' } : {}) })
      .setLngLat([un.lng, un.lat]).setDOMContent(div).addTo(mapa);
  }
  function cerrarLista() { if (popupLista) { popupLista.remove(); popupLista = null; } }

  // ── abrir una casa ──
  function abrir(c, { sinVuelo } = {}) {
    if (!listo) return;
    activa = c;
    ocultarAvance(); cerrarLista();
    c.cerca = cercaDe(c, tipos);
    agrupar();
    mapa.getSource('rutas').setData({ type: 'FeatureCollection', features: c.cerca.lista.map(l => ({ type: 'Feature', properties: { km: l.txt.replace('unos ', '~') }, geometry: { type: 'LineString', coordinates: [[c.u.lng, c.u.lat], [l.lng, l.lat]] } })) });
    zonasGeo();
    mostrarLugares();
    pintarTarjeta(c);
    if (!sinVuelo) encuadrar(c);
    if (o.alSeleccionar) o.alSeleccionar(c.id);
  }
  // La casa queda al centro de la parte del mapa que se ve: arriba del panel en celular, a la izquierda
  // de la tarjeta en compu. Los lugares se reflejan alrededor de la casa para que el encuadre quede
  // centrado en ella y aun así quepan las líneas.
  function encuadrar(c) {
    const f = forma(), W = R.clientWidth, H = R.clientHeight;
    const arriba = 56;
    const pad = f === 'movil' ? { top: arriba, bottom: Math.round(H * 0.45) + 20, left: 24, right: 24 }
      : f === 'angosto' ? { top: arriba, bottom: Math.min(H * 0.6, tarjeta.offsetHeight || 300) + 24, left: 36, right: 36 }
      : { top: arriba, bottom: 40, left: 40, right: 380 + 16 + 40 };
    const h = [c.u.lng, c.u.lat];
    const b = new maplibregl.LngLatBounds(h, h);
    for (const l of c.cerca.lista) { b.extend([l.lng, l.lat]); b.extend([2 * h[0] - l.lng, 2 * h[1] - l.lat]); }
    if (!c.u.exacta) { b.extend([h[0] + 0.016, h[1] + 0.015]); b.extend([h[0] - 0.016, h[1] - 0.015]); }
    const cam = mapa.cameraForBounds(b, { padding: pad, maxZoom: c.u.exacta ? 14 : 13.2 });
    if (W && H) mapa.flyTo({ center: h, zoom: cam ? Math.max(cam.zoom, 10) : 12.5, padding: pad, duration: 1000, essential: true });
  }
  function cerrar() {
    if (!activa) return;
    activa = null;
    tarjeta.classList.remove('abierta', 'completa');
    tarjeta.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('mc-con-tarjeta');
    // Quita el margen de la cámara sin mover lo que se ve
    mapa.jumpTo({ center: mapa.unproject([R.clientWidth / 2, R.clientHeight / 2]), padding: { top: 0, bottom: 0, left: 0, right: 0 } });
    mapa.getSource('rutas').setData({ type: 'FeatureCollection', features: [] });
    zonasGeo(); agrupar(); mostrarLugares();
    if (o.alSeleccionar) o.alSeleccionar(null);
  }

  function pintarTarjeta(c) {
    const u = c.u, fotos = (c.images || []).filter(Boolean);
    const precio = precioLargo(c.price, c.type);
    const wa = `https://wa.me/${WA}?text=${encodeURIComponent(mensajeWA(c, o.origenWA))}`;
    const datos = [
      c.beds ? `<span>${ICO.cama}${c.beds} ${c.beds === 1 ? 'recámara' : 'recámaras'}</span>` : '',
      c.baths ? `<span>${ICO.bano}${banos(c.baths)}</span>` : '',
      c.parking ? `<span>${ICO.auto}${c.parking} ${c.parking === 1 ? 'cochera' : 'cocheras'}</span>` : '',
      c.size ? `<span>${ICO.medida}${c.size} m²</span>` : '',
    ].join('');
    const cerca = c.cerca;
    const verCasa = o.urlVerCasa ? o.urlVerCasa(c.id) : `/?casa=${encodeURIComponent(c.id)}#propiedades`;
    const calc = c.type === 'venta' && c.price ? (o.urlCalculadora ? o.urlCalculadora(c.price, c.id) : `/?precio=${c.price}#creditos`) : '';
    tarjeta.querySelector('.mc-scroll').innerHTML = `
      <div class="mc-fotos">
        ${fotos.length ? `<div class="mc-fotos-pista">${fotos.map((f, i) => `<img src="${esc(f)}" alt="${esc(u.titulo)}, foto ${i + 1}" loading="${i ? 'lazy' : 'eager'}" decoding="async">`).join('')}</div>` : ''}
        ${fotos.length > 1 ? `<div class="mc-puntos">${fotos.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div>
          <button type="button" class="mc-flecha izq" aria-label="Foto anterior">${ICO.izq}</button><button type="button" class="mc-flecha der" aria-label="Foto siguiente">${ICO.der}</button>` : ''}
        <span class="mc-badge">${c.type === 'renta' ? 'En renta' : 'En venta'}</span>
      </div>
      <div class="mc-cuerpo">
        <div class="mc-t-precio">${esc(precio)}</div>
        <h2 class="mc-t-titulo">${esc(u.titulo)}</h2>
        ${datos ? `<div class="mc-datos">${datos}</div>` : ''}
        ${calc ? `<a class="mc-calc" data-accion="calc" href="${esc(calc)}">${ICO.calc}Calcula tu mensualidad</a>` : ''}
        <button type="button" class="mc-mas" data-accion="expandir">Desliza hacia arriba para ver más</button>
        ${u.exacta ? '' : `<div class="mc-zona">${ICO.zona}<span>El círculo marca una zona aproximada de 1 km${u.municipio ? ' en ' + esc(u.municipio) : ''}. Pregúntame la ubicación exacta y te la comparto.</span></div>`}
        ${u.razones.length ? `<div class="mc-seccion"><h3>¿Por qué esta ubicación?${u.revisadas ? '' : '<span class="mc-borrador" title="Texto en borrador, falta que Tania lo confirme">Borrador</span>'}</h3>
          <ul class="mc-razones">${u.razones.map(r => `<li>${esc(r)}</li>`).join('')}</ul></div>` : ''}
        <div class="mc-seccion"><h3>Cerca de aquí</h3>
          ${cerca.enZona ? `<p class="mc-enzona"><b>En la zona:</b> ${esc(cerca.enZona)}</p>` : ''}
          <ul class="mc-cerca">${cerca.lista.map(l => `<li><span>${esc(l.nombre)}</span><b>${l.txt}</b></li>`).join('')}</ul></div>
        <div class="mc-botones">
          <a class="mc-btn mc-btn-oro" data-accion="wa" href="${wa}" target="_blank" rel="noopener">${ICO.wa}${u.exacta ? 'Agendar visita por WhatsApp' : 'Pregúntame la ubicación exacta'}</a>
          <a class="mc-btn mc-btn-linea" data-accion="ver" href="${esc(verCasa)}">${ICO.casa}Ver casa</a>
        </div>
      </div>`;
    tarjeta.querySelector('.mc-scroll').scrollTop = 0;
    tarjeta.classList.remove('completa');
    tarjeta.classList.add('abierta');
    tarjeta.setAttribute('aria-hidden', 'false');
    document.body.classList.add('mc-con-tarjeta');
    fotosCarrusel(tarjeta.querySelector('.mc-fotos'));
  }
  // Botones de la tarjeta: se cuentan en Vercel Analytics y, si la página lo pide, se manejan ahí mismo
  tarjeta.addEventListener('click', e => {
    const a = e.target.closest('[data-accion]');
    if (!a || !activa) return;
    const datos = { casa: activa.id, vista: o.vista };
    if (a.dataset.accion === 'wa') track('Mapa: WhatsApp', datos);
    if (a.dataset.accion === 'ver') { track('Mapa: Ver casa', datos); if (o.alVerCasa) { e.preventDefault(); o.alVerCasa(activa.id); } }
    if (a.dataset.accion === 'calc') { track('Mapa: Calcula tu mensualidad', datos); if (o.alCalcular) { e.preventDefault(); o.alCalcular(activa.price, activa.id); } }
  });
  $('.mc-cerrar').addEventListener('click', cerrar);

  // Panel de celular: a media altura se arrastra hacia arriba para verlo completo; hacia abajo baja a
  // media altura y, desde ahí, se cierra. Ya completo, el contenido se desliza normal.
  (() => {
    const sc = () => tarjeta.querySelector('.mc-scroll');
    let y0 = null, dy = 0, h0 = 0;
    const completa = on => tarjeta.classList.toggle('completa', on);
    tarjeta.addEventListener('click', e => { if (e.target.closest('[data-accion="expandir"], .mc-asa')) completa(!tarjeta.classList.contains('completa')); });
    tarjeta.addEventListener('touchstart', e => {
      if (forma() !== 'movil' || e.target.closest('a, .mc-cerrar, .mc-fotos')) return;
      if (tarjeta.classList.contains('completa') && sc().scrollTop > 0) return;
      y0 = e.touches[0].clientY; dy = 0; h0 = tarjeta.getBoundingClientRect().height;
    }, { passive: true });
    tarjeta.addEventListener('touchmove', e => {
      if (y0 == null) return;
      dy = e.touches[0].clientY - y0;
      if (tarjeta.classList.contains('completa') && dy < 0) { y0 = null; return; }
      tarjeta.classList.add('arrastrando');
      tarjeta.style.height = Math.max(120, Math.min(R.clientHeight * 0.94, h0 - dy)) + 'px';
    }, { passive: true });
    tarjeta.addEventListener('touchend', () => {
      if (y0 == null) return;
      tarjeta.classList.remove('arrastrando');
      tarjeta.style.height = '';
      const estaba = tarjeta.classList.contains('completa');
      if (dy < -40) completa(true);
      else if (dy > 70) estaba ? completa(false) : cerrar();
      y0 = null;
    });
  })();

  // ── avance en compu ──
  function mostrarAvance(c, el) {
    if (activa === c) return;
    const a = $('.mc-avance'), r = el.getBoundingClientRect(), base = R.getBoundingClientRect();
    const img = a.querySelector('img'), foto = (c.images || [])[0];
    img.style.display = foto ? 'block' : 'none';
    if (foto) img.src = foto;
    a.querySelector('b').textContent = precioLargo(c.price, c.type);
    a.querySelector('span').textContent = c.u.titulo;
    let x = r.left - base.left + r.width / 2 - 100, y = r.top - base.top - 190;
    if (y < 10) y = r.bottom - base.top + 10;
    x = Math.max(10, Math.min(R.clientWidth - 210, x));
    a.style.left = x + 'px'; a.style.top = y + 'px';
    a.classList.add('visible');
  }
  function ocultarAvance() { $('.mc-avance').classList.remove('visible'); }

  function avisar(t) { const a = $('.mc-aviso'); a.textContent = t; a.style.display = 'block'; setTimeout(() => a.style.display = 'none', 4500); }

  return {
    mapa,
    setCasas(props) {
      const id = activa && activa.id;
      casas = props.map(p => ({ p, u: ubicacionDe(p) })).filter(x => x.u).map(({ p, u }) => ({ ...p, u, cerca: null, visible: true }));
      activa = null;
      construir();
      if (id) { const c = casas.find(x => x.id === id); if (c) abrir(c, { sinVuelo: true }); }
      return casas.length;
    },
    setFiltros(f) { Object.assign(filtros, f); aplicarFiltros(); },
    seleccionar(id, { volar = true } = {}) {
      const go = () => { const c = casas.find(x => x.id === id); if (c && c.visible) abrir(c, { sinVuelo: !volar }); };
      listo ? go() : (o.alListo = (prev => () => { prev && prev(); go(); })(o.alListo));
    },
    cerrar,
    resaltar(ids) { resaltada = ids && ids.length ? ids : null; if (listo) pintarUnidades(); },
    redimensionar() { aplicarForma(); mapa.resize(); },
    avisar,
    destruir() { ro.disconnect(); mapa.remove(); root.innerHTML = ''; },
  };
}

// Fotos que se deslizan, con puntos y flechas (en compu)
function fotosCarrusel(box) {
  const pista = box && box.querySelector('.mc-fotos-pista');
  if (!pista) return;
  const puntos = [...box.querySelectorAll('.mc-puntos i')];
  pista.addEventListener('scroll', () => { const i = Math.round(pista.scrollLeft / pista.clientWidth); puntos.forEach((p, j) => p.classList.toggle('on', i === j)); }, { passive: true });
  box.querySelectorAll('.mc-flecha').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); pista.scrollBy({ left: (b.classList.contains('izq') ? -1 : 1) * pista.clientWidth, behavior: 'smooth' }); }));
}

// ════════════════════════════════════════════════════════
// MAPA CHICO: sección "Ubicación" del detalle de la casa
// ════════════════════════════════════════════════════════
function miniMapa(el, p, { alTocar } = {}) {
  const u = ubicacionDe(p);
  if (!u) return null;
  el.innerHTML = `<div class="mc-mini"><span class="mc-mini-abrir">${ICO.expandir}Ver en el mapa</span></div>`;
  const box = el.firstChild;
  const mapa = nuevoMapa(box, { center: [u.lng, u.lat], zoom: u.exacta ? 13.6 : 12.6, interactive: false });
  const c = { ...p, u };
  const cerca = cercaDe(c);
  mapa.on('load', async () => {
    capaZonas(mapa);
    if (!u.exacta) mapa.getSource('zonas').setData({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: { activa: true }, geometry: { type: 'Polygon', coordinates: [circulo(u, 1)] } }] });
    await ponerIconos(mapa);
    capaLocales(mapa);
    mapa.setFilter('locales', ['in', ['get', 'id'], ['literal', [...cerca.enZonaIds, ...cerca.lista.map(x => x.id)].filter(Boolean)]]);
    if (u.exacta) { const pin = document.createElement('div'); pin.className = 'mc-mini-pin'; new maplibregl.Marker({ element: pin }).setLngLat([u.lng, u.lat]).addTo(mapa); }
  });
  box.addEventListener('click', () => alTocar && alTocar(p.id));
  return { mapa, u, cerca, quitar() { mapa.remove(); } };
}

// ════════════════════════════════════════════════════════
// PANEL: elegir el punto de una casa con un clic
// ════════════════════════════════════════════════════════
function selectorUbicacion(el, { punto, alCambiar } = {}) {
  el.innerHTML = '<div class="mc-mini"><span class="mc-selector-pista">Toca el mapa para poner el punto</span></div>';
  const box = el.firstChild;
  const mapa = nuevoMapa(box, punto ? { center: [punto.lng, punto.lat], zoom: 14 } : { bounds: [[-103.56, 20.45], [-103.2, 20.86]] });
  mapa.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
  const pin = document.createElement('div'); pin.className = 'mc-mini-pin';
  const marcador = new maplibregl.Marker({ element: pin, draggable: true });
  const poner = (p, avisar) => { marcador.setLngLat([p.lng, p.lat]).addTo(mapa); if (avisar && alCambiar) alCambiar({ lat: Math.round(p.lat * 1e5) / 1e5, lng: Math.round(p.lng * 1e5) / 1e5 }); };
  if (punto) poner(punto, false);
  mapa.on('click', e => poner({ lat: e.lngLat.lat, lng: e.lngLat.lng }, true));
  marcador.on('dragend', () => { const l = marcador.getLngLat(); poner({ lat: l.lat, lng: l.lng }, true); });
  return { mapa, setPunto(p) { if (p) { poner(p, false); mapa.jumpTo({ center: [p.lng, p.lat], zoom: Math.max(mapa.getZoom(), 13) }); } }, quitar() { mapa.remove(); } };
}

window.MapaCasas = { cargar, crear, miniMapa, selectorUbicacion, ubicacionDe, cercaDe: p => { const u = ubicacionDe(p); return u ? cercaDe({ ...p, u }) : null; }, desplazar, municipioDe, track, precioLargo };
})();
