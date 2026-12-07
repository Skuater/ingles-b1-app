'use strict';
/* app.js — Inglés B2 First. Pantallas Hoy, Semana, Errores, Progreso y Datos.
   El calendario día a día está en plan_b2.js (generado a partir del plan). */

const VERSION_APP = '2.2 (b2-v3) · 7 dic 2026';

const S = { dias: new Map(), err: new Map(), med: new Map(), aj: new Map(), vista: 'hoy', dia: null, semanaVista: null, filtroErr: 'todos', antigua: false };
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const fmtH = (min) => (min / 60).toFixed(1).replace('.', ',');
const fmtLarga = (d) => cap(new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }).format(d));
const fmtCorta = (d) => new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' }).format(d).replace('.', '');
const DSEM = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];
const COD = { A: 'AN', G: 'MU', U: 'UE', W: 'WR', L: 'LI', S: 'SP', R: 'RE', C: 'CU', X: 'SI', D: '··' };

/* ================= Fechas ================= */
function parseISO(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
function iso(d) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
function addDays(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
function diasEntre(a, b) { return Math.round((b - a) / 86400000); }
function diaIdx(d) { return (d.getDay() + 6) % 7; } // lunes = 0
const esDMY = (s) => { const [y, m, d] = s.split('-'); return `${d}/${m}/${y}`; };
function hoyReal() { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
function hoy() { const f = S.aj.get('fechaSimulada'); return f ? parseISO(f) : hoyReal(); }
const INICIO = parseISO(PLAN.inicio), FIN = parseISO(PLAN.fin);

/* ================= Plan ================= */
const planDe = (f) => PLAN.dias[iso(f)] || null;
const semInfo = (n) => PLAN.semanas.find((s) => s.n === n);
function semanaDe(f) { const p = planDe(f); return p ? p.s : f < INICIO ? 0 : 60; }
function inicioSemana(n) { // S1 empieza el martes 8 dic; el resto, en lunes
  const prim = Object.keys(PLAN.dias).find((k) => PLAN.dias[k].s === n);
  return prim ? parseISO(prim) : null;
}
function fechasSemana(n) { return Object.keys(PLAN.dias).filter((k) => PLAN.dias[k].s === n).map(parseISO); }
const esLibre = (p) => !!(p && p.libre);
/* Un día normal se puede cambiar a modo mínimo (20 min) */
const admiteMinimo = (p) => p && !p.libre && p.min >= 60 && !/Modo mínimo|Examen/.test(p.tipo);

/* Modo mínimo (sección 6): Anki 12 sin nuevas + L, X y V párrafo; el resto de días, shadowing */
function itemsMinimo(f) {
  const anki = { n: 'Anki', m: 12, t: 'solo repasos (0 nuevas)', c: 'A' };
  return [0, 2, 4].includes(diaIdx(f))
    ? [anki, { n: 'Writing', m: 8, t: 'un párrafo de 60–80 palabras sobre tu día', c: 'W' }]
    : [anki, { n: 'Shadowing', m: 8, t: '6 Minute English, repite cada frase a la vez que el hablante', c: 'L' }];
}
/* Bloques del día con los minutos calculados (los pasos sin minutos se reparten el resto del día) */
function itemsDe(f, rec) {
  const p = planDe(f);
  if (!p) return [];
  const lista = rec && rec.minimo ? itemsMinimo(f) : p.items;
  const total = rec && rec.minimo ? 20 : p.min;
  const conMin = lista.reduce((a, i) => a + (i.m || 0), 0);
  const sinMin = lista.filter((i) => i.m == null).length;
  const reparto = sinMin ? Math.max(0, Math.round((total - conMin) / sinMin)) : 0;
  return lista.map((i, k) => ({ ...i, k, min: i.m == null ? reparto : i.m }));
}
const minPlan = (f, rec) => { const p = planDe(f); if (!p) return 0; return rec && rec.minimo ? 20 : p.min; };
/* Tarjetas nuevas que prevé el plan ese día (Anki «crea 10 tarjetas nuevas») */
function ankiPrevistas(f) {
  const p = planDe(f); if (!p || p.libre) return 0;
  const a = p.items.find((i) => i.n === 'Anki');
  const m = a && a.t.match(/crea (?:tus primeras )?(\d+) tarjetas/);
  return m ? Number(m[1]) : 0;
}

/* ================= Datos ================= */
async function cargar() {
  await DB.abrir();
  const [dias, err, med, aj] = await Promise.all(['dias', 'errores', 'medidas', 'ajustes'].map(DB.todos));
  S.dias.clear(); S.err.clear(); S.med.clear(); S.aj.clear();
  dias.forEach((x) => S.dias.set(x.fecha, x));
  err.forEach((x) => S.err.set(x.id, x));
  med.forEach((x) => S.med.set(x.id, x));
  aj.forEach((x) => S.aj.set(x.k, x.v));
}
async function setAjuste(k, v) {
  if (v === null || v === undefined || v === '') { S.aj.delete(k); await DB.borrar('ajustes', k); }
  else { S.aj.set(k, v); await DB.poner('ajustes', { k, v }); }
}
const recDe = (f) => S.dias.get(iso(f)) || { fecha: iso(f), hechos: [], hechosMin: [], minimo: false };
async function guardarDia(rec) {
  rec.editado = new Date().toISOString();
  const vacio = !rec.hechos.length && !(rec.hechosMin || []).length && !rec.minimo && rec.anki == null && !rec.nota;
  if (vacio) { S.dias.delete(rec.fecha); await DB.borrar('dias', rec.fecha); }
  else { S.dias.set(rec.fecha, rec); await DB.poner('dias', rec); }
}
const hechosDe = (rec) => (rec.minimo ? rec.hechosMin || [] : rec.hechos || []);
function minHechos(f) {
  const rec = S.dias.get(iso(f)); if (!rec) return 0;
  const h = hechosDe(rec);
  return itemsDe(f, rec).filter((i) => h.includes(i.k)).reduce((a, i) => a + i.min, 0);
}
/* Estado del día: libre | hecho | parcial | nada | futuro | fuera */
function estadoDia(f) {
  const p = planDe(f); if (!p) return 'fuera';
  const rec = S.dias.get(iso(f));
  const it = itemsDe(f, rec).filter((i) => !i.opc);
  const h = rec ? hechosDe(rec) : [];
  if (p.libre) return 'libre';
  if (it.length && it.every((i) => h.includes(i.k))) return 'hecho';
  if (h.length) return 'parcial';
  return f > hoy() ? 'futuro' : 'nada';
}
/* Días seguidos sin estudiar hasta ayer (los días libres no cuentan ni cortan la racha) */
function diasSinEstudio() {
  let n = 0;
  for (let d = addDays(hoy(), -1); d >= INICIO; d = addDays(d, -1)) {
    const e = estadoDia(d);
    if (e === 'libre') continue;
    if (e === 'nada') n++; else break;
  }
  return n;
}
function resumenSemana(n) {
  const fs = fechasSemana(n);
  let plan = 0, hecho = 0, conSesion = 0, hechos = 0, pasados = 0;
  for (const f of fs) {
    const rec = S.dias.get(iso(f));
    plan += minPlan(f, rec); hecho += minHechos(f);
    if (!esLibre(planDe(f))) { conSesion++; if (f <= hoy()) pasados++; if (estadoDia(f) === 'hecho') hechos++; }
  }
  return { plan, hecho, conSesion, hechos, pasados };
}
const ankiHechas = (hasta) => [...S.dias.values()].filter((r) => !hasta || r.fecha <= iso(hasta)).reduce((a, r) => a + (Number(r.anki) || 0), 0);
function ankiPlanHasta(f) { let t = 0; for (const k of Object.keys(PLAN.dias)) { if (k > iso(f)) break; const r = S.dias.get(k); if (!(r && r.minimo)) t += ankiPrevistas(parseISO(k)); } return t; }

/* Errores: el recuento usa la etiqueta «Regla / tipo», igual que el Excel */
const normal = (s) => String(s || '').trim().toLowerCase();
function vecesRegla(regla) { const r = normal(regla); return r ? [...S.err.values()].filter((e) => normal(e.regla) === r).length : 0; }
const paraAnki = (e) => vecesRegla(e.regla) >= 3 && !e.anki;
const erroresOrden = () => [...S.err.values()].sort((a, b) => b.fecha.localeCompare(a.fecha) || (b.creado || '').localeCompare(a.creado || ''));
function reglasPendientesAnki() {
  const m = new Map();
  for (const e of S.err.values()) if (paraAnki(e)) m.set(normal(e.regla), [e.regla, vecesRegla(e.regla)]);
  return [...m.values()];
}

/* ================= Pequeñas piezas de interfaz ================= */
const alerta = (nivel, txt) => `<p class="alerta a-${nivel}">${txt}</p>`;
const num = (name, label, v, min = 0, max = 999) => `<label class="campo"><span>${label}</span><input name="${name}" type="number" inputmode="numeric" min="${min}" max="${max}" value="${v ?? ''}"></label>`;
const txt = (name, label, v, lista) => `<label class="campo"><span>${label}</span><input name="${name}" type="text" value="${esc(v ?? '')}" ${lista ? `list="${lista}"` : ''} autocomplete="off"></label>`;
const area = (name, label, v) => `<label class="campo"><span>${label}</span><textarea name="${name}" rows="2">${esc(v ?? '')}</textarea></label>`;
const sel = (name, label, opts, v) => `<label class="campo"><span>${label}</span><select name="${name}">${opts.map(([k, t]) => `<option value="${esc(k)}" ${v === k ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
const nv = (el) => (el && el.value !== '' ? Number(el.value) : null);

function abrirHoja(html, alGuardar, alAbrir, botones = true) {
  const d = $('#hoja');
  d.innerHTML = `<form method="dialog" class="hoja-form">${html}
    ${botones ? '<div class="acciones"><button value="cancelar" class="boton sec" formnovalidate>Cancelar</button><button value="ok" class="boton">Guardar</button></div>'
    : '<div class="acciones"><span></span><button value="cancelar" class="boton" formnovalidate>Cerrar</button></div>'}</form>`;
  const f = $('form', d);
  d.onclose = async () => { const ok = d.returnValue === 'ok'; d.returnValue = ''; if (ok && alGuardar) { await alGuardar(f); render(); } };
  if (alAbrir) alAbrir(f);
  d.showModal();
}
let toastTimer;
function toast(t) {
  const el = $('#toast'); el.innerHTML = `<span>${esc(t)}</span>`; el.classList.add('ver');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('ver'), 4000);
}

/* ================= Hoy ================= */
function cabeceraSemana(n, completa) {
  const si = semInfo(n);
  return `<section class="cabecera${completa ? ' sem-cab' : ''}">
    <h1 class="num-sem"><span class="s">Semana</span>${n}</h1>
    <div class="cab-txt"><p class="fase">${esc(si.f)} · ${esc(PLAN.fases[si.f])}</p>
      <p class="sub-cab">${esc(si.rango)} · ${fmtH(si.min)} h</p>
      ${si.etq ? `<p class="hito">◆ ${esc(si.etq)}</p>` : ''}</div></section>`;
}
function bloqueAntigua() {
  if (!S.antigua) return '';
  return `<section class="cierre vencida"><h2 class="h2">Datos del plan B1</h2>
    <p class="ayuda">Este móvil todavía guarda los registros del plan B1. Se borran del todo con uno de estos botones. «Descargar y borrar» guarda antes una copia en Descargas, por si acaso.</p>
    <button class="boton" data-acc="b1-borrar" data-copia="1">Descargar copia y borrar</button>
    <button class="boton peligro" data-acc="b1-borrar">Borrar sin copia</button></section>`;
}
function vistaHoy() {
  const f = S.dia || hoy(), t = hoy();
  const esHoy = iso(f) === iso(t);
  let html = `<div class="dia-nav">
      <button class="icono" data-acc="dia" data-d="-1" aria-label="Día anterior">‹</button>
      <div class="dia-fecha"><span>${esc(fmtLarga(f))}</span>${esHoy ? '' : '<button class="enlace" data-acc="dia-hoy">Volver a hoy</button>'}</div>
      <button class="icono" data-acc="dia" data-d="1" aria-label="Día siguiente">›</button></div>`;
  html += bloqueAntigua();
  if (esHoy) html += bloqueCopia();
  const p = planDe(f);
  if (!p) {
    if (f < INICIO) return html + `<section class="cabecera sem-cab"><p class="fase">El plan empieza el martes 8 de diciembre</p>
      <p class="sub-cab">El 8 es festivo (Anki opcional). El diagnóstico empieza el miércoles 9.</p></section>
      <button class="boton" data-acc="ir-dia" data-f="${PLAN.inicio}">Ver el primer día</button>`;
    return html + `<section class="cabecera sem-cab"><p class="fase">El plan ha terminado</p><p class="sub-cab">Semana del examen: S59 (17–23 ene 2028).</p></section>`;
  }
  const rec = recDe(f);
  const it = itemsDe(f, rec);
  const h = hechosDe(rec);
  const plan = minPlan(f, rec), hecho = minHechos(f);
  const futuro = f > t;
  html += cabeceraSemana(p.s);
  const tipoDia = rec.minimo ? 'Modo mínimo · 20 min' : p.libre ? `Día libre · ${p.libre}` : /^F\d/.test(p.tipo) ? '' : p.tipo;
  html += `${tipoDia ? `<p class="resumen-hoy">${esc(tipoDia)}</p>` : ''}
    <div class="progreso-dia" role="img" aria-label="${hecho} de ${plan} minutos"><div class="pd-barra"><i style="width:${plan ? Math.min(100, (hecho / plan) * 100) : 0}%"></i></div>
      <p><span>0</span><span><b class="cifra">${hecho}</b> de ${plan} min</span><span>${plan}</span></p></div>`;
  if (esHoy) {
    const dse = diasSinEstudio();
    if (dse >= 2) html += alerta('rojo', `Llevas ${dse} días seguidos sin estudiar. Si no te da para la sesión, haz hoy el modo mínimo: lo importante es no romper la racha.`);
  }
  if (p.nota) html += alerta('info', esc(p.nota));
  html += `<ul class="tiras">${it.map((i) => tiraHTML(i, h.includes(i.k), futuro)).join('')}</ul>`;
  if (!futuro) html += `<p class="ayuda">Toca cada bloque cuando lo termines. Vuelve a tocarlo para desmarcarlo.</p>
    <button class="boton sec" data-acc="crono">⏱ Cronómetro</button>`;
  else html += `<p class="ayuda">Día futuro: puedes verlo, pero no marcarlo.</p>`;
  if (admiteMinimo(p) && !futuro) html += `<button class="boton sec" data-acc="minimo">${rec.minimo ? 'Volver a la sesión completa' : 'Modo mínimo (20 min) para hoy'}</button>`;
  if (!futuro) {
    const prev = ankiPrevistas(f);
    html += `<div class="rejilla-campos dia-campos">
      <label class="campo"><span>Tarjetas Anki nuevas${prev && !rec.minimo ? ` (plan: ${prev})` : ''}</span><input id="anki-dia" type="number" inputmode="numeric" min="0" max="99" value="${rec.anki ?? ''}"></label>
      <span></span></div>
      <label class="campo nota-dia"><span>Nota del día (qué costó, dudas para Claude)</span><textarea id="nota-dia" rows="2">${esc(rec.nota || '')}</textarea></label>`;
    if (it.some((i) => i.c === 'W' || i.c === 'G' || i.c === 'U')) html += `<button class="boton sec" data-acc="nuevo-error">+ Apuntar un error en el cuaderno</button>`;
    if (it.some((i) => i.c === 'W')) html += `<button class="boton sec" data-acc="palabras">Contar palabras de mi Writing</button><button class="boton sec" data-acc="nueva-medida" data-t="writing">+ Anotar las notas de un Writing</button>`;
    if (it.some((i) => i.n === 'Cuaderno')) html += `<button class="boton sec" data-acc="repaso">Repasar mis errores (5 min)</button>`;
    const al = esHoy ? alarmas().filter(([, x]) => !/seguidos sin estudiar/.test(x)) : [];
    if (al.length) html += `<button class="resumen-sem alarma" data-acc="ir-progreso"><span>⚠ ${al.length} señal${al.length === 1 ? '' : 'es'} de alarma</span><span>Ver</span></button>`;
  }
  const r = resumenSemana(p.s);
  html += `<button class="resumen-sem" data-acc="ir-semana" data-n="${p.s}"><span>Semana ${p.s}</span><span><b class="cifra">${fmtH(r.hecho)}</b> de ${fmtH(r.plan)} h</span></button>`;
  if (esHoy && diaIdx(f) === 6) html += cierreDomingo(f);
  return html;
}
function tiraHTML(i, hecho, futuro) {
  const nombre = i.n || 'Paso';
  return `<li><button class="tira ${hecho ? 'est-hecha' : 'est-pendiente'}${futuro ? ' futura' : ''}" style="--c:var(--sk-${i.c})" data-k="${i.k}" ${futuro ? 'disabled' : ''}
      aria-pressed="${hecho}" aria-label="${esc(nombre)}, ${i.min} minutos${hecho ? ', hecho' : ''}">
    <span class="barra"></span><span class="cod">${hecho ? '✓' : COD[i.c] || '··'}</span>
    <span class="txt"><span class="nombre">${esc(nombre)}${i.opc ? ' <small>(opcional)</small>' : ''}</span><span class="detalle">${esc(i.t)}</span></span>
    <span class="min"><small class="etq">${hecho ? 'hecho' : 'min'}</small><span class="cifra">${i.min}</span></span></button></li>`;
}

/* ================= Semana ================= */
function vistaSemana() {
  const n = S.semanaVista || Math.min(59, Math.max(1, semanaDe(hoy())));
  const r = resumenSemana(n);
  let html = `<div class="dia-nav"><button class="icono" data-acc="sem" data-d="-1" ${n <= 1 ? 'disabled' : ''} aria-label="Semana anterior">‹</button>
    <div class="dia-fecha"><span>Semana ${n} de 59</span></div>
    <button class="icono" data-acc="sem" data-d="1" ${n >= 59 ? 'disabled' : ''} aria-label="Semana siguiente">›</button></div>`;
  html += cabeceraSemana(n, true);
  html += `<div class="progreso-dia"><div class="pd-barra"><i style="width:${r.plan ? Math.min(100, (r.hecho / r.plan) * 100) : 0}%"></i></div>
    <p><span>${r.hechos} de ${r.conSesion} días completos</span><span><b class="cifra">${fmtH(r.hecho)}</b> de ${fmtH(r.plan)} h</span></p></div>`;
  html += '<ul class="lista-dias">';
  for (const f of fechasSemana(n)) {
    const p = planDe(f), rec = S.dias.get(iso(f)), e = estadoDia(f);
    const marca = { hecho: '✓', parcial: '◐', nada: '✗', libre: '—', futuro: '' }[e];
    const tipo = rec && rec.minimo ? 'Modo mínimo' : p.libre ? `Libre · ${p.libre}` : p.tipo;
    html += `<li><button class="dia-fila e-${e}${iso(f) === iso(hoy()) ? ' es-hoy' : ''}" data-acc="ir-dia" data-f="${iso(f)}">
      <b>${DSEM[diaIdx(f)]} ${f.getDate()}</b><span>${esc(tipo)}</span>
      <span class="cifra">${minHechos(f)}/${minPlan(f, rec)}</span><i>${marca}</i></button></li>`;
  }
  html += '</ul><p class="ayuda">Toca un día para ver su sesión. ✓ completo · ◐ a medias · ✗ sin hacer · — día libre.</p>';
  return html;
}

/* ================= Errores ================= */
const ORIGENES = ['Murphy', 'Writing', 'Use of English', 'Listening', 'Reading', 'Speaking', 'Simulacro', 'Otro'];
const CODIGOS = [['T', 'T · Tiempo verbal'], ['P', 'P · Preposición'], ['A', 'A · Artículo'], ['V', 'V · Vocabulario / collocation'], ['WO', 'WO · Orden de palabras'], ['S', 'S · Ortografía'], ['R', 'R · Registro']];
function vistaErrores() {
  const todos = erroresOrden();
  const pend = reglasPendientesAnki();
  const ult = S.aj.get('ultCopiaExcel') || '';
  const nuevos = todos.filter((e) => (e.creado || '') > ult).length;
  let html = `<h1 class="titulo-vista">Cuaderno de errores</h1>
    <p class="ayuda">Mismas columnas que tu Excel. La etiqueta de «Regla / tipo» es la que cuenta las repeticiones: usa siempre la misma.</p>
    <button class="boton" data-acc="nuevo-error">+ Apuntar error</button>
    <button class="boton sec" data-acc="repaso">Repasar mis errores (${Math.min(REP_MAX, [...S.err.values()].filter((e) => e.correccion).length)})</button>`;
  const top = topErrores();
  if (top.length) html += `<h2 class="h2">Los que más repites</h2><ol class="top-err">${top.map(([r, v, c]) => `<li><span>${esc(r)}</span><b class="cifra">${v}</b></li>`).join('')}</ol>`;
  if (pend.length) html += alerta('ambar', `<b>Para Anki el domingo</b> (3 o más veces): ${pend.map(([r, v]) => `${esc(r)} (${v})`).join(' · ')}`);
  html += `<button class="boton sec" data-acc="excel" ${nuevos ? '' : 'disabled'}>Copiar para el Excel${nuevos ? ` (${nuevos} nuevo${nuevos === 1 ? '' : 's'})` : ' · nada nuevo'}</button>`;
  html += `<div class="filtros"><button data-acc="filtro" data-f="todos" aria-pressed="${S.filtroErr === 'todos'}">Todos (${todos.length})</button>
    <button data-acc="filtro" data-f="anki" aria-pressed="${S.filtroErr === 'anki'}">Para Anki (${todos.filter(paraAnki).length})</button></div>`;
  const lista = S.filtroErr === 'anki' ? todos.filter(paraAnki) : todos;
  if (!lista.length) return html + '<p class="vacio">Todavía no hay errores apuntados.</p>';
  html += '<ul class="lista-err">' + lista.map((e) => {
    const v = vecesRegla(e.regla);
    return `<li><button class="err${paraAnki(e) ? ' naranja' : ''}" data-acc="editar-error" data-id="${e.id}">
      <span class="err-cod">${esc(e.codigo)}</span>
      <span class="err-txt"><s>${esc(e.error)}</s>${e.correccion ? `<b>${esc(e.correccion)}</b>` : ''}
        <small>${esc(e.regla || 'sin etiqueta')}${v > 1 ? ` · ${v} veces` : ''}${e.anki ? ' · en Anki ✓' : ''} · ${esc(e.origen)}${e.unidad ? ` · U${esc(e.unidad)}` : ''} · ${fmtCorta(parseISO(e.fecha))}</small></span></button></li>`;
  }).join('') + '</ul>';
  return html;
}
function hojaError(id) {
  const e = id ? S.err.get(id) : { fecha: iso(hoy() > FIN ? FIN : hoy()), origen: 'Writing', codigo: 'T', error: '', correccion: '', regla: '', unidad: '', anki: false };
  const reglas = [...new Set([...S.err.values()].map((x) => x.regla).filter(Boolean))].sort();
  abrirHoja(`<h2 class="hoja-tit">${id ? 'Editar error' : 'Apuntar error'}</h2>
    <datalist id="reglas">${reglas.map((r) => `<option value="${esc(r)}">`).join('')}</datalist>
    <div class="rejilla-campos"><label class="campo"><span>Fecha</span><input name="fecha" type="date" value="${e.fecha}" required></label>
      ${sel('origen', 'Origen', ORIGENES.map((o) => [o, o]), e.origen)}</div>
    ${sel('codigo', 'Código', CODIGOS, e.codigo)}
    ${area('error', 'Error (tu frase)', e.error)}
    ${area('correccion', 'Corrección (puedes dejarla para luego)', e.correccion)}
    ${txt('regla', 'Regla / tipo (etiqueta fija)', e.regla, 'reglas')}
    <p class="ayuda" id="veces"></p>
    <div class="rejilla-campos">${txt('unidad', 'Unidad Murphy', e.unidad)}
      <label class="check-campo"><input type="checkbox" name="anki" ${e.anki ? 'checked' : ''}> Pasado a Anki</label></div>
    ${id ? `<button type="button" class="boton peligro" data-acc="borrar-error" data-id="${id}">Borrar este error</button>` : ''}`,
  async (f) => {
    const error = f.error.value.trim();
    if (!error) { toast('Sin la frase del error no se guarda nada.'); return; }
    const x = { ...e, id: id || `e${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, creado: e.creado || new Date().toISOString(),
      fecha: f.fecha.value || iso(hoy()), origen: f.origen.value, codigo: f.codigo.value, error, correccion: f.correccion.value.trim(),
      regla: f.regla.value.trim(), unidad: f.unidad.value.trim(), anki: f.anki.checked };
    S.err.set(x.id, x); await DB.poner('errores', x);
    const v = vecesRegla(x.regla);
    toast(v >= 3 && !x.anki ? `«${x.regla}» ya va por ${v} veces: pásalo a Anki el domingo.` : 'Error guardado.');
  },
  (f) => {
    const pinta = () => { const v = vecesRegla(f.regla.value) + (id && normal(f.regla.value) === normal(e.regla) ? 0 : (f.regla.value.trim() ? 1 : 0));
      $('#veces', f).textContent = f.regla.value.trim() ? `Con este, «${f.regla.value.trim()}» aparece ${v} ${v === 1 ? 'vez' : 'veces'}${v >= 3 ? ': toca pasarlo a Anki.' : '.'}` : ''; };
    f.regla.addEventListener('input', pinta); pinta();
  });
}
const limpio = (s) => String(s ?? '').replace(/[\t\r\n]+/g, ' ').trim();
const filaExcel = (e) => [esDMY(e.fecha), e.origen, e.codigo, e.error, e.correccion, e.regla, e.unidad].map(limpio).join('\t');

/* ================= Progreso ================= */
const UMBRALES = { 20: [145, 'S20 ≥ 145'], 29: [150, 'S29 ≥ 150 (menos de 145: refuerzo de Writing y Use of English)'], 41: [170, 'S41 ≥ 170 → examen en noviembre'], 46: [155, 'S46: referencia 155 para la decisión de S50'], 50: [160, 'S50 ≥ 160 → matrícula de enero'], 57: [165, 'S57 ≥ 165'] };
const PARTES = [['r', 'Reading'], ['u', 'Use of English'], ['w', 'Writing'], ['l', 'Listening'], ['s', 'Speaking']];
const TIPOS_MED = [['writing', 'Texto de Writing corregido (notas 0–5)'], ['sim', 'Simulacro (Cambridge English Scale)'], ['pct', 'Parte de examen o control (% de aciertos)'], ['wi', 'Write & Improve (nivel)'], ['p4', 'Mini-control Part 4 (aciertos de 8)'], ['otro', 'Otra medida']];
const TEXTOS = [['parrafo', 'Párrafo'], ['essay', 'Essay'], ['article', 'Article'], ['email', 'Email / letter'], ['report', 'Report'], ['review', 'Review']];
const CRITERIOS = [['c', 'Content'], ['ca', 'Communicative Achievement'], ['o', 'Organisation'], ['l', 'Language']];
const PRUEBAS = [['uoe', 'Use of English'], ['lis', 'Listening'], ['read', 'Reading']];
/* Metas medibles de cada fase (sección 4 del plan) */
const METAS_FASE = {
  F0: { anki: 10, textos: [], controles: ['Study Guide hecho y lista de unidades falladas', 'Examen de muestra puntuado por partes', 'Nivel inicial en Write & Improve'] },
  F1: { anki: 520, textos: [['parrafo', 9], ['essay', 6]], controles: ['Control S15: Use of English ≥ 50 %', 'Write & Improve: B1 estable'] },
  F2: { anki: 1820, textos: [['essay', 18], ['part2', 16]], controles: ['S20 ≥ 145', 'S29 ≥ 150', 'Use of English ≥ 60 %', 'Write & Improve: B2 en essay'] },
  F3: { anki: 2760, textos: [], controles: ['Un texto cronometrado por semana', 'S41 ≥ 170 → noviembre', 'S50 ≥ 160 → matrícula de enero'] },
  F4: { anki: 2880, textos: [], controles: ['S57 ≥ 165', 'Cuaderno de errores repasado', '0 tarjetas nuevas desde S55'] },
};
const nomTexto = (k) => (k === 'part2' ? 'Part 2 (article, email, report, review)' : (TEXTOS.find(([x]) => x === k) || [, k])[1]);
const faseDe = (n) => semInfo(Math.min(59, Math.max(1, n))).f;
const semanasFase = (fase) => PLAN.semanas.filter((s) => s.f === fase).map((s) => s.n);
const medsTipo = (tipo) => [...S.med.values()].filter((m) => m.tipo === tipo).sort((a, b) => a.fecha.localeCompare(b.fecha));
function mediaSim(m) { const v = PARTES.map(([k]) => m.partes && m.partes[k]).filter((x) => typeof x === 'number'); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null; }
const totalW = (m) => CRITERIOS.reduce((a, [k]) => a + (m.notas[k] || 0), 0);
function textoMedida(m) {
  if (m.tipo === 'sim') { const md = mediaSim(m); return `${m.titulo || 'Simulacro'}: ${PARTES.filter(([k]) => m.partes && m.partes[k] != null).map(([k, t]) => `${t} ${m.partes[k]}`).join(', ')}${md != null ? ` · media ${md}` : ''}`; }
  if (m.tipo === 'writing') return `Writing ${nomTexto(m.texto)}${m.tema ? ` «${m.tema}»` : ''}: C ${m.notas.c} · CA ${m.notas.ca} · O ${m.notas.o} · L ${m.notas.l} = ${totalW(m)}/20${m.wi ? ` · W&I ${m.wi}` : ''}`;
  if (m.tipo === 'pct') return `${(PRUEBAS.find(([k]) => k === m.prueba) || [, m.prueba])[1]}${m.parte ? ` ${m.parte}` : ''}: ${m.aciertos}/${m.total} = ${m.valor} %`;
  if (m.tipo === 'wi') return `Write & Improve: ${m.nivel}${m.texto ? ` (${m.texto})` : ''}`;
  if (m.tipo === 'p4') return `Part 4: ${m.valor}/8`;
  return `${m.titulo || 'Medida'}${m.valor != null ? `: ${m.valor}` : ''}`;
}

/* Unidades del Murphy: cuenta la unidad cuando marcas el bloque del día en que se estudia por primera vez */
let _murphy = null;
function murphyPlan() {
  if (_murphy) return _murphy;
  _murphy = []; const vistas = new Set();
  for (const [fecha, d] of Object.entries(PLAN.dias)) {
    d.items.forEach((i, k) => {
      if (i.n !== 'Murphy') return;
      for (const m of i.t.matchAll(/U(\d+) «/g)) {
        if (vistas.has(m[1])) continue; vistas.add(m[1]);
        _murphy.push({ u: m[1], fecha, k, fase: faseDe(d.s), rapida: /modo rápido/.test(i.t) });
      }
    });
  }
  return _murphy;
}
function murphyFase(fase, hasta) {
  const lista = murphyPlan().filter((x) => x.fase === fase);
  const hechas = lista.filter((x) => { const r = S.dias.get(x.fecha); return r && !r.minimo && (r.hechos || []).includes(x.k); });
  return { total: lista.length, previstas: lista.filter((x) => x.fecha <= iso(hasta)).length, hechas: hechas.length };
}
function textosFase(fase) {
  const sem = new Set(semanasFase(fase));
  const ws = medsTipo('writing').filter((m) => sem.has(m.semana));
  const cuenta = (k) => ws.filter((m) => (k === 'part2' ? m.texto !== 'parrafo' && m.texto !== 'essay' : m.texto === k)).length;
  return { ws, cuenta };
}

/* Señales de alarma (sección 11) */
function alarmas() {
  const t = hoy(), out = [];
  if (t < INICIO) return out;
  const nAct = Math.min(59, semanaDe(t));
  const dse = diasSinEstudio();
  if (dse >= 2) out.push(['rojo', `${dse} días seguidos sin estudiar. Haz al menos el modo mínimo.`]);
  // Pierdes días: más de 2 días sin estudiar dos semanas seguidas (semanas ya cerradas)
  const perdidos = (n) => fechasSemana(n).filter((f) => estadoDia(f) === 'nada').length;
  if (nAct >= 3 && perdidos(nAct - 1) > 2 && perdidos(nAct - 2) > 2) out.push(['rojo', `Pierdes días: S${nAct - 2} y S${nAct - 1} con más de 2 días sin estudiar cada una. El plan manda pasar al modo mínimo de 20 min antes que saltarte días.`]);
  // Horas bajas: media de las últimas 4 semanas normales (≥ 480 min previstos) por debajo de 8 h
  const normales = []; for (let n = nAct - 1; n >= 1 && normales.length < 4; n--) if (semInfo(n).min >= 480) normales.push(n);
  if (normales.length >= 2) {
    const media = normales.reduce((a, n) => a + resumenSemana(n).hecho, 0) / normales.length;
    if (media < 480) out.push(['ambar', `Horas bajas: media de ${fmtH(media)} h/semana en las últimas ${normales.length} semanas normales (mínimo 8 h). Si se repite dos meses, se replanifica.`]);
  }
  // Writing estancado: Write & Improve por debajo de B1 al acabar S15
  if (nAct >= 16) {
    const wi = medsTipo('wi').filter((m) => m.semana <= 15).at(-1);
    if (wi && /^(pre-?a1|a1|a2)/i.test(wi.nivel.trim())) out.push(['rojo', `Writing estancado: Write & Improve ${wi.nivel} al final de S15. El Listening del martes pasa a Writing y vuelves 2 semanas a la etapa de párrafo.`]);
  }
  // Use of English y Listening en %, en las semanas de control
  for (const m of medsTipo('pct')) {
    if (m.prueba === 'uoe' && ((m.semana === 15 || m.semana === 20) && m.valor < 50 || m.semana === 29 && m.valor < 60))
      out.push(['rojo', `Use of English bajo en S${m.semana}: ${m.valor} %. Toca +1 unidad Murphy por semana y Part 4 diaria en Anki.`]);
    if (m.prueba === 'lis' && m.semana === 20 && m.valor < 55) out.push(['rojo', `Listening bajo en S20: ${m.valor} %. Escucha intensiva también el domingo.`]);
  }
  for (const m of medsTipo('sim')) {
    const md = mediaSim(m);
    if (md != null && m.semana === 29 && md < 150) out.push([md < 145 ? 'rojo' : 'ambar', `Simulacro S29: ${md}. ${md < 145 ? 'Refuerzo de Writing y Use of English 4 semanas.' : 'Se revisa en S41.'}`]);
  }
  return out;
}
const barra = (v, max, marca) => `<div class="meta-barra"><i style="width:${max ? Math.min(100, (v / max) * 100) : 0}%"></i>${marca != null && max ? `<b style="left:${Math.min(100, (marca / max) * 100)}%"></b>` : ''}</div>`;
function filaMeta(nombre, hechas, meta, previstas) {
  const atras = previstas != null && hechas < previstas;
  return `<li class="meta"><div class="meta-cab"><span>${esc(nombre)}</span><span class="cifra"><b>${hechas}</b> de ${meta}</span></div>
    ${barra(hechas, meta, previstas)}${previstas != null ? `<small class="${atras ? 'atras' : ''}">Previstas hasta hoy: ${previstas}${atras ? ` · vas ${previstas - hechas} por detrás` : ' · al día'}</small>` : ''}</li>`;
}
function vistaProgreso() {
  const t = hoy(), nAct = Math.min(59, Math.max(1, semanaDe(t)));
  const fase = faseDe(nAct), mf = METAS_FASE[fase];
  let html = `<h1 class="titulo-vista">Progreso</h1>`;
  const al = alarmas();
  if (al.length) html += '<h2 class="h2">Señales de alarma</h2>' + al.map(([n, x]) => alerta(n, esc(x))).join('');
  // Metas de la fase
  const sems = semanasFase(fase);
  html += `<h2 class="h2">Metas de ${esc(fase)} · ${esc(PLAN.fases[fase])} <small>(S${sems[0]}–S${sems.at(-1)})</small></h2><ul class="metas">`;
  const mu = murphyFase(fase, t);
  if (mu.total) html += filaMeta('Unidades del Murphy', mu.hechas, mu.total, mu.previstas);
  const finFase = fechasSemana(sems.at(-1)).at(-1);
  html += filaMeta('Tarjetas Anki (acumuladas)', ankiHechas(t), mf.anki, ankiPlanHasta(t > finFase ? finFase : t));
  const tf = textosFase(fase);
  for (const [k, meta] of mf.textos) html += filaMeta(`Textos: ${nomTexto(k)}`, tf.cuenta(k), meta);
  if (!mf.textos.length && tf.ws.length) html += `<li class="meta"><div class="meta-cab"><span>Textos corregidos en la fase</span><span class="cifra"><b>${tf.ws.length}</b></span></div></li>`;
  html += `</ul><ul class="conds">${mf.controles.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>`;
  // Writing
  const ws = medsTipo('writing');
  html += `<h2 class="h2">Writing</h2><button class="boton sec" data-acc="palabras">Contar palabras de un texto</button>`;
  if (!ws.length) html += '<p class="vacio">Cuando te corrija un texto, anota aquí sus 4 notas con «+ Anotar resultado».</p>';
  else {
    const ult = ws.slice(-5);
    const med = (k) => (ult.reduce((a, m) => a + (m.notas[k] || 0), 0) / ult.length).toFixed(1).replace('.', ',');
    html += `<div class="crit-w">${CRITERIOS.map(([k, n]) => `<div><b class="cifra">${med(k)}</b><span>${n}</span></div>`).join('')}</div>
      <p class="ayuda">Media de los últimos ${ult.length} textos (de 0 a 5). En el examen, 3 en cada criterio ronda el B2.</p>
      <div class="spark-w">${ws.slice(-12).map((m) => `<i style="height:${(totalW(m) / 20) * 100}%" title="${totalW(m)}/20"></i>`).join('')}</div>
      <p class="ayuda">Total de cada texto (de 0 a 20), del más antiguo al más reciente.</p>`;
  }
  // Ritmo
  html += '<button class="boton sec" data-acc="revision">Copiar la revisión mensual</button>';
  html += '<h2 class="h2">Ritmo de las últimas semanas</h2><ul class="lista-med">';
  for (let n = nAct; n >= Math.max(1, nAct - 3); n--) {
    const r = resumenSemana(n);
    html += `<li><span>S${n}</span><span>${r.hechos} de ${r.conSesion} días completos</span><span class="cifra">${fmtH(r.hecho)} h</span><span>de ${fmtH(r.plan)}</span></li>`;
  }
  html += '</ul>';
  // Resultados
  html += `<h2 class="h2">Resultados</h2><button class="boton" data-acc="nueva-medida">+ Anotar resultado</button>`;
  const meds = [...S.med.values()].sort((a, b) => b.fecha.localeCompare(a.fecha));
  if (!meds.length) html += '<p class="vacio">Aún no hay resultados. El primero será el examen de muestra del 12–13 dic.</p>';
  else html += '<ul class="lista-med">' + meds.map((m) => {
    const u = m.tipo === 'sim' && UMBRALES[m.semana]; const md = mediaSim(m);
    const marca = u && md != null ? (md >= u[0] ? ' ✓' : ' ✗') : '';
    return `<li class="med"><span>${fmtCorta(parseISO(m.fecha))}</span><span>${esc(textoMedida(m))}${u ? `<small> · meta ${esc(u[1])}${marca}</small>` : ''}</span><span></span>
      <button class="enlace" data-acc="borrar-med" data-id="${m.id}" aria-label="Borrar">✕</button></li>`;
  }).join('') + '</ul>';
  html += '<h2 class="h2">Metas de los simulacros</h2><ul class="lista-med">' + Object.entries(UMBRALES).map(([s, [, t2]]) => `<li><span>S${s}</span><span>${esc(t2)}</span><span></span><span></span></li>`).join('') + '</ul>';
  return html;
}
function hojaMedida(tipoIni) {
  const n = Math.min(59, Math.max(1, semanaDe(hoy())));
  const notas = CRITERIOS.map(([k, t]) => `<label class="campo"><span>${t}</span><select name="n_${k}">${[0, 1, 2, 3, 4, 5].map((v) => `<option ${v === 3 ? 'selected' : ''}>${v}</option>`).join('')}</select></label>`).join('');
  abrirHoja(`<h2 class="hoja-tit">Anotar resultado</h2>
    ${sel('tipo', 'Qué has medido', TIPOS_MED, tipoIni || 'writing')}
    <label class="campo"><span>Fecha</span><input name="fecha" type="date" value="${iso(hoy() > FIN ? FIN : hoy() < INICIO ? INICIO : hoy())}"></label>
    <div data-t="writing">${sel('texto', 'Tipo de texto', TEXTOS, n <= 12 ? 'parrafo' : 'essay')}${txt('tema', 'Tema (opcional)', '')}
      <p class="ayuda">Las notas que te da Claude, de 0 a 5.</p><div class="rejilla-campos">${notas}</div>
      ${txt('wiw', 'Nivel en Write & Improve (opcional)', '')}</div>
    <div data-t="sim">${txt('titulo', 'Nombre', `Simulacro S${n}`)}
      <p class="ayuda">Puntuación en la Cambridge English Scale de cada parte (deja vacías las que no hayas hecho).</p>
      <div class="rejilla-campos">${PARTES.map(([k, t]) => num('p_' + k, t, '', 80, 230)).join('')}</div></div>
    <div data-t="pct">${sel('prueba', 'Prueba', PRUEBAS, 'uoe')}${txt('parte', 'Parte (opcional, p. ej. Parts 1–4)', '')}
      <div class="rejilla-campos">${num('aciertos', 'Aciertos', '', 0, 999)}${num('total', 'Preguntas', '', 1, 999)}</div></div>
    <div data-t="wi">${txt('nivel', 'Nivel que te da Write & Improve', '')}${txt('textowi', 'Tipo de texto', 'essay')}</div>
    <div data-t="p4">${num('p4', 'Aciertos (de 8)', '', 0, 8)}</div>
    <div data-t="otro">${txt('titulo2', 'Qué es', '')}${num('valor', 'Valor', '', 0, 9999)}</div>`,
  async (f) => {
    const fecha = f.fecha.value || iso(hoy());
    const m = { id: `m${Date.now().toString(36)}`, creado: new Date().toISOString(), fecha, semana: semanaDe(parseISO(fecha)), tipo: f.tipo.value };
    if (m.tipo === 'writing') { m.texto = f.texto.value; m.tema = f.tema.value.trim(); m.notas = {}; CRITERIOS.forEach(([k]) => { m.notas[k] = Number(f['n_' + k].value); }); m.valor = totalW(m); if (f.wiw.value.trim()) m.wi = f.wiw.value.trim(); }
    else if (m.tipo === 'sim') { m.titulo = f.titulo.value.trim(); m.partes = {}; PARTES.forEach(([k]) => { const v = nv(f['p_' + k]); if (v != null) m.partes[k] = v; }); if (!Object.keys(m.partes).length) { toast('No has puesto ninguna nota.'); return; } }
    else if (m.tipo === 'pct') { m.prueba = f.prueba.value; m.parte = f.parte.value.trim(); m.aciertos = nv(f.aciertos); m.total = nv(f.total); if (m.aciertos == null || !m.total) { toast('Faltan aciertos o preguntas.'); return; } m.valor = Math.round((m.aciertos / m.total) * 100); }
    else if (m.tipo === 'wi') { m.nivel = f.nivel.value.trim(); m.texto = f.textowi.value.trim(); if (!m.nivel) { toast('Falta el nivel.'); return; } }
    else if (m.tipo === 'p4') { m.valor = nv(f.p4); if (m.valor == null) { toast('Faltan los aciertos.'); return; } }
    else { m.titulo = f.titulo2.value.trim(); m.valor = nv(f.valor); if (!m.titulo) { toast('Falta qué es.'); return; } }
    S.med.set(m.id, m); await DB.poner('medidas', m); toast('Resultado guardado.');
    // El nivel de Write & Improve de un texto también cuenta como medida de Write & Improve
    if (m.tipo === 'writing' && m.wi) { const w = { id: m.id + 'w', creado: m.creado, fecha, semana: m.semana, tipo: 'wi', nivel: m.wi, texto: nomTexto(m.texto) }; S.med.set(w.id, w); await DB.poner('medidas', w); }
  },
  (f) => { const pinta = () => $$('[data-t]', f).forEach((d) => { d.hidden = d.dataset.t !== f.tipo.value; }); f.tipo.addEventListener('change', pinta); pinta(); });
}

/* ================= Copiar para Claude ================= */
function textoClaude(desde) {
  const t = hoy();
  const hasta = t > FIN ? FIN : t;
  const ini = desde < INICIO ? INICIO : desde;
  const n = semanaDe(hasta), si = semInfo(Math.min(59, Math.max(1, n)));
  const L = [];
  L.push(`APP INGLÉS B2 · copiado el ${iso(hoyReal())} · hoy S${Math.min(59, Math.max(1, n))} (${si.f} · ${PLAN.fases[si.f]})`);
  L.push(`Periodo: ${iso(ini)} → ${iso(hasta)}`, '');
  L.push('SESIONES (fecha | semana | estado | min hechos/plan | bloques hechos | Anki nuevas | nota)');
  let conSesion = 0, completos = 0, minH = 0, minP = 0, anki = 0;
  for (let f = ini; f <= hasta; f = addDays(f, 1)) {
    const p = planDe(f); if (!p) continue;
    const rec = S.dias.get(iso(f)); const e = estadoDia(f);
    const it = itemsDe(f, rec); const h = rec ? hechosDe(rec) : [];
    const hechos = it.filter((i) => h.includes(i.k)).map((i) => (i.n || i.t).slice(0, 40));
    const est = p.libre ? `día libre (${p.libre})` : ({ hecho: 'completa', parcial: 'a medias', nada: iso(f) === iso(t) ? 'pendiente (hoy)' : 'sin hacer' }[e]) + (rec && rec.minimo ? ', modo mínimo' : '');
    if (!p.libre) { conSesion++; if (e === 'hecho') completos++; }
    minH += minHechos(f); minP += minPlan(f, rec); anki += Number(rec && rec.anki) || 0;
    L.push(`${iso(f)} ${DSEM[diaIdx(f)]} | S${p.s} | ${est} | ${minHechos(f)}/${minPlan(f, rec)} | ${hechos.join(', ') || '—'} | ${rec && rec.anki != null ? rec.anki : '—'} | ${limpio(rec && rec.nota) || ''}`);
  }
  L.push('', `RESUMEN: ${completos} de ${conSesion} días con sesión completos · ${fmtH(minH)} de ${fmtH(minP)} h · Anki: ${anki} nuevas en el periodo, ${ankiHechas(hasta)} acumuladas (plan: ${ankiPlanHasta(hasta)}) · días seguidos sin estudiar hasta ayer: ${diasSinEstudio()}`);
  const corte = S.aj.get('ultCopiaClaudeTs') || '';
  const errs = erroresOrden().reverse().filter((e) => e.creado > corte || e.fecha >= iso(ini));
  L.push('', `ERRORES NUEVOS (${errs.length}) · Fecha	Origen	Código	Error	Corrección	Regla / tipo	Unidad Murphy`);
  errs.forEach((e) => L.push(filaExcel(e)));
  const pend = reglasPendientesAnki();
  L.push(`Repetidos 3+ veces sin pasar a Anki: ${pend.length ? pend.map(([r, v]) => `${r} (${v})`).join(', ') : 'ninguno'}`);
  const al = alarmas();
  if (al.length) { L.push('', 'SEÑALES DE ALARMA'); al.forEach(([, x]) => L.push('• ' + x)); }
  const meds = [...S.med.values()].filter((m) => m.creado > corte || m.fecha >= iso(ini)).sort((a, b) => a.fecha.localeCompare(b.fecha));
  if (meds.length) { L.push('', 'RESULTADOS'); meds.forEach((m) => L.push(`${m.fecha} | S${m.semana} | ${textoMedida(m)}`)); }
  return L.join('\n');
}
async function copiarTexto(texto, ok) {
  try { await navigator.clipboard.writeText(texto); toast(ok); return true; }
  catch { abrirHoja(`<h2 class="hoja-tit">Copia el texto</h2><p class="ayuda">No se pudo copiar automáticamente. Mantén pulsado el texto, «Seleccionar todo» y «Copiar».</p><textarea class="salida" rows="12" readonly>${esc(texto)}</textarea>`, null, null, false); return false; }
}
async function copiarClaude(dias7) {
  const ult = S.aj.get('ultCopiaClaude');
  const desde = dias7 || !ult ? addDays(hoy(), -6) : parseISO(ult);
  await copiarTexto(textoClaude(desde), 'Copiado. Pégalo en el chat del proyecto con Claude.'); // si falla, el texto queda a la vista para copiarlo a mano
  await setAjuste('ultCopiaClaude', iso(hoy())); await setAjuste('ultCopiaClaudeTs', new Date().toISOString()); render();
}

/* ================= v2.2 · Cierre, copia, cronómetro, repaso, palabras, revisión mensual ================= */
const esUltimoDomingo = (f) => diaIdx(f) === 6 && addDays(f, 7).getMonth() !== f.getMonth();
function diasDesdeCopia() { const u = S.aj.get('ultimaExport'); return u ? diasEntre(parseISO(u), hoy()) : null; }
function bloqueCopia() {
  const d = diasDesdeCopia();
  const hayDatos = S.dias.size || S.err.size || S.med.size;
  if (!hayDatos || (d !== null && d < 7) || diaIdx(hoy()) === 6) return '';
  return `<section class="cierre vencida"><h2 class="h2">Copia de seguridad pendiente</h2>
    <p class="ayuda">${d === null ? 'Todavía no has guardado ninguna copia.' : `Tu última copia es de hace ${d} días.`} Todo vive solo en este móvil: si se pierde o se borra el navegador, se pierde tu registro.</p>
    <button class="boton" data-acc="exportar">Exportar copia ahora</button></section>`;
}
function cierreDomingo(f) {
  const pend = reglasPendientesAnki(), hoyIso = iso(f);
  const hechoClaude = S.aj.get('ultCopiaClaude') === hoyIso, hechoCopia = S.aj.get('ultimaExport') === hoyIso;
  const mensual = esUltimoDomingo(f), hechoMes = S.aj.get('ultRevision') === hoyIso;
  const paso = (ok, txt, boton) => `<li class="${ok ? 'ok' : ''}"><span>${ok ? '✓' : '○'}</span><div>${txt}${ok ? '' : boton || ''}</div></li>`;
  return `<section class="cierre"><h2 class="h2">Cierre del domingo</h2><ul class="pasos-cierre">
    ${paso(!pend.length, pend.length ? `Pasar a Anki: <b>${pend.map(([r, v]) => `${esc(r)} (${v})`).join(' · ')}</b>` : 'Nada pendiente de pasar a Anki',
      `<button class="boton sec" data-acc="anki-pasados">Ya las he pasado a Anki</button>`)}
    ${mensual ? paso(hechoMes, 'Revisión mensual (último domingo del mes)', '<button class="boton sec" data-acc="revision">Copiar la revisión mensual</button>') : ''}
    ${paso(hechoClaude, 'Copiar tus datos para Claude', '<button class="boton" data-acc="claude">Copiar para Claude</button>')}
    ${paso(hechoCopia, 'Guardar la copia de seguridad', '<button class="boton sec" data-acc="exportar">Exportar copia</button>')}
  </ul></section>`;
}
function topErrores(n = 5, desde = '') {
  const m = new Map();
  for (const e of S.err.values()) { if (!e.regla || e.fecha < desde) continue; const k = normal(e.regla); const x = m.get(k) || [e.regla, 0, e.codigo]; x[1]++; m.set(k, x); }
  return [...m.values()].sort((a, b) => b[1] - a[1]).slice(0, n);
}

/* ---- Cronómetro: cuenta atrás que sobrevive al cambio de pantalla (guarda la hora de fin) ---- */
let cronoInt = null, wakeLock = null;
function cronoGuardado() { try { return JSON.parse(localStorage.getItem('crono') || 'null'); } catch { return null; } }
function hojaCrono() {
  const f = S.dia || hoy(), rec = recDe(f);
  const bl = itemsDe(f, rec).filter((i) => i.min > 0 && i.c !== 'A');
  const presets = [[1, 'Speaking Part 2'], [2, 'Speaking Part 1 (2 preguntas)'], [10, 'Mini-control Part 4'], [40, 'Texto de Writing'], [75, 'Reading & Use of English'], [40, 'Listening completo']];
  abrirHoja(`<h2 class="hoja-tit">Cronómetro</h2><p class="hoja-sub">Elige un bloque de hoy o un tiempo de examen. Vibra al terminar.</p>
    <div class="crono-opc">${bl.map((i) => `<button type="button" class="boton sec" data-acc="crono-ir" data-min="${i.min}" data-et="${esc(i.n || 'Bloque')}" data-k="${i.k}">${esc(i.n || 'Bloque')} · ${i.min} min</button>`).join('')}
    ${presets.map(([m, t]) => `<button type="button" class="boton sec" data-acc="crono-ir" data-min="${m}" data-et="${esc(t)}">${esc(t)} · ${m} min</button>`).join('')}</div>`, null, null, false);
}
async function cronoEmpezar(min, etiqueta, k) {
  const c = { fin: Date.now() + min * 60000, total: min * 60000, etiqueta, k: k === undefined ? null : Number(k), fecha: iso(S.dia || hoy()) };
  localStorage.setItem('crono', JSON.stringify(c));
  try { if ('wakeLock' in navigator) wakeLock = await navigator.wakeLock.request('screen'); } catch { wakeLock = null; }
  cronoPintar();
}
function cronoParar() { localStorage.removeItem('crono'); clearInterval(cronoInt); cronoInt = null; if (wakeLock) { wakeLock.release().catch(() => {}); wakeLock = null; } $('#crono').hidden = true; }
function pitido() {
  try { const ctx = new (window.AudioContext || window.webkitAudioContext)(); [0, 0.4, 0.8].forEach((t) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = 880; g.gain.value = 0.2; o.connect(g); g.connect(ctx.destination); o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.25); }); } catch { /* sin sonido */ }
}
function cronoPintar() {
  const c = cronoGuardado(), el = $('#crono');
  if (!c) { el.hidden = true; return; }
  el.hidden = false;
  const tick = () => {
    const resta = c.fin - Date.now();
    if (resta <= 0) {
      clearInterval(cronoInt); cronoInt = null;
      if (!c.avisado) { c.avisado = true; localStorage.setItem('crono', JSON.stringify(c)); if (navigator.vibrate) navigator.vibrate([500, 200, 500, 200, 500]); pitido(); }
      el.innerHTML = `<b>⏱ ${esc(c.etiqueta)}: ¡tiempo!</b><span>${c.k !== null ? `<button data-acc="crono-hecho">✓ Marcar hecho</button>` : ''}<button data-acc="crono-parar">Cerrar</button></span>`;
      el.classList.add('fin'); return;
    }
    const s = Math.ceil(resta / 1000);
    el.classList.remove('fin');
    el.innerHTML = `<b>⏱ ${esc(c.etiqueta)}</b><span class="cifra">${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}</span><span><button data-acc="crono-parar">Parar</button></span>`;
  };
  tick(); clearInterval(cronoInt); if (c.fin > Date.now()) cronoInt = setInterval(tick, 1000);
}

/* ---- Repaso activo del cuaderno ---- */
const REP_MAX = 10;
function colaRepaso() {
  const con = [...S.err.values()].filter((e) => e.correccion);
  const peso = (e) => { const r = e.rep; if (!r) return 1; if (r.ultimo === 'no') return 0; return 2 + (r.ok || 0); };
  return con.sort((a, b) => peso(a) - peso(b) || ((a.rep && a.rep.ult) || '').localeCompare((b.rep && b.rep.ult) || '') || a.fecha.localeCompare(b.fecha)).slice(0, REP_MAX);
}
function hojaRepaso() {
  const cola = colaRepaso();
  if (!cola.length) { toast('Para repasar, los errores necesitan su corrección escrita.'); return; }
  S.rep = { cola: cola.map((e) => e.id), i: 0, ok: 0 };
  abrirHoja('<div id="repaso"></div>', null, () => pintarRepaso(false), false);
}
function pintarRepaso(ver) {
  const r = S.rep, cont = $('#repaso'); if (!cont) return;
  if (r.i >= r.cola.length) { cont.innerHTML = `<h2 class="hoja-tit">Repaso terminado</h2><p class="hoja-sub">${r.ok} de ${r.cola.length} bien. Los que fallaste saldrán primero la próxima vez.</p>`; return; }
  const e = S.err.get(r.cola[r.i]);
  cont.innerHTML = `<p class="hoja-sub">Tarjeta ${r.i + 1} de ${r.cola.length} · ${esc(e.origen)} · código ${esc(e.codigo)}</p>
    <h2 class="hoja-tit rep-frase">${esc(e.error)}</h2><p class="ayuda">¿Qué falla? Dila bien en voz alta antes de destaparla.</p>
    ${ver ? `<p class="rep-sol">${esc(e.correccion)}</p><p class="ayuda">${esc(e.regla || '')}${e.unidad ? ` · Murphy U${esc(e.unidad)}` : ''}</p>
      <div class="acciones"><button type="button" class="boton sec" data-acc="rep-no">No la sabía</button><button type="button" class="boton" data-acc="rep-ok">La sabía</button></div>`
    : '<button type="button" class="boton" data-acc="rep-ver">Ver la corrección</button>'}`;
}
async function respuestaRepaso(bien) {
  const r = S.rep, e = S.err.get(r.cola[r.i]);
  e.rep = { ok: ((e.rep && e.rep.ok) || 0) + (bien ? 1 : 0), fallos: ((e.rep && e.rep.fallos) || 0) + (bien ? 0 : 1), ult: iso(hoy()), ultimo: bien ? 'ok' : 'no' };
  await DB.poner('errores', e); if (bien) r.ok++; r.i++; pintarRepaso(false);
}

/* ---- Contador de palabras de Writing ---- */
const RANGOS = [['parrafo', 'Párrafo (80–100)', 80, 100], ['parrafo6', 'Párrafo corto del modo mínimo (60–80)', 60, 80], ['examen', 'Essay o Part 2 (140–190)', 140, 190]];
const CONECTORES = ['however', 'in addition', 'as a result', 'moreover', 'furthermore', 'what is more', 'on the other hand', 'although', 'even though', 'though', 'therefore', 'consequently', 'firstly', 'first of all', 'secondly', 'finally', 'in conclusion', 'to sum up', 'for example', 'for instance', 'because', 'since', 'while', 'whereas', 'nevertheless', 'despite', 'in spite of', 'in my opinion', 'as well as', 'besides', 'so that', 'in order to', 'unless', 'otherwise', 'instead', 'all in all', 'on the one hand', 'as a consequence', 'due to', 'such as'];
const contarPalabras = (t) => (t.match(/[A-Za-zÀ-ÿ0-9]+(?:['’-][A-Za-zÀ-ÿ0-9]+)*/g) || []).length;
function conectoresDe(t) {
  const low = ' ' + t.toLowerCase().replace(/[^a-z' ]+/g, ' ').replace(/\s+/g, ' ') + ' ';
  const out = [];
  for (const c of CONECTORES) { const n = low.split(` ${c} `).length - 1; if (n) out.push([c, n]); }
  return out.filter(([c]) => !out.some(([o]) => o !== c && o.includes(c)));
}
function tareaWritingHoy() {
  const p = planDe(S.dia || hoy()); if (!p) return '';
  const w = p.items.filter((i) => i.c === 'W' && /«|→/.test(i.t)).sort((a, b) => b.t.length - a.t.length)[0];
  return w ? w.t.replace(/^.*?→\s*/, '') : '';
}
function hojaPalabras() {
  const tarea = tareaWritingHoy();
  const n = Math.min(59, Math.max(1, semanaDe(hoy())));
  const def = /Párrafo/.test(tarea) || (n <= 12 && !/Essay|Part 2/.test(tarea)) ? 'parrafo' : 'examen';
  abrirHoja(`<h2 class="hoja-tit">Contar palabras</h2>
    ${tarea ? `<p class="hoja-sub">Tarea: ${esc(tarea)}</p>` : ''}
    ${sel('rango', 'Tipo de texto', RANGOS.map(([k, t]) => [k, t]), def)}
    <label class="campo"><span>Pega o escribe tu texto (se guarda solo como borrador)</span><textarea name="texto" rows="9" autocapitalize="sentences">${esc(S.aj.get('borradorW') || '')}</textarea></label>
    <p class="cuenta" id="cuenta"></p><p class="ayuda" id="conect"></p>
    <button type="button" class="boton" data-acc="w-copiar">Copiar texto y tarea para Claude</button>`, null,
  (f) => {
    const pinta = () => {
      const [, , min, max] = RANGOS.find(([k]) => k === f.rango.value);
      const n2 = contarPalabras(f.texto.value), c = conectoresDe(f.texto.value);
      const est = n2 < min ? `faltan ${min - n2}` : n2 > max ? `sobran ${n2 - max}` : 'dentro del rango ✓';
      $('#cuenta', f).innerHTML = `<b>${n2}</b> palabras · ${min}–${max} · ${est}`;
      $('#cuenta', f).className = 'cuenta ' + (n2 >= min && n2 <= max ? 'r-ok' : n2 ? 'r-warn' : '');
      $('#conect', f).textContent = c.length ? `Conectores (${c.length} distintos): ${c.map(([x, k]) => (k > 1 ? `${x} ×${k}` : x)).join(', ')}${c.some(([, k]) => k > 2) ? '. Alguno se repite mucho: varía.' : ''}` : 'Sin conectores todavía. Usa al menos 4 distintos.';
    };
    let tmr; f.texto.addEventListener('input', () => { pinta(); clearTimeout(tmr); tmr = setTimeout(() => setAjuste('borradorW', f.texto.value), 600); });
    f.rango.addEventListener('change', pinta); pinta();
  }, false);
}
async function copiarWriting() {
  const f = $('#hoja form'); if (!f) return;
  const texto = f.texto.value.trim(); if (!texto) { toast('No hay texto.'); return; }
  await setAjuste('borradorW', texto);
  const tarea = tareaWritingHoy();
  const r = RANGOS.find(([k]) => k === f.rango.value);
  await copiarTexto(`WRITING · ${iso(hoy())} · ${r[1]}\nTarea: ${tarea || '(escríbela aquí)'}\n\n${texto}\n\n(${contarPalabras(texto)} palabras)`, 'Copiado. Pégalo en el chat para que lo corrija.');
}

/* ---- Revisión mensual ---- */
function textoRevision(f) {
  const ini = new Date(f.getFullYear(), f.getMonth(), 1), fin = f;
  const L = [`REVISIÓN MENSUAL · ${new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric' }).format(f)} · S${semanaDe(f)}`];
  const sems = [...new Set(Object.keys(PLAN.dias).filter((k) => k >= iso(ini) && k <= iso(fin)).map((k) => PLAN.dias[k].s))];
  let tot = 0, totP = 0; const normales = [];
  L.push('', 'HORAS POR SEMANA');
  for (const n of sems) { const r = resumenSemana(n); tot += r.hecho; totP += r.plan; if (semInfo(n).min >= 480) normales.push(r.hecho); L.push(`S${n}: ${fmtH(r.hecho)} de ${fmtH(r.plan)} h · ${r.hechos} de ${r.conSesion} días completos`); }
  const media = normales.length ? normales.reduce((a, b) => a + b, 0) / normales.length : null;
  L.push(`Total: ${fmtH(tot)} de ${fmtH(totP)} h${media != null ? ` · media en semanas normales: ${fmtH(media)} h/semana (mínimo 8)` : ''}`);
  const ankiMes = [...S.dias.values()].filter((r) => r.fecha >= iso(ini) && r.fecha <= iso(fin)).reduce((a, r) => a + (Number(r.anki) || 0), 0);
  L.push('', `ANKI: ${ankiMes} nuevas este mes · ${ankiHechas(fin)} acumuladas (plan: ${ankiPlanHasta(fin)})`);
  const wi = medsTipo('wi').at(-1); L.push(`WRITE & IMPROVE: ${wi ? `${wi.nivel} (${fmtCorta(parseISO(wi.fecha))})` : 'sin datos'}`);
  const ws = medsTipo('writing').filter((m) => m.fecha >= iso(ini));
  if (ws.length) L.push(`WRITING: ${ws.length} textos este mes · media ${CRITERIOS.map(([k, n]) => `${n.split(' ')[0]} ${(ws.reduce((a, m) => a + m.notas[k], 0) / ws.length).toFixed(1)}`).join(' · ')}`);
  const top = topErrores(5, iso(ini));
  L.push('', `ERRORES MÁS REPETIDOS ESTE MES: ${top.length ? top.map(([r, v]) => `${r} (${v})`).join(', ') : 'ninguno apuntado'}`);
  const al = alarmas(); L.push('', `SEÑALES DE ALARMA: ${al.length ? al.map(([, x]) => x).join(' | ') : 'ninguna'}`);
  return L.join('\n');
}
async function copiarRevision() {
  await copiarTexto(textoRevision(hoy()), 'Revisión copiada. Pégala en el chat del proyecto.');
  await setAjuste('ultRevision', iso(hoy())); render();
}

/* ================= Datos ================= */
function vistaDatos() {
  const ult = S.aj.get('ultCopiaClaude'), exp = S.aj.get('ultimaExport');
  return `<h1 class="titulo-vista">Datos</h1>
    <h2 class="h2">Pasarle tus datos a Claude</h2>
    <p class="ayuda">Copia un resumen con tus sesiones, errores, tarjetas Anki y resultados. Pégalo en el chat del proyecto y Claude lo apunta en tu registro de progreso.${ult ? ` Última vez: ${fmtCorta(parseISO(ult))}; se copia desde ese día.` : ''}</p>
    <button class="boton" data-acc="claude">Copiar para Claude</button>
    <button class="boton sec" data-acc="claude7">Copiar solo los últimos 7 días</button>
    <h2 class="h2">Copia de seguridad</h2>
    <p class="ayuda">${exp ? `Última copia: ${fmtCorta(parseISO(exp))}.` : 'Todavía no has exportado ninguna copia.'} Se guarda en Descargas como archivo JSON.</p>
    <button class="boton" data-acc="exportar">Exportar copia (JSON)</button>
    <label class="boton sec" for="imp">Importar una copia</label><input id="imp" type="file" accept=".json,application/json" hidden>
    <h2 class="h2">Pruebas</h2>
    <label class="campo"><span style="color:var(--txt-2)">Fecha de prueba (para ver otro día como si fuera hoy)</span><input id="fsim" type="date" value="${S.aj.get('fechaSimulada') || ''}"></label>
    ${S.aj.get('fechaSimulada') ? '<button class="boton sec" data-acc="fecha-real">Volver a la fecha real</button>' : ''}
    <button class="boton peligro" data-acc="borrar-todo">Borrar todos los datos</button>
    <p class="version">Versión ${VERSION_APP} · Plan B2 First v2 (8 dic 2026 → 23 ene 2028)</p>`;
}
function datosActuales() {
  return { app: 'ingles-b2', version: 1, exportado: new Date().toISOString(),
    dias: [...S.dias.values()], errores: [...S.err.values()], medidas: [...S.med.values()],
    ajustes: [...S.aj].filter(([k]) => k !== 'fechaSimulada').map(([k, v]) => ({ k, v })) };
}
function descargar(datos, nombre) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(datos, null, 1)], { type: 'application/json' }));
  const a = document.createElement('a'); a.href = url; a.download = nombre;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
}
async function exportar() {
  await setAjuste('ultimaExport', iso(hoy()));
  descargar(datosActuales(), `ingles-b2-copia-${iso(hoyReal())}.json`);
  render(); toast('Copia guardada en Descargas.');
}
function problemaCopia(d) {
  if (!d || d.app !== 'ingles-b2') return 'Ese archivo no es una copia de la app B2 (ingles-b2-copia-….json).';
  for (const [s, k] of Object.entries(DB.STORES)) {
    if (d[s] !== undefined && !Array.isArray(d[s])) return `La copia está dañada: «${s}» no es una lista.`;
    for (const [i, x] of (d[s] || []).entries()) if (!x || typeof x !== 'object' || !x[k]) return `La copia está dañada: el registro ${i + 1} de «${s}» no tiene «${k}».`;
  }
  return null;
}
async function importar(file) {
  let d;
  try { d = JSON.parse(await file.text()); } catch { toast('Ese archivo no es una copia de la app.'); return; }
  const fallo = problemaCopia(d);
  if (fallo) { toast(fallo + ' No se ha cambiado nada.'); return; }
  if (!confirm(`Esto sustituye tus datos por la copia del ${(d.exportado || '').slice(0, 10)}. Antes se descargará una copia de lo que tienes ahora. ¿Continuar?`)) return;
  if (S.dias.size || S.err.size || S.med.size) descargar(datosActuales(), `ingles-b2-antes-de-importar-${iso(hoyReal())}.json`);
  d.ajustes = (d.ajustes || []).filter((x) => x.k !== 'fechaSimulada');
  try { await DB.reemplazar(d); } catch (err) { toast(`No se pudo importar (${err && err.message ? err.message : 'error'}). Tus datos no han cambiado.`); return; }
  await cargar(); S.dia = null; render();
  toast(`Copia importada: ${(d.dias || []).length} días, ${(d.errores || []).length} errores, ${(d.medidas || []).length} resultados.`);
}
async function borrarB1(conCopia) {
  try {
    if (conCopia) descargar(await DB.leerAntigua(), `ingles-b1-ultima-copia-${iso(hoyReal())}.json`);
    else if (!confirm('¿Borrar los datos del plan B1 sin guardar copia? No se pueden recuperar.')) return;
    await DB.borrarAntigua(); S.antigua = false; render();
    toast(conCopia ? 'Copia del B1 en Descargas. Datos del B1 borrados.' : 'Datos del B1 borrados.');
  } catch (err) { toast(`No se pudo borrar (${err && err.message ? err.message : 'error'}). No se ha cambiado nada.`); }
}

/* ================= Eventos ================= */
document.addEventListener('click', async (e) => {
  const tira = e.target.closest('.tira[data-k]');
  if (tira && !tira.disabled) {
    const f = S.dia || hoy(), rec = recDe(f), k = Number(tira.dataset.k);
    const campo = rec.minimo ? 'hechosMin' : 'hechos';
    const h = new Set(rec[campo] || []); if (h.has(k)) h.delete(k); else h.add(k);
    rec[campo] = [...h].sort((a, b) => a - b);
    const item = itemsDe(f, rec).find((i) => i.k === k);
    if (item && item.n === 'Anki' && h.has(k) && rec.anki == null) rec.anki = rec.minimo || item.opc ? 0 : ankiPrevistas(f);
    await guardarDia(rec); render();
    if (h.has(k) && estadoDia(f) === 'hecho') toast('Sesión del día completa ✓');
    return;
  }
  const t = e.target.closest('[data-acc]');
  if (t) {
    const a = t.dataset.acc;
    if (a === 'dia') { const nuevo = addDays(S.dia || hoy(), Number(t.dataset.d)); if (nuevo >= addDays(INICIO, -1) && nuevo <= FIN) { S.dia = nuevo; render(); } }
    else if (a === 'dia-hoy') { S.dia = null; render(); }
    else if (a === 'ir-dia') { S.dia = parseISO(t.dataset.f); ir('hoy'); }
    else if (a === 'sem') { S.semanaVista = Math.min(59, Math.max(1, (S.semanaVista || Math.min(59, Math.max(1, semanaDe(hoy())))) + Number(t.dataset.d))); render(); }
    else if (a === 'ir-semana') { S.semanaVista = Number(t.dataset.n); ir('semana'); }
    else if (a === 'minimo') { const rec = recDe(S.dia || hoy()); rec.minimo = !rec.minimo; await guardarDia(rec); render(); }
    else if (a === 'nuevo-error') hojaError();
    else if (a === 'editar-error') hojaError(t.dataset.id);
    else if (a === 'borrar-error') { if (confirm('¿Borrar este error?')) { S.err.delete(t.dataset.id); await DB.borrar('errores', t.dataset.id); $('#hoja').close(); render(); } }
    else if (a === 'filtro') { S.filtroErr = t.dataset.f; render(); }
    else if (a === 'excel') {
      const ult = S.aj.get('ultCopiaExcel') || '';
      const nuevos = erroresOrden().reverse().filter((x) => x.creado > ult);
      if (await copiarTexto(nuevos.map(filaExcel).join('\n'), `${nuevos.length} errores copiados. Pégalos en la primera fila vacía del Excel, columna Fecha.`)) {
        await setAjuste('ultCopiaExcel', new Date().toISOString()); render();
      }
    }
    else if (a === 'nueva-medida') hojaMedida(t.dataset.t);
    else if (a === 'ir-progreso') ir('progreso');
    else if (a === 'crono') hojaCrono();
    else if (a === 'crono-ir') { $('#hoja').close(); cronoEmpezar(Number(t.dataset.min), t.dataset.et, t.dataset.k); }
    else if (a === 'crono-parar') cronoParar();
    else if (a === 'crono-hecho') {
      const c = cronoGuardado(); cronoParar();
      if (c && c.k !== null) { const rec = recDe(parseISO(c.fecha)); const campo = rec.minimo ? 'hechosMin' : 'hechos'; rec[campo] = [...new Set([...(rec[campo] || []), c.k])].sort((x, y) => x - y); await guardarDia(rec); render(); toast('Bloque marcado como hecho.'); }
    }
    else if (a === 'repaso') hojaRepaso();
    else if (a === 'rep-ver') pintarRepaso(true);
    else if (a === 'rep-ok' || a === 'rep-no') respuestaRepaso(a === 'rep-ok');
    else if (a === 'palabras') hojaPalabras();
    else if (a === 'w-copiar') copiarWriting();
    else if (a === 'revision') copiarRevision();
    else if (a === 'anki-pasados') {
      for (const x of [...S.err.values()].filter(paraAnki)) { x.anki = true; await DB.poner('errores', x); }
      render(); toast('Marcados como pasados a Anki.');
    }
    else if (a === 'borrar-med') { if (confirm('¿Borrar este resultado?')) { S.med.delete(t.dataset.id); await DB.borrar('medidas', t.dataset.id); render(); } }
    else if (a === 'claude') copiarClaude(false);
    else if (a === 'claude7') copiarClaude(true);
    else if (a === 'exportar') exportar();
    else if (a === 'b1-borrar') borrarB1(!!t.dataset.copia);
    else if (a === 'fecha-real') { await setAjuste('fechaSimulada', null); S.dia = null; render(); }
    else if (a === 'borrar-todo') {
      if (confirm('¿Borrar todos los datos del plan B2? Exporta antes una copia si quieres conservarlos.')) {
        for (const s of Object.keys(DB.STORES)) await DB.vaciar(s);
        await cargar(); render(); toast('Datos borrados.');
      }
    }
    return;
  }
  const tab = e.target.closest('[data-vista]');
  if (tab) { if (tab.dataset.vista === 'semana') S.semanaVista = null; if (tab.dataset.vista === 'hoy') S.dia = null; ir(tab.dataset.vista); }
});
document.addEventListener('change', async (e) => {
  const id = e.target.id;
  if (id === 'anki-dia' || id === 'nota-dia') {
    const rec = recDe(S.dia || hoy());
    if (id === 'anki-dia') rec.anki = e.target.value === '' ? null : Number(e.target.value);
    else rec.nota = e.target.value.trim();
    await guardarDia(rec); toast('Guardado.');
  } else if (id === 'fsim') { await setAjuste('fechaSimulada', e.target.value || null); S.dia = null; render(); }
  else if (id === 'imp' && e.target.files[0]) importar(e.target.files[0]);
});

/* ================= Render ================= */
const VISTAS = { hoy: vistaHoy, semana: vistaSemana, errores: vistaErrores, progreso: vistaProgreso, datos: vistaDatos };
function ir(v) { S.vista = v; render(); window.scrollTo(0, 0); }
function render() {
  $('#vista').innerHTML = VISTAS[S.vista]();
  $$('[data-vista]').forEach((b) => b.setAttribute('aria-current', b.dataset.vista === S.vista ? 'page' : 'false'));
  const fs = S.aj.get('fechaSimulada');
  $('#aviso-fecha').hidden = !fs;
  if (fs) $('#aviso-fecha').textContent = `Fecha de prueba: ${fmtLarga(hoy())}`;
}

(async () => {
  try { await cargar(); } catch (err) { $('#vista').innerHTML = `<p class="alerta a-rojo">No se pudo abrir el almacenamiento local: ${esc(err.message)}. Comprueba que Chrome no está en modo incógnito.</p>`; return; }
  try { S.antigua = await DB.hayAntigua(); } catch { S.antigua = false; }
  render(); cronoPintar();
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
  document.addEventListener('visibilitychange', async () => {
    if (document.hidden) return;
    render(); cronoPintar();
    const c = cronoGuardado();
    if (c && c.fin > Date.now() && !wakeLock && 'wakeLock' in navigator) { try { wakeLock = await navigator.wakeLock.request('screen'); } catch { /* nada */ } }
  });
})();
