'use strict';
/* app.js — Inglés B2 First. Pantallas Hoy, Semana, Errores, Progreso y Datos.
   El calendario día a día está en plan_b2.js (generado a partir del plan). */

const VERSION_APP = '2.0 (b2-v1) · 7 dic 2026';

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
function ankiPlanHasta(f) { let t = 0; for (const k of Object.keys(PLAN.dias)) { if (k > iso(f)) break; t += ankiPrevistas(parseISO(k)); } return t; }

/* Errores: el recuento usa la etiqueta «Regla / tipo», igual que el Excel */
const normal = (s) => String(s || '').trim().toLowerCase();
function vecesRegla(regla) { const r = normal(regla); return r ? [...S.err.values()].filter((e) => normal(e.regla) === r).length : 0; }
const paraAnki = (e) => vecesRegla(e.regla) >= 3 && !e.anki;
const erroresOrden = () => [...S.err.values()].sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creado.localeCompare(a.creado));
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
  if (!futuro) html += `<p class="ayuda">Toca cada bloque cuando lo termines. Vuelve a tocarlo para desmarcarlo.</p>`;
  else html += `<p class="ayuda">Día futuro: puedes verlo, pero no marcarlo.</p>`;
  if (admiteMinimo(p) && !futuro) html += `<button class="boton sec" data-acc="minimo">${rec.minimo ? 'Volver a la sesión completa' : 'Modo mínimo (20 min) para hoy'}</button>`;
  if (!futuro) {
    const prev = ankiPrevistas(f);
    html += `<div class="rejilla-campos dia-campos">
      <label class="campo"><span>Tarjetas Anki nuevas${prev && !rec.minimo ? ` (plan: ${prev})` : ''}</span><input id="anki-dia" type="number" inputmode="numeric" min="0" max="99" value="${rec.anki ?? ''}"></label>
      <span></span></div>
      <label class="campo nota-dia"><span>Nota del día (qué costó, dudas para Claude)</span><textarea id="nota-dia" rows="2">${esc(rec.nota || '')}</textarea></label>`;
    if (it.some((i) => i.c === 'W' || i.c === 'G' || i.c === 'U')) html += `<button class="boton sec" data-acc="nuevo-error">+ Apuntar un error en el cuaderno</button>`;
  }
  const r = resumenSemana(p.s);
  html += `<button class="resumen-sem" data-acc="ir-semana" data-n="${p.s}"><span>Semana ${p.s}</span><span><b class="cifra">${fmtH(r.hecho)}</b> de ${fmtH(r.plan)} h</span></button>`;
  if (esHoy && diaIdx(f) === 6) html += `<section class="cierre"><h2 class="h2">Cierre del domingo</h2>
    <p class="ayuda">Pasa los errores repetidos a Anki, copia tus datos para Claude y guarda la copia de seguridad.</p>
    <button class="boton" data-acc="claude">Copiar para Claude</button><button class="boton sec" data-acc="exportar">Exportar copia de seguridad</button></section>`;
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
  const nuevos = todos.filter((e) => e.creado > ult).length;
  let html = `<h1 class="titulo-vista">Cuaderno de errores</h1>
    <p class="ayuda">Mismas columnas que tu Excel. La etiqueta de «Regla / tipo» es la que cuenta las repeticiones: usa siempre la misma.</p>
    <button class="boton" data-acc="nuevo-error">+ Apuntar error</button>`;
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
const TIPOS_MED = [['sim', 'Simulacro o control (Cambridge English Scale)'], ['wi', 'Write & Improve (nivel)'], ['p4', 'Mini-control Part 4 (aciertos de 8)'], ['otro', 'Otra medida']];
function mediaSim(m) { const v = PARTES.map(([k]) => m.partes && m.partes[k]).filter((x) => typeof x === 'number'); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null; }
function textoMedida(m) {
  if (m.tipo === 'sim') { const md = mediaSim(m); return `${m.titulo || 'Simulacro'}: ${PARTES.filter(([k]) => m.partes && m.partes[k] != null).map(([k, t]) => `${t} ${m.partes[k]}`).join(', ')}${md != null ? ` · media ${md}` : ''}`; }
  if (m.tipo === 'wi') return `Write & Improve: ${m.nivel}${m.texto ? ` (${m.texto})` : ''}`;
  if (m.tipo === 'p4') return `Part 4: ${m.valor}/8`;
  return `${m.titulo || 'Medida'}${m.valor != null ? `: ${m.valor}` : ''}`;
}
function vistaProgreso() {
  const t = hoy(), nAct = Math.min(59, Math.max(1, semanaDe(t)));
  let html = `<h1 class="titulo-vista">Progreso</h1>`;
  const dse = diasSinEstudio();
  if (t >= INICIO && dse >= 2) html += alerta('rojo', `${dse} días seguidos sin estudiar.`);
  // Ritmo: últimas 4 semanas
  html += '<h2 class="h2">Ritmo de las últimas semanas</h2><ul class="lista-med">';
  for (let n = nAct; n >= Math.max(1, nAct - 3); n--) {
    const r = resumenSemana(n);
    html += `<li><span>S${n}</span><span>${r.hechos} de ${r.conSesion} días completos</span><span class="cifra">${fmtH(r.hecho)} h</span><span>de ${fmtH(r.plan)}</span></li>`;
  }
  html += '</ul>';
  // Anki
  const hechas = ankiHechas(t), prev = ankiPlanHasta(t);
  const metaFinal = PLAN.metasAnki['54'] || 2880;
  html += `<h2 class="h2">Anki</h2><ul class="lista-med">
    <li><span>Hechas</span><span>Tarjetas nuevas apuntadas</span><span class="cifra">${hechas}</span><span></span></li>
    <li><span>Plan</span><span>Previstas hasta hoy</span><span class="cifra">${prev}</span><span>de ${metaFinal}</span></li></ul>`;
  if (prev && hechas < prev * 0.85) html += alerta('ambar', `Vas ${prev - hechas} tarjetas por detrás del plan.`);
  // Medidas
  html += `<h2 class="h2">Simulacros, Write & Improve y Part 4</h2><button class="boton" data-acc="nueva-medida">+ Anotar resultado</button>`;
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
function hojaMedida() {
  const n = Math.min(59, Math.max(1, semanaDe(hoy())));
  abrirHoja(`<h2 class="hoja-tit">Anotar resultado</h2>
    ${sel('tipo', 'Qué has medido', TIPOS_MED, 'sim')}
    <label class="campo"><span>Fecha</span><input name="fecha" type="date" value="${iso(hoy() > FIN ? FIN : hoy() < INICIO ? INICIO : hoy())}"></label>
    <div data-t="sim">${txt('titulo', 'Nombre', `Simulacro S${n}`)}
      <p class="ayuda">Puntuación en la Cambridge English Scale de cada parte (deja vacías las que no hayas hecho).</p>
      <div class="rejilla-campos">${PARTES.map(([k, t]) => num('p_' + k, t, '', 80, 230)).join('')}</div></div>
    <div data-t="wi">${txt('nivel', 'Nivel que te da Write & Improve', '')}${txt('texto', 'Tipo de texto', 'essay')}</div>
    <div data-t="p4">${num('p4', 'Aciertos (de 8)', '', 0, 8)}</div>
    <div data-t="otro">${txt('titulo2', 'Qué es', '')}${num('valor', 'Valor', '', 0, 9999)}</div>`,
  async (f) => {
    const fecha = f.fecha.value || iso(hoy());
    const m = { id: `m${Date.now().toString(36)}`, creado: new Date().toISOString(), fecha, semana: semanaDe(parseISO(fecha)), tipo: f.tipo.value };
    if (m.tipo === 'sim') { m.titulo = f.titulo.value.trim(); m.partes = {}; PARTES.forEach(([k]) => { const v = nv(f['p_' + k]); if (v != null) m.partes[k] = v; }); if (!Object.keys(m.partes).length) { toast('No has puesto ninguna nota.'); return; } }
    else if (m.tipo === 'wi') { m.nivel = f.nivel.value.trim(); m.texto = f.texto.value.trim(); if (!m.nivel) { toast('Falta el nivel.'); return; } }
    else if (m.tipo === 'p4') { m.valor = nv(f.p4); if (m.valor == null) { toast('Faltan los aciertos.'); return; } }
    else { m.titulo = f.titulo2.value.trim(); m.valor = nv(f.valor); if (!m.titulo) { toast('Falta qué es.'); return; } }
    S.med.set(m.id, m); await DB.poner('medidas', m); toast('Resultado guardado.');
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
  await copiarTexto(textoClaude(desde), 'Copiado. Pégalo en el chat del proyecto con Claude.');
  await setAjuste('ultCopiaClaude', iso(hoy())); await setAjuste('ultCopiaClaudeTs', new Date().toISOString()); render();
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
    else if (a === 'nueva-medida') hojaMedida();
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
  render();
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });
})();
