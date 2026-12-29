/* BabPls application: data, model, analyses and reports. */
(function () {
  'use strict';
  const E = window.YPEngine, C = window.YPCharts, I18N = window.YPI18N, DATA = window.YPData;
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = C.esc;
  const STORE = 'babpls.project.v1', PREF = 'babpls.prefs.v1';
  // the app was called YouPls before 0.8.0: carry the browser's saved project and preferences over once
  try { [['youpls.project.v1', STORE], ['youpls.prefs.v1', PREF]].forEach(([o, n]) => { const v = localStorage.getItem(o); if (v !== null && localStorage.getItem(n) === null) localStorage.setItem(n, v); if (v !== null) localStorage.removeItem(o); }); } catch (e) { /* storage unavailable */ }

  // ------------------------------------------------- table & figure style (APA 7 by default)
  // Formatting keys (dec, pDec, apa, minus, ital, captions, spanners, notesBelow) are applied when the output is built;
  // the rest becomes the generated stylesheet #tscss (tsCSS). Sizes are points, as in a word processor.
  const TS_BASE = { preset: 'apa', font: 'calibri', size: 11, ink: '', headBg: '', headInk: '', accent: '', rules: 'apa', zebra: false, flags: 'text', pad: 'normal', captions: true, notesBelow: true, spanners: true, ital: true, apa: true, minus: true, dec: 2, pDec: 3, figPal: 'apa', figFont: 'calibri', figSize: 11, figGrid: false, figBg: 'white' };
  const TS_PRESETS = {
    apa: {},
    journal: { font: 'serif', size: 10, rules: 'booktabs', figPal: 'gray', figFont: 'serif', figSize: 10 },
    journal_sans: { font: 'sans', size: 9.5, rules: 'booktabs', pad: 'compact', figPal: 'okabe', figFont: 'sans', figSize: 10, figGrid: true },
    compact: { font: 'system', size: 9, rules: 'rows', pad: 'compact', figSize: 10 },
    modern: { font: 'system', size: 10, rules: 'rows', zebra: true, headBg: '#1d4ed8', headInk: '#ffffff', accent: '#1d4ed8', flags: 'shade', figPal: 'okabe', figFont: 'system', figGrid: true, figBg: 'theme' },
    classic: { font: 'system', size: 10, rules: 'grid', captions: false, notesBelow: false, spanners: false, ital: false, apa: false, minus: false, dec: 3, flags: 'shade', figPal: 'theme', figFont: 'system', figGrid: true, figBg: 'theme' }
  };
  const tsPreset = k => Object.assign({}, TS_BASE, TS_PRESETS[k] || {}, { preset: TS_PRESETS[k] ? k : 'apa' });
  const tsMerge = o => { const b = tsPreset(o && TS_PRESETS[o.preset] ? o.preset : 'apa'); Object.keys(TS_BASE).forEach(k => { if (o && o[k] !== undefined && typeof o[k] === typeof TS_BASE[k]) b[k] = o[k]; }); if (o && o.preset === 'custom') b.preset = 'custom'; return b; };
  const FMT = C.fmt;

  const S = {
    name: 'Untitled', data: null, dataVer: 0, dataName: '', ds: null, desc: null,
    settings: Object.assign({}, E.DEFAULTS), results: {}, view: 'data', current: null, section: null,
    selCols: [], lang: 'ar', theme: 'auto', showResults: true, ov: { lv: 'r2', inner: 'coef_p', outer: 'load', err: 'var', corr: 'all', est: 'std', hl: false }, dataSel: null,
    ap: { palette: 'theme', decimals: 2, uiFont: 'system', uiScale: 100 }, ts: tsPreset('apa'), help: 'start',
    models: [], cur: 0, history: [], fromMatrix: null, cmp: null
  };

  let DV = null; // data editor (js/dataview.js), created at start
  // ---------------------------------------------------------------- i18n
  function t(k, v) {
    let s = (I18N[S.lang] && I18N[S.lang][k]) || I18N.en[k] || k;
    if (v) Object.keys(v).forEach(x => { s = s.split('{' + x + '}').join(v[x]); });
    return s;
  }
  // ------------------------------------------------------------ plugins
  // Families of analyses live in their own files (engine: E.tasks[kind]; UI: window.YP_PLUGINS entries, loaded before
  // this file). A plugin: { id, i18n:{en,ar}, refs:{key:APA}, methods:[...], menu:[{group, items:[kind]}],
  // tasks:{kind:{title, fields, defaults, noModel, noData, matrixOK, doc}}, fields:{key:(ctx)=>html},
  // readForm:(fd, kind, ctx)=>opts, sections:{resultKind:(r, ui)=>[sec]}, order:[kind] }.
  const PLUGINS = (window.YP_PLUGINS || []).slice();
  PLUGINS.forEach(p => { if (p.i18n) ['en', 'ar'].forEach(l => Object.assign(I18N[l], p.i18n[l] || {})); });
  const PFIELDS = Object.assign({}, ...PLUGINS.map(p => p.fields || {}));
  const PSECTIONS = Object.assign({}, ...PLUGINS.map(p => p.sections || {}));
  function applyLang() {
    document.documentElement.lang = S.lang; document.documentElement.dir = S.lang === 'ar' ? 'rtl' : 'ltr';
    $$('[data-i]').forEach(el => { el.textContent = t(el.dataset.i); });
    $$('[data-it]').forEach(el => { el.title = t(el.dataset.it); el.setAttribute('aria-label', t(el.dataset.it)); });
    $$('[data-ip]').forEach(el => { el.placeholder = t(el.dataset.ip); });
    $('#lang').textContent = S.lang === 'ar' ? 'English' : 'العربية';
  }
  function prefs(save) {
    try {
      if (save) localStorage.setItem(PREF, JSON.stringify({ lang: S.lang, theme: S.theme, uiFont: S.ap.uiFont, uiScale: S.ap.uiScale, ts: S.ts, ov: S.ov }));
      else { const p = JSON.parse(localStorage.getItem(PREF) || '{}'); if (p.lang) S.lang = p.lang; if (p.theme) S.theme = p.theme; if (p.uiFont) S.ap.uiFont = p.uiFont; if (p.uiScale) S.ap.uiScale = +p.uiScale; if (p.ts) S.ts = tsMerge(p.ts); if (p.ov && typeof p.ov === 'object') Object.keys(S.ov).forEach(k => { if (p.ov[k] !== undefined && (k === 'hl' || OV_OPTS[k].includes(p.ov[k]))) S.ov[k] = k === 'hl' ? !!p.ov[k] : p.ov[k]; }); }
    } catch (e) { /* storage unavailable */ }
  }
  function applyTheme() { if (S.theme === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = S.theme; }

  // ------------------------------------------------------------ utilities
  const f = (v, d) => { if (v === null || v === undefined || !isFinite(v)) return '–'; const k = d === undefined ? S.ap.decimals : d, out = Number(v).toFixed(k); return /^-0\.?0*$/.test(out) ? out.slice(1) : out; };
  // p values: plain digits here ("0.000" = below the smallest printable value); result tables re-typeset them as
  // "< .001" (YPFormat.text), prose uses pEq ("= .023" / "< .001")
  const fp = v => { const d = S.ts.pDec; return (!isFinite(v)) ? '–' : (v < Math.pow(10, -d) ? (0).toFixed(d) : v.toFixed(d)); };
  const pEq = v => { const s = FMT.pval(v, { dec: S.ts.pDec, zero: !S.ts.apa }); return s[0] === '<' || s === '–' ? s : '= ' + s; };
  const stars = p => !isFinite(p) ? '' : p < 0.001 ? '***' : p < 0.01 ? '**' : p < 0.05 ? '*' : '';
  function toast(msg, kind) {
    const el = document.createElement('div'); el.className = 'toast ' + (kind || ''); el.textContent = msg;
    $('#toasts').appendChild(el); const life = kind === 'bad' ? 6000 : kind === 'good' ? 2200 : 3500;
    while ($('#toasts').children.length > 3) $('#toasts').firstChild.remove();
    setTimeout(() => el.classList.add('out'), life); setTimeout(() => el.remove(), life + 500);
  }
  function download(name, text, type) {
    const blob = text instanceof Blob ? text : new Blob([text], { type: type || 'text/plain;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  const csvCell = v => { const s = v === null || v === undefined ? '' : String(v); return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const toCSV = (head, rows) => '﻿' + [head].concat(rows).map(r => r.map(csvCell).join(',')).join('\n');
  // ASCII-only file names: some browsers silently replace non-ASCII names with "download"
  const slug = s => String(s).normalize('NFKD').replace(/[^A-Za-z0-9-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60) || 'babpls';

  // Tables are registered so their CSV can be exported and they can be copied.
  // While result or report output is built (rt()), tables and figures follow the table & figure style: APA 7 number
  // formatting by column kind (YPFormat), italic statistical symbols, confidence-interval spanners, "Table n"/"Figure n"
  // captions (numbered per view by numberOutput) and notes below. table() options: title (file name), caption (human
  // title; default: the card title), bounded (true or column indexes: values cannot exceed 1, no leading zero),
  // kinds (per column 'p' | 'bounded' | 'stat' | ''), names (headers are names: no symbol detection), cls, rowAttr.
  const TABLES = new Map(); let tableSeq = 0, RT = false;
  const isCell = c => c && typeof c === 'object' && 'v' in c;
  function rt(fn) {
    const was = RT, o = Object.assign({}, C.opts); RT = true;
    Object.assign(C.opts, { title: !S.ts.captions, minus: S.ts.minus, dec: S.ts.dec });
    try { return fn(); } finally { RT = was; Object.assign(C.opts, o); }
  }
  function table(head, rows, o) {
    o = o || {};
    const id = 'tb' + (++tableSeq), st = S.ts;
    const rawRows = rows.map(r => r.map(c => isCell(c) ? c.raw !== undefined ? c.raw : c.v : c));
    const extra = [t('loading'), t('std_estimate')];
    const kinds = head.map((h, j) => (o.kinds && o.kinds[j] !== undefined) ? o.kinds[j] : (o.names && j) ? '' : FMT.colKind(h, extra));
    if (o.bounded) kinds.forEach((k, j) => { if (j && k !== 'p' && k !== 'stat' && (o.bounded === true || o.bounded.includes(j))) kinds[j] = 'bounded'; });
    const stub = head[0] === '' && !o.names; // first column lists statistics (fit tables): their rows carry the kind
    TABLES.set(id, { title: o.title || 'table', csv: toCSV(head, rawRows), head, rows: rawRows, kinds });
    // display text of every cell (re-typeset in result output), significance stars split off for decimal alignment
    const stars = new Set(), sigCol = new Set();
    const disp = rows.map(r => {
      const rk = stub ? FMT.colKind(isCell(r[0]) ? r[0].v : r[0]) : '';
      return r.map((c, j) => {
        let v = isCell(c) ? c.v : c; v = v === null || v === undefined ? '' : String(v);
        if (!RT || j === 0) return { v, sig: '' };
        const kind = kinds[j] === 'p' || rk === 'p' ? 'p' : kinds[j] || rk;
        const out = FMT.text(v, kind === 'stat' ? '' : kind, { apa: st.apa, minus: st.minus, pDec: st.pDec, raw: isCell(c) ? c.raw : undefined });
        const m = out.match(FMT.SIG);
        if (m) { stars.add(m[1].length); sigCol.add(j); return { v: out.slice(0, -m[0].length), sig: m[1] }; }
        return { v: out, sig: '' };
      });
    });
    const ital = (h, j) => RT && st.ital && !(o.names && j) ? FMT.italic(h) : esc(h);
    const sp = RT && st.spanners ? FMT.spans(head, { ci: t('apa_ci'), ll: t('apa_ll'), ul: t('apa_ul') }) : null;
    let thead;
    if (sp) thead = `<tr>${sp.map(g => g.sub ? `<th colspan="2" class="span" scope="colgroup">${esc(g.label)}</th>` : `<th rowspan="2" scope="col"${g.from ? ' class="num"' : ''}>${ital(g.label, g.from)}</th>`).join('')}</tr><tr>${sp.filter(g => g.sub).map(g => g.sub.map(x => `<th class="num sub" scope="col">${esc(x)}</th>`).join('')).join('')}</tr>`;
    else thead = `<tr>${head.map((x, j) => `<th scope="col"${j ? ' class="num"' : ''}>${ital(x, j)}</th>`).join('')}</tr>`;
    let h = `<div class="tablewrap${rows.length > 40 ? ' long' : ''}"><table class="grid${o.cls ? ' ' + o.cls : ''}" id="${id}"><thead>${thead}</thead><tbody>`;
    const numish = v => !RT || v === '' || v === '–' || /\d/.test(v) && !/[A-Za-z؀-ۿ]{2}/.test(v);
    rows.forEach((r, i) => {
      h += `<tr${o.rowAttr ? ' ' + o.rowAttr(i) : ''}>` + r.map((c, j) => {
        const d = disp[i][j], sig = sigCol.has(j) ? `<span class="sig">${d.sig}</span>` : '';
        const cls = (isCell(c) && c.cls ? c.cls + ' ' : '') + (j ? numish(d.v) ? 'num' : 'txt' : '');
        if (j === 0 && !isCell(c)) return `<th scope="row">${stub && RT && st.ital ? FMT.italic(d.v) : esc(d.v)}</th>`;
        return `<td class="${cls.trim()}">${esc(d.v)}${sig}</td>`;
      }).join('') + '</tr>';
    });
    h += '</tbody></table></div>';
    const tools = `<span class="ttools"><button class="mini" data-copy="${id}" title="${esc(t('copy_table'))}" aria-label="${esc(t('copy_table'))}">⧉ ${esc(t('copy'))}</button><button class="mini" data-csv="${id}" title="${esc(t('csv'))}" aria-label="${esc(t('csv'))}">CSV</button></span>`;
    const prob = stars.size ? `<p class="tnote prob">${probNote([...stars].sort())}</p>` : '';
    return `<div class="tblock" data-tb="${id}"><div class="tcap"><b class="tnum">${esc(t('apa_table'))}</b>${tools}<i class="ttl">${esc(o.caption || '')}</i></div>${h}<div class="tnotes">${prob}</div></div>`;
  }
  // APA probability note for the significance levels used in a table
  function probNote(levels) {
    const z = S.ts.apa ? '' : '0';
    return `<span dir="ltr">${levels.map(k => `${'*'.repeat(k)}<i>p</i> &lt; ${z}${['.05', '.01', '.001'][k - 1]}.`).join(' ')}</span>`;
  }
  const cell = (v, cls, raw) => ({ v, cls, raw });
  let chartSeq = 0;
  function chart(svg, title) {
    if (!svg) return '';
    const id = 'ch' + (++chartSeq), lab = (svg.match(/aria-label="([^"]*)"/) || [])[1] || '';
    const tools = `<span class="ttools"><button class="mini" data-act="copyfig" title="${esc(t('copy_figure'))}" aria-label="${esc(t('copy_figure'))}">⧉ ${esc(t('copy'))}</button><button class="mini" data-act="svg" aria-label="SVG">SVG</button><button class="mini" data-act="png" aria-label="PNG">PNG</button></span>`;
    return `<figure class="chartbox" id="${id}" data-title="${esc(title || 'chart')}"><div class="fcap"><b class="fnum">${esc(t('apa_figure'))}</b>${tools}<i class="ftl">${lab}</i></div><div class="fbody">${svg}</div></figure>`;
  }
  function card(title, body, opts) {
    opts = opts || {};
    const doc = opts.doc ? `<button class="mini" data-doc="${opts.doc}" title="${esc(t('method_ref'))}">📖</button>` : '';
    const info = opts.doc && methodById(opts.doc) ? `<button class="infobtn" data-info="${opts.doc}" title="${esc(t('info_origin'))}" aria-label="${esc(t('info_origin'))}">!</button>` : '';
    let note = opts.note ? `<p class="note">${opts.note}</p>` : '';
    if (opts.note && RT && S.ts.notesBelow) { // APA: "Note." below the table (the only table of the card) or below the card
      const gen = `<p class="tnote gen"><i>${esc(t('apa_note'))}</i> ${opts.note}</p>`, k = (body.match(/<div class="tnotes">/g) || []).length;
      body = k === 1 ? body.replace('<div class="tnotes">', '<div class="tnotes">' + gen) : body + `<div class="tnotes">${gen}</div>`;
      note = '';
    }
    return `<section class="card" data-title="${esc(title)}"><header><h3>${esc(title)}</h3>${info}${doc}</header>${note}${body}</section>`;
  }
  // "Table n" / "Figure n" numbers per view, titles from the enclosing card (APA title case in English)
  function numberOutput(root, fallback) {
    let nt = 0, nf = 0;
    const title = (el, own) => { const x = own.textContent.trim() || ((el.closest('[data-title]:not(figure)') || {}).dataset || {}).title || fallback || ''; own.textContent = S.lang === 'ar' ? x : FMT.titleCase(x); };
    $$('.tblock, figure.chartbox', root).forEach(b => {
      if (b.classList.contains('tblock')) { b.querySelector('.tnum').textContent = t('apa_table') + ' ' + (++nt); title(b, b.querySelector('.ttl')); }
      else { const n = b.querySelector('.fnum'); if (!n) return; n.textContent = t('apa_figure') + ' ' + (++nf); title(b, b.querySelector('.ftl')); }
    });
  }

  // ---------------------------------------------------------- persistence
  function syncModel() { if (!S.models.length) S.models = [{ name: t('model') + ' 1', model: editor.model }]; S.models[S.cur].model = editor.model; }
  function projectJSON(full) {
    syncModel();
    const p = { format: 'babpls', version: 2, name: S.name, data: { name: S.dataName, csv: S.data ? DATA.toCSV(S.data, { raw: true }) : '', meta: DATA.metaJSON(S.data), fromMatrix: S.fromMatrix }, model: editor.model, models: S.models, cur: S.cur, settings: S.settings, view: editor.view, appearance: { palette: S.ap.palette, decimals: S.ts.dec, tables: S.ts } };
    if (full) { // reports are saved in the project file (not in the browser autosave); history entries that are current results are stored as references
      p.results = S.results;
      p.history = S.history.map(h => { const k = Object.keys(S.results).find(q => S.results[q] === h.r); return k ? { id: h.id, label: h.label, ref: k } : h; });
    }
    return p;
  }
  let saveTimer = null;
  function autosave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      // data beyond about 1.5 million cells cannot fit in browser storage: skip (as a failed write would) instead of freezing
      if (S.data && S.data.n * S.data.vars.length > 1.5e6) return;
      try { localStorage.setItem(STORE, JSON.stringify(projectJSON())); } catch (e) { /* too large or blocked: ignore */ }
    }, 400);
  }
  function loadProject(p) {
    if (!p || (p.format !== 'babpls' && p.format !== 'youpls')) // .youpls.json files from before the rename still open
      throw new Error(t('bad_project'));
    S.name = p.name || 'Untitled'; $('#pname').value = S.name;
    S.settings = Object.assign({}, E.DEFAULTS, p.settings || {});
    S.results = p.results || {}; S.history = (p.history || []).map(h => (h.ref ? { id: h.id, label: h.label, r: S.results[h.ref] } : h)).filter(h => h.r); S.current = null; S.cmp = null;
    S.fromMatrix = (p.data && p.data.fromMatrix) || null;
    if (p.data && p.data.csv && p.data.meta) { try { useData(DATA.fromCSV(p.data.csv, p.data.meta), p.data.name, true); } catch (e) { setData(p.data.csv, p.data.name, true); } }
    else if (p.data && p.data.csv) setData(p.data.csv, p.data.name, true); else { S.data = null; S.ds = null; S.dataName = ''; }
    S.dataVer = 0; Object.values(S.results).forEach(r => { if (r && r.meta) r.meta.dataVer = 0; }); if (DV) DV.reset();
    if (p.appearance) {
      S.ap.palette = p.appearance.palette || 'theme';
      if (p.appearance.tables) S.ts = tsMerge(p.appearance.tables); // projects from before 0.8.2 keep the browser's style; a changed decimals setting still applies
      else if (isFinite(p.appearance.decimals) && +p.appearance.decimals !== 3) { S.ts.dec = +p.appearance.decimals; S.ts.preset = 'custom'; }
      applyAppearance(); applyTS();
    }
    S.models = p.models && p.models.length ? p.models : [{ name: t('model') + ' 1', model: p.model }]; S.cur = Math.min(p.cur || 0, S.models.length - 1);
    editor.history = []; editor.setModel(S.models[S.cur].model);
    if (p.view) editor.view = p.view;
    editor.render(); refreshAll();
  }

  // ------------------------------------------------------------------ data
  // The editable dataset S.data (js/data.js: variables with types, labels, missing values) is the source; S.ds, the
  // dataset every analysis and the worker receive, is rebuilt from it after each change (user-missing values as NaN,
  // categories coded 1..k, cases outside the filter left out).
  function setData(text, name, quiet) {
    let ds;
    try { ds = E.parseCSV(text); } catch (e) { toast(t('csv_error') + ': ' + e.message, 'bad'); return false; }
    return useData(DATA.fromDS(ds), name, quiet);
  }
  function useData(D, name, quiet) {
    D.readOnly = !!S.fromMatrix;
    S.data = D; S.dataName = name || 'data.csv'; S.dataSel = null;
    S.ds = DATA.toDS(D); S.desc = null; S.dataVer++;
    if (DV) DV.reset();
    if (!quiet) { toast(t('data_loaded', { n: D.n, k: D.vars.length })); autosave(); }
    refreshAll(); return true;
  }
  // after an edit of S.data (data editor, transformations, added scores): new analysis dataset, stale results, autosave
  function dataChanged(o) {
    o = o || {};
    S.ds = S.data ? DATA.toDS(S.data) : null; S.desc = null; S.dataVer++;
    if (S.dataSel !== null && (!S.ds || S.dataSel >= S.ds.names.length)) S.dataSel = null;
    S.selCols = S.selCols.filter(n => S.ds && S.ds.names.includes(n));
    autosave();
    if (S.view === 'model') { renderIndicators(); renderProps(); }
    if (!o.keepView && S.view === 'data' && DV) DV.refresh();
    updUndo();
  }
  // per-column descriptives, cached by column (a cell edit recomputes one column only)
  const DESC = new WeakMap();
  function describeDS(ds) {
    return ds.names.map((nm, j) => {
      let d = DESC.get(ds.cols[j]); if (!d) { d = E.describe({ names: [nm], cols: [ds.cols[j]], kinds: [ds.kinds[j]] })[0]; DESC.set(ds.cols[j], d); }
      return Object.assign({}, d, { name: nm });
    });
  }
  // measurement level decides where a variable is offered: scale/ordinal numbers as numeric variables,
  // nominal/ordinal and categorical variables as grouping factors
  const isNumVar = j => S.ds.kinds[j] === 'num' && (!S.ds.measures || S.ds.measures[j] !== 'nominal');
  const isCatVar = j => S.ds.kinds[j] === 'cat' || (S.ds.measures ? S.ds.measures[j] !== 'scale' : new Set(Array.from(S.ds.cols[j]).filter(x => !isNaN(x))).size <= 12);
  const numNames = () => S.ds ? S.ds.names.filter((n, j) => isNumVar(j)) : [];
  const catNames = () => S.ds ? S.ds.names.filter((n, j) => isCatVar(j)) : [];
  function renderData() {
    const el = $('#dataview');
    el.classList.remove('dvmode');
    if (!S.ds) { el.innerHTML = welcome(); return; }
    if (DV) { DV.render(el); return; }
    el.innerHTML = summaryHTML();
  }
  // the descriptive summary (Summary tab of the data editor)
  function summaryHTML() {
    const ds = S.ds, d = S.desc || (S.desc = describeDS(ds));
    let h = `<div class="datahead"><span class="pill">${t('rows')}: ${ds.n}</span><span class="pill">${t('variables')}: ${ds.names.length}</span><span class="pill">${t('missing')}: ${d.reduce((a, x) => a + x.missing, 0)}</span></div>`;
    const descRows = d.map(x => [x.name, x.kind === 'cat' ? t('categorical') : t('numeric'), x.n, x.missing, f(x.mean), f(x.median), f(x.min), f(x.max), f(x.sd), f(x.kurtosis), f(x.skewness)]);
    h += card(t('descriptives'), `<p class="note">${t('click_var')}</p>` + table([t('variable'), t('type'), 'N', t('missing'), t('mean'), t('median'), t('min'), t('max'), t('sd'), t('kurtosis'), t('skewness')], descRows, { title: 'descriptives', cls: 'clickable', rowAttr: i => `data-var="${i}"` }), { doc: 'descriptives' });
    if (S.dataSel !== null) {
      const j = S.dataSel, v = Array.from(ds.cols[j]).filter(x => !isNaN(x));
      let extra = '';
      if (ds.kinds[j] === 'cat') {
        const counts = ds.labels[j].map((l, q) => ({ label: l, value: v.filter(x => x === q + 1).length }));
        extra = chart(C.bars(counts, { title: ds.names[j] }), ds.names[j]);
      } else extra = chart(C.histogram(v, { title: ds.names[j], marks: [{ value: E.mean(v), label: t('mean') }] }), ds.names[j]);
      h += card(t('distribution') + ': ' + ds.names[j], extra);
    }
    const num = ds.names.map((n, j) => j).filter(j => isNumVar(j)).slice(0, 40);
    if (num.length > 1) {
      const R = num.map(a => num.map(b => {
        const x = [], y = []; for (let i = 0; i < ds.n; i++) { const p = ds.cols[a][i], q = ds.cols[b][i]; if (!isNaN(p) && !isNaN(q)) { x.push(p); y.push(q); } }
        return a === b ? 1 : E.corr(x, y);
      }));
      const names = num.map(j => ds.names[j]);
      h += card(t('correlations'), chart(C.heatmap(names, names, R, { lower: true }), 'correlations') + table([''].concat(names), names.map((n, i) => [n].concat(R[i].map(x => f(x)))), { title: 'correlations' }));
    }
    const prev = Math.min(ds.n, 200);
    const rows = []; for (let i = 0; i < prev; i++) rows.push([String(i + 1)].concat(ds.cols.map((c, j) => isNaN(c[i]) ? '' : ds.kinds[j] === 'cat' ? ds.labels[j][c[i] - 1] : c[i])));
    h += card(t('preview', { n: prev }), table(['#'].concat(ds.names), rows, { title: 'data' }));
    return h;
  }
  function welcome() {
    const card3 = (act, icon, title, desc, alt) => `<div class="wcard${act === 'example' ? ' main' : ''}"><button data-act="${act}"><span class="wic" aria-hidden="true">${icon}</span><b>${esc(t(title))}</b><small>${esc(t(desc))}</small></button>${alt ? `<button class="link" data-act="${alt[0]}">${esc(t(alt[1]))}</button>` : ''}</div>`;
    return `<div class="welcome"><img src="assets/logo.svg" alt="" width="84" height="84"><h1>BabPls</h1><p>${t('tagline')}</p>
      <div class="wcards">${card3('example', '▶', 'w_try', 'w_try_d', ['examples', 'w_try_alt'])}${card3('import', '⤒', 'w_import', 'w_import_d', ['covimport', 'w_import_alt'])}${card3('open', '📂', 'w_open', 'w_open_d')}</div>
      <ol class="steps"><li>${t('step1')}</li><li>${t('step2')}</li><li>${t('step3')}</li><li>${t('step4')}</li></ol></div>`;
  }
  // "Model 1" saved by an English session reads "نموذج 1" in Arabic (display only; renamed models keep their names)
  function modelLabel(n) { const m = /^(?:Model|نموذج) (\d+)$/.exec(n || ''); return m ? t('model') + ' ' + m[1] : n; }

  // ------------------------------------------------------ indicator list
  function owners() {
    const o = {}; editor.model.constructs.forEach(c => c.indicators.forEach(n => { (o[n] = o[n] || []).push(c.name); })); return o;
  }
  function renderIndicators() {
    const el = $('#indlist'), q = ($('#indsearch').value || '').toLowerCase();
    if (!S.ds) { el.innerHTML = `<p class="note">${t('no_data')}</p>`; return; }
    const own = owners(), vis = S.ds.names.map((n, j) => ({ n, j })).filter(x => isNumVar(x.j) && (!q || x.n.toLowerCase().includes(q)));
    const li = ({ n }) => `<li draggable="true" data-col="${esc(n)}" class="${S.selCols.includes(n) ? 'sel' : ''}${own[n] ? ' used' : ''}" tabindex="0"><span>${esc(n)}</span>${own[n] && own[n].length > 1 ? `<small>${esc(own[n].join(', '))}</small>` : ''}</li>`;
    const free = vis.filter(x => !own[x.n]), groups = editor.model.constructs.map(c => ({ c, items: vis.filter(x => own[x.n] && own[x.n][0] === c.name) })).filter(g => g.items.length);
    const head = (txt, n, cls) => `<li class="ihead${cls ? ' ' + cls : ''}" aria-hidden="true">${esc(txt)} <span>${n}</span></li>`;
    el.innerHTML = (free.length ? head(t('ind_free'), free.length, 'free') + free.map(li).join('') : '') +
      groups.map(g => head(g.c.name, g.items.length) + g.items.map(li).join('')).join('') || `<p class="note">${t('no_match')}</p>`;
  }

  // ------------------------------------------------------ properties panel
  // The analysis path (data -> model -> measurement -> significance -> report), with one button for the next step
  function freshFor(r) { return !!r && sig(r.meta.model) === sig(editor.model) && r.meta.dataVer === S.dataVer; }
  function workflowHTML(errs) {
    const m = editor.model, pls = freshFor(S.results.pls) || freshFor(S.results.plsc), boot = freshFor(S.results.bootstrap);
    const steps = [
      { k: 'data', done: !!S.ds, btn: S.ds ? null : `<button class="primary" data-act="import">${t('import_csv')}</button>` },
      { k: 'model', done: !!S.ds && m.constructs.length > 1 && m.paths.length > 0 && !errs.length },
      { k: 'measure', done: pls, btn: `<button class="primary" data-run="pls">${t('wf_run_pls')}</button>` },
      { k: 'struct', done: boot, btn: `<button class="primary" data-run="bootstrap">${t('wf_run_boot')}</button>` },
      { k: 'report', done: false, btn: `<button class="primary" data-act="wfreport">${t('wf_report_btn')}</button>` }];
    const cur = steps.findIndex(x => !x.done);
    return `<div class="wf"><h3>${t('wf_title')}</h3><ol>${steps.map((x, i) => `<li class="${x.done ? 'done' : i === cur ? 'cur' : 'todo'}"><span class="wfn" aria-hidden="true">${x.done ? '✓' : i + 1}</span><div><b>${t('wf_' + x.k)}</b>${i === cur ? `<p class="note">${t('wf_' + x.k + '_hint')}</p>${x.btn || ''}` : ''}</div></li>`).join('')}</ol></div>`;
  }
  function renderProps() {
    const el = $('#props'), s = editor.sel, m = editor.model;
    editor._elSnap = false;
    if (editor.multi.length > 1) {
      const cnt = {}; editor.multi.forEach(o => { cnt[o.type] = (cnt[o.type] || 0) + 1; });
      el.innerHTML = `<h3>${t('multi_sel', { n: editor.multi.length })}</h3><p class="note">${Object.entries(cnt).map(([k, v]) => t('multi_' + k, { n: v })).join(' · ')}</p><p class="note">${t('multi_hint')}</p><button data-act="delete" class="danger">${t('delete')}</button>`;
      return;
    }
    if (!s) {
      const errs = S.ds ? E.validate(m, S.ds) : [];
      el.innerHTML = workflowHTML(errs) + `<h3>${t('model')}</h3><p class="note">${t('model_summary', { c: m.constructs.length, p: m.paths.length, i: m.interactions.length })}</p>
        ${errs.length ? `<ul class="errs">${errs.map(e => `<li>${esc(errText(e))}</li>`).join('')}</ul>` : (m.constructs.length ? `<p class="ok">${t('model_ok')}</p>` : '')}
        <p class="note">${t('hint_editor')}</p><button data-act="prefix">${t('auto_prefix')}</button>`;
      return;
    }
    if (s.type === 'construct') {
      const c = editor.byId(s.id); if (!c) return;
      el.innerHTML = `<h3>${t('construct')}</h3>
        <label>${t('name')}<input id="p_name" value="${esc(c.name)}"></label>
        <label>${t('measurement')}<select id="p_mode"><option value="A"${c.mode === 'A' ? ' selected' : ''}>${t('mode_a')}</option><option value="B"${c.mode === 'B' ? ' selected' : ''}>${t('mode_b')}</option></select></label>
        <label>${t('ind_side')}<select id="p_side">${['left', 'right', 'top', 'bottom'].map(x => `<option value="${x}"${c.side === x ? ' selected' : ''}>${t('side_' + x)}</option>`).join('')}</select></label>
        <h4>${t('indicators')} (${c.indicators.length})</h4>
        <ul class="chips">${c.indicators.map(n => `<li>${esc(n)}<button class="x" data-rmind="${esc(n)}" aria-label="${t('remove')}">×</button></li>`).join('') || `<li class="note">${t('drop_here')}</li>`}</ul>
        <button data-act="assign" ${S.selCols.length ? '' : 'disabled'}>${t('assign_selected', { n: S.selCols.length })}</button>
        ${elStyleHTML(s)}
        <button class="danger" data-act="delete">${t('delete')}</button>`;
      $('#p_name').addEventListener('change', e => { const v = e.target.value.trim(); if (!v) return; if (m.constructs.some(o => o !== c && o.name === v)) { toast(t('name_taken'), 'bad'); e.target.value = c.name; return; } editor.snapshot(); c.name = v; editor.changed(); });
      $('#p_mode').addEventListener('change', e => { editor.snapshot(); c.mode = e.target.value; editor.changed(); });
      $('#p_side').addEventListener('change', e => { editor.snapshot(); c.side = e.target.value; delete c.ipos; editor.changed(); });
    } else if (s.type === 'path') {
      const p = m.paths.find(x => x.id === s.id); if (!p) return;
      const a = editor.byId(p.from), b = editor.byId(p.to);
      const mods = m.constructs.filter(c => c.id !== p.from && c.id !== p.to);
      el.innerHTML = `<h3>${t('path')}</h3><p><b>${esc(a.name)}</b> → <b>${esc(b.name)}</b></p>
        <h4>${t('moderation')}</h4><p class="note">${t('moderation_note')}</p>
        <label>${t('moderator')}<select id="p_mod">${mods.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></label>
        <button data-act="addmod" ${mods.length ? '' : 'disabled'}>${t('add_moderator')}</button>
        <h4>${t('nonlinear')}</h4><p class="note">${t('quadratic_hint')}</p><button data-act="addquad">${t('add_quadratic')}</button>
        ${elStyleHTML(s)}
        <button class="danger" data-act="delete">${t('delete')}</button>`;
    } else if (s.type === 'inter') {
      const it = editor.byId(s.id); if (!it) return;
      el.innerHTML = `<h3>${t('interaction')}</h3><label>${t('name')}<input id="p_iname" value="${esc(it.name)}"></label>
        <p class="note">${t('two_stage')}</p><button class="danger" data-act="delete">${t('delete')}</button>`;
      $('#p_iname').addEventListener('change', e => { const v = e.target.value.trim(); if (!v) return; editor.snapshot(); it.name = v; editor.changed(); });
    } else if (s.type === 'note') {
      const n = (m.notes || []).find(x => x.id === s.id); if (!n) return;
      el.innerHTML = `<h3>${t('note')}</h3><label>${t('note_text')}<textarea id="p_note" rows="5" dir="auto">${esc(n.text)}</textarea></label><button class="danger" data-act="delete">${t('delete')}</button>`;
      $('#p_note').addEventListener('change', e => { editor.snapshot(); n.text = e.target.value; editor.render(); autosave(); });
    } else if (s.type === 'ecov') {
      const e = (m.ecov || []).find(x => x.id === s.id); if (!e) return;
      el.innerHTML = `<h3>${t('ecov')}</h3><p><b>${esc(e.a)}</b> ↔ <b>${esc(e.b)}</b></p><p class="note">${t('ecov_note')}</p><button class="danger" data-act="delete">${t('delete')}</button>`;
    } else if (s.type === 'indicator') {
      el.innerHTML = `<h3>${t('indicator')}</h3><p><b>${esc(s.name)}</b></p><button class="danger" data-act="delete">${t('remove_from_construct')}</button>`;
    }
  }
  function errText(e) { return t('err_' + e.code, { name: e.name || '' }); }

  // ------------------------------------------------------------- analyses
  const TASKS = {
    pls: { doc: 'pls', title: 'an_pls', fields: ['scheme', 'missing', 'maxIter', 'weightVar', 'interMethod'] },
    plsc: { doc: 'plsc', title: 'an_plsc', task: 'pls', fields: ['scheme', 'missing', 'maxIter', 'weightVar', 'interMethod'], preset: { consistent: true } },
    bootstrap: { doc: 'bootstrap', title: 'an_bootstrap', fields: ['samples', 'ci', 'test', 'alpha', 'seed', 'scheme', 'missing', 'consistent', 'weightVar', 'interMethod'] },
    blindfolding: { doc: 'blindfolding', title: 'an_blindfolding', fields: ['distance', 'scheme', 'missing'] },
    predict: { doc: 'predict', title: 'an_predict', fields: ['folds', 'reps', 'seed', 'scheme', 'missing'] },
    ipma: { doc: 'ipma', title: 'an_ipma', fields: ['target', 'scaleMin', 'scaleMax', 'scheme', 'missing'] },
    mga: { doc: 'mga', title: 'an_mga', fields: ['groupVar', 'permutations', 'bootSamples', 'seed', 'scheme', 'missing', 'consistent'] },
    nca: { doc: 'nca', title: 'an_nca', fields: ['permutations', 'scheme', 'missing'] },
    regression: { doc: 'regression', title: 'an_regression', fields: ['regY', 'regX', 'regBoot', 'seed'], noModel: true },
    cca: { doc: 'cca', title: 'an_cca', fields: ['samples', 'seed', 'scheme', 'missing'] },
    cbsemmg: { doc: 'cbsemmg', title: 'an_cbsemmg', fields: ['groupVar', 'missing'] },
    compare: { doc: 'modelselection', title: 'an_compare', fields: ['cmpMethod', 'scheme', 'missing'], noModel: true },
    cbsem: { doc: 'cbsem', title: 'an_cbsem', fields: ['cbBoot', 'seed', 'missing'] },
    gsca: { doc: 'gsca', title: 'an_gsca', fields: ['samples', 'seed', 'missing'] },
    cvpat: { doc: 'cvpat', title: 'an_cvpat', fields: ['folds', 'reps', 'seed', 'scheme', 'missing'] },
    logistic: { doc: 'logistic', title: 'an_logistic', fields: ['logY', 'logX'], noModel: true },
    samplesize: { doc: 'samplesize', title: 'an_samplesize', fields: ['ssPmin', 'ssAlpha', 'ssPower'], noModel: true, noData: true },
    fimix: { doc: 'fimix', title: 'an_fimix', fields: ['maxK', 'K', 'starts', 'seed', 'scheme', 'missing'] },
    pos: { doc: 'pos', title: 'an_pos', fields: ['K', 'starts', 'seed', 'scheme', 'missing'] },
    cta: { doc: 'cta', title: 'an_cta', fields: ['samples', 'alpha', 'seed', 'missing'] },
    copula: { doc: 'copula', title: 'an_copula', fields: ['samples', 'seed', 'scheme', 'missing'] },
    process: { doc: 'process', title: 'an_process', fields: ['pmodel', 'procX', 'procM', 'procW', 'procY', 'samples', 'seed', 'center'], noModel: true }
  };
  const DEF = { samples: 5000, ci: 'percentile', test: 'two', alpha: 0.05, seed: 1, distance: 7, folds: 10, reps: 10, permutations: 1000, scaleMin: '', scaleMax: '', maxK: 4, K: 2, starts: 10, pmodel: 4, center: true, weightVar: '', bootSamples: 1000, cbBoot: 0, ssPmin: 0.2, ssAlpha: 0.05, ssPower: 0.8, regBoot: 0, cmpMethod: 'pls' };
  PLUGINS.forEach(p => Object.keys(p.tasks || {}).forEach(k => { TASKS[k] = Object.assign({ plugin: p.id }, p.tasks[k]); Object.assign(DEF, p.tasks[k].defaults || {}); }));
  function fieldHTML(k, task) {
    const st = Object.assign({}, S.settings, DEF, (TASKS[task] && TASKS[task].defaults) || {}, S['last_' + task] || {});
    if (PFIELDS[k]) return PFIELDS[k](fieldCtx(k, st));
    const num = (min, max, step) => `<input type="number" name="${k}" value="${esc(st[k])}" min="${min}" max="${max}" step="${step || 1}">`;
    const pick = v => ((Array.isArray(st[k]) ? st[k].includes(v) : String(st[k]) === String(v)) ? ' selected' : '');
    const opt = (vals) => `<select name="${k}">${vals.map(v => `<option value="${v}"${String(st[k]) === String(v) ? ' selected' : ''}>${t('opt_' + v)}</option>`).join('')}</select>`;
    let ctrl;
    switch (k) {
      case 'scheme': ctrl = opt(['path', 'factor', 'centroid']); break;
      case 'interMethod': ctrl = opt(['twostage', 'product', 'orthogonal']) + `<small>${t('inter_method_hint')}</small>`; break;
      case 'missing': ctrl = opt(['mean', 'casewise']); break;
      case 'maxIter': ctrl = num(10, 100000); break;
      case 'consistent': return `<label class="check"><input type="checkbox" name="consistent"${st.consistent ? ' checked' : ''}> ${t('f_consistent')}</label>`;
      case 'samples': ctrl = num(50, 100000, 50); break;
      case 'ci': ctrl = opt(['percentile', 'bca']); break;
      case 'test': ctrl = opt(['two', 'one']); break;
      case 'alpha': ctrl = num(0.001, 0.5, 'any'); break;
      case 'seed': ctrl = num(0, 2147483647); break;
      case 'distance': ctrl = num(5, 25); break;
      case 'folds': ctrl = num(2, 50); break;
      case 'reps': ctrl = num(1, 100); break;
      case 'permutations': ctrl = num(20, 100000, 10); break;
      case 'scaleMin': case 'scaleMax': ctrl = `<input type="number" name="${k}" value="${esc(st[k])}" placeholder="${t('auto')}">`; break;
      case 'target': {
        // default: a final outcome (endogenous construct without successors)
        const endo = editor.model.constructs.filter(c => editor.model.paths.some(p => p.to === c.id));
        const fin = endo.filter(c => !editor.model.paths.some(p => p.from === c.id)).map(c => c.id);
        const pick = endo.some(c => c.id === st.target) ? st.target : fin[fin.length - 1];
        ctrl = `<select name="target">${endo.map(c => `<option value="${c.id}"${c.id === pick ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select>`; break;
      }
      case 'groupVar': {
        const cats = S.ds.names.filter((n, j) => { if (!isCatVar(j)) return false; const v = new Set(Array.from(S.ds.cols[j]).filter(x => !isNaN(x))); return v.size >= 2 && v.size <= 12; });
        ctrl = `<select name="groupVar">${cats.map(n => `<option${pick(n)}>${esc(n)}</option>`).join('')}</select>`;
        return `<label>${t('f_groupVar')}${ctrl}</label><div id="groupPick"></div>`;
      }
      case 'bootSamples': ctrl = num(0, 100000, 1); break;
      case 'regBoot': ctrl = num(0, 100000, 1); break;
      case 'cmpMethod': ctrl = `<select name="cmpMethod">${['pls', 'cbsem'].map(v => `<option value="${v}"${st.cmpMethod === v ? ' selected' : ''}>${t('cmp_' + v)}</option>`).join('')}</select><small>${t('cmp_models_hint', { n: S.models.length })}</small>`; break;
      case 'cbBoot': ctrl = num(0, 100000, 1); break;
      case 'ssPmin': ctrl = num(0.01, 1, 'any'); break;
      case 'ssAlpha': ctrl = `<select name="ssAlpha">${[0.01, 0.05, 0.1].map(v => `<option${+st.ssAlpha === v ? ' selected' : ''}>${v}</option>`).join('')}</select>`; break;
      case 'ssPower': ctrl = `<select name="ssPower">${[0.8, 0.9, 0.95].map(v => `<option${+st.ssPower === v ? ' selected' : ''}>${v}</option>`).join('')}</select>`; break;
      case 'logY': { const bin = S.ds.names.filter((n, j) => new Set(Array.from(S.ds.cols[j]).filter(x => !isNaN(x))).size === 2); ctrl = `<select name="logY">${bin.map(v => `<option${pick(v)}>${esc(v)}</option>`).join('')}</select><small>${t('binary_hint')}</small>`; break; }
      case 'logX': ctrl = `<select name="logX" multiple size="8">${processVars().map(v => `<option${pick(v)}>${esc(v)}</option>`).join('')}</select><small>${t('multi_hint')}</small>`; break;
      case 'maxK': ctrl = num(2, 10); break;
      case 'K': ctrl = num(2, 10); break;
      case 'starts': ctrl = num(1, 100); break;
      case 'center': return `<label class="check"><input type="checkbox" name="center"${st.center ? ' checked' : ''}> ${t('f_center')}</label>`;
      case 'weightVar': ctrl = `<select name="weightVar"><option value="">${t('none')}</option>${numNames().map(n => `<option${st.weightVar === n ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select>`; break;
      case 'pmodel': ctrl = `<select name="pmodel">${[4, 6, 1, 7, 14].map(v => `<option value="${v}"${+st.pmodel === v ? ' selected' : ''}>${t('pm_' + v)}</option>`).join('')}</select>`; break;
      case 'procX': case 'procY': case 'procW': case 'procM': {
        const vars = processVars(), multi = k === 'procM';
        ctrl = `<select name="${k}"${multi ? ' multiple size="6"' : ''}>${k === 'procW' ? `<option value="">${t('none')}</option>` : ''}${vars.map(v => `<option${pick(v)}>${esc(v)}</option>`).join('')}</select>${multi ? `<small>${t('multi_hint')}</small>` : ''}`; break;
      }
      case 'regY': ctrl = `<select name="regY">${numNames().map(n => `<option${pick(n)}>${esc(n)}</option>`).join('')}</select>`; break;
      case 'regX': ctrl = `<select name="regX" multiple size="8">${numNames().map(n => `<option${pick(n)}>${esc(n)}</option>`).join('')}</select><small>${t('multi_hint')}</small>`; break;
    }
    return `<label>${t('f_' + k)}${ctrl}</label>`;
  }
  function groupPicker(dlg) {
    const sel = $('select[name=groupVar]', dlg), box = $('#groupPick', dlg); if (!sel) return;
    const draw = () => {
      const j = S.ds.names.indexOf(sel.value); if (j < 0) { box.innerHTML = ''; return; }
      const vals = Array.from(new Set(Array.from(S.ds.cols[j]).filter(x => !isNaN(x)))).sort((a, b) => a - b);
      const nm = v => S.ds.labels[j] ? S.ds.labels[j][v - 1] : String(v);
      const cnt = v => Array.from(S.ds.cols[j]).filter(x => x === v).length;
      const o = vals.map(v => `<option value="${v}">${esc(nm(v))} (n=${cnt(v)})</option>`).join('');
      box.innerHTML = `<label>${t('f_groupA')}<select name="gA">${o}</select></label><label>${t('f_groupB')}<select name="gB">${o}</select></label>`;
      if (vals.length > 1) $('select[name=gB]', box).selectedIndex = 1;
    };
    sel.addEventListener('change', draw); draw();
  }
  // helpers handed to plugin field renderers
  function fieldCtx(k, st) {
    const nums = numNames, cats = catNames;
    const sel = (v, x) => ((Array.isArray(v) ? v.includes(x) : String(v) === String(x)) ? ' selected' : '');
    return {
      key: k, st, value: st[k], t, esc, S, E, nums, cats, all: () => S.ds ? S.ds.names.slice() : [], lvs: () => processVars().filter(v => v.startsWith('LV: ')),
      label: (inner, key) => `<label>${t(key || 'f_' + k)}${inner}</label>`,
      num: (min, max, step) => `<label>${t('f_' + k)}<input type="number" name="${k}" value="${esc(st[k] === undefined ? '' : st[k])}" min="${min}" max="${max}" step="${step || 1}"></label>`,
      select: (vals, o) => { o = o || {}; const lab = o.labels || (v => t('opt_' + v)); return `<label>${t(o.key || 'f_' + k)}<select name="${k}"${o.multiple ? ` multiple size="${o.size || 8}"` : ''}>${o.none ? `<option value="">${t('none')}</option>` : ''}${vals.map(v => `<option value="${esc(v)}"${sel(st[k], v)}>${esc(lab(v))}</option>`).join('')}</select>${o.multiple ? `<small>${t('multi_hint')}</small>` : ''}${o.hint ? `<small>${esc(o.hint)}</small>` : ''}</label>`; },
      vars: (o) => { o = o || {}; const list = o.list || nums(); return `<label>${t(o.key || 'f_' + k)}<select name="${k}"${o.multiple ? ` multiple size="${o.size || 8}"` : ''}>${o.none ? `<option value="">${t('none')}</option>` : ''}${list.map(v => `<option${sel(st[k], v)}>${esc(v)}</option>`).join('')}</select>${o.multiple ? `<small>${t('multi_hint')}</small>` : ''}</label>`; },
      check: () => `<label class="check"><input type="checkbox" name="${k}"${st[k] ? ' checked' : ''}> ${t('f_' + k)}</label>`,
      text: (ph) => `<label>${t('f_' + k)}<input name="${k}" value="${esc(st[k] === undefined ? '' : st[k])}" placeholder="${esc(ph || '')}"></label>`
    };
  }
  function openRun(kind) {
    const def = TASKS[kind];
    if (!S.ds && !def.noData) { toast(t('no_data'), 'bad'); return; }
    if (S.fromMatrix && !['pls', 'plsc', 'cbsem', 'compare', 'samplesize'].includes(kind) && !def.matrixOK) { toast(t('matrix_only'), 'bad'); return; }
    if (kind === 'compare') { syncModel(); if (S.models.length < 2) { toast(t('compare_two_models'), 'bad'); return; } }
    if (!def.noModel) {
      const errs = E.validate(editor.model, S.ds);
      if (errs.length) { toast(errText(errs[0]), 'bad'); setView('model'); return; }
    }
    const dlg = $('#rundlg');
    $('#runtitle').innerHTML = esc(t(def.title)) + (def.doc && methodById(def.doc) ? ` <button type="button" class="infobtn" data-info="${def.doc}" title="${esc(t('info_origin'))}" aria-label="${esc(t('info_origin'))}">!</button>` : '');
    $('#rundesc').textContent = t(def.title + '_d');
    $('#runfields').innerHTML = def.fields.map(k => fieldHTML(k, kind)).join('');
    groupPicker(dlg);
    dlg.dataset.kind = kind;
    dlg.showModal();
  }
  function readForm(dlg, kind) {
    const fd = {}; $$('input,select,textarea', $('#runfields')).forEach(el => {
      if (el.type === 'checkbox') fd[el.name] = el.checked;
      else if (el.multiple) fd[el.name] = Array.from(el.selectedOptions).map(o => o.value);
      else fd[el.name] = el.value;
    });
    S['last_' + kind] = fd;
    const settings = Object.assign({}, S.settings, {
      scheme: fd.scheme || S.settings.scheme, missing: fd.missing || S.settings.missing,
      maxIter: fd.maxIter ? +fd.maxIter : S.settings.maxIter, consistent: !!fd.consistent, weightVar: fd.weightVar || undefined, interMethod: fd.interMethod || 'twostage'
    }, TASKS[kind].preset || {});
    if (fd.scheme) { S.settings.scheme = fd.scheme; S.settings.missing = fd.missing || S.settings.missing; }
    const opts = {
      samples: +fd.samples || 5000, ci: fd.ci, test: fd.test, alpha: +fd.alpha || 0.05, seed: +fd.seed || 0,
      distance: +fd.distance || 7, folds: +fd.folds || 10, reps: +fd.reps || 10, permutations: +fd.permutations || 1000,
      target: fd.target, groupVar: fd.groupVar, y: fd.regY, x: fd.regX,
      maxK: +fd.maxK || 4, K: +fd.K || 2, starts: +fd.starts || (kind === 'pos' ? 5 : 10), pmodel: +fd.pmodel || 4, center: !!fd.center,
      ...(kind === 'process' ? { x: fd.procX, y: fd.procY, m: fd.procM || [], w: fd.procW || undefined } : {}),
      ...(kind === 'logistic' ? { y: fd.logY, x: fd.logX || [] } : {}),
      ...(kind === 'cbsem' ? { samples: S.fromMatrix ? 0 : +fd.cbBoot || 0 } : {}),
      ...(kind === 'regression' ? { samples: +fd.regBoot || 0 } : {}),
      method: fd.cmpMethod || 'pls',
      ...(kind === 'samplesize' ? sampleSizeInputs(fd) : {}),
      bootSamples: fd.bootSamples === undefined ? 1000 : +fd.bootSamples
    };
    if (fd.gA !== undefined) opts.groups = [+fd.gA, +fd.gB];
    if (TASKS[kind].plugin) { opts.fd = fd; const p = PLUGINS.find(x => x.id === TASKS[kind].plugin); if (p && p.readForm) Object.assign(opts, p.readForm(fd, kind, { S, E, editor, processVars })); }
    if (kind === 'ipma' && (fd.scaleMin !== '' || fd.scaleMax !== '')) {
      opts.ranges = {}; editor.model.constructs.forEach(c => c.indicators.forEach(n => { opts.ranges[n] = { min: fd.scaleMin === '' ? NaN : +fd.scaleMin, max: fd.scaleMax === '' ? NaN : +fd.scaleMax }; }));
    }
    return { settings, opts };
  }

  // Worker with main-thread fallback (file:// pages cannot start workers in some browsers).
  let worker = null, jobSeq = 0; const jobs = {};
  function getWorker() {
    if (worker !== null) return worker;
    try {
      worker = new Worker('js/worker.js');
      worker.onmessage = ev => { const j = jobs[ev.data.id]; if (!j) return; if ('progress' in ev.data) j.progress(ev.data.progress); else { delete jobs[ev.data.id]; ev.data.error ? j.reject(ev.data) : j.resolve(ev.data.result); } };
      worker.onerror = () => { worker.terminate(); worker = false; Object.values(jobs).forEach(j => j.retry()); };
    } catch (e) { worker = false; }
    return worker;
  }
  function runTask(task, model, settings, opts, progress) {
    return new Promise((resolve, reject) => {
      const local = () => setTimeout(() => {
        try {
          let r;
          const fn = { pls: () => E.runPLS(S.ds, model, settings), bootstrap: () => E.bootstrap(S.ds, model, settings, opts), blindfolding: () => E.blindfolding(S.ds, model, settings, opts), predict: () => E.plspredict(S.ds, model, settings, opts), ipma: () => E.ipma(S.ds, model, settings, opts), mga: () => E.mgaFull(S.ds, model, settings, opts), nca: () => E.nca(S.ds, model, settings, opts), regression: () => E.regression(S.ds, opts), gsca: () => E.gsca(S.ds, model, settings, opts), cvpat: () => E.cvpat(S.ds, model, settings, opts), logistic: () => E.logistic(S.ds, model, settings, opts), samplesize: () => E.sampleSize(opts), cbsem: () => E.cbsemModerated(S.ds, model, settings, opts), cca: () => E.fitTest(S.ds, model, settings, opts), cbsemmg: () => E.cbsemMG(S.ds, model, settings, opts), compare: () => E.compareModels(S.ds, opts.models, settings, opts), fimix: () => E.fimix(S.ds, model, settings, opts), pos: () => E.pos(S.ds, model, settings, opts), cta: () => E.cta(S.ds, model, settings, opts), copula: () => E.copula(S.ds, model, settings, opts), process: () => E.processModel(S.ds, model, settings, opts) }[task] || (E.tasks && E.tasks[task] ? () => E.tasks[task](S.ds, model, settings, opts) : null);
          if (!fn) throw new Error('unknown task ' + task);
          r = fn(); resolve(r);
        } catch (e) { reject({ error: e.message, details: e.details }); }
      }, 60);
      const w = getWorker();
      if (!w) { local(); return; }
      const id = ++jobSeq;
      jobs[id] = { resolve, reject, progress, retry: local };
      w.postMessage({ id, task, ds: S.ds, model, settings, opts });
    });
  }
  async function run(kind) {
    const dlg = $('#rundlg'); const { settings, opts } = readForm(dlg, kind); dlg.close();
    const task = TASKS[kind].task || kind;
    syncModel();
    const model = JSON.parse(JSON.stringify(editor.model));
    if (kind === 'compare') opts.models = S.models.map(x => ({ name: x.name, model: JSON.parse(JSON.stringify(x.model)) }));
    const bar = $('#busy'); bar.hidden = false; $('#busytext').textContent = t(TASKS[kind].title) + '…'; $('#busybar').style.width = '0%';
    const t0 = performance.now(), ver = S.dataVer;
    try {
      const r = await runTask(task, model, settings, opts, p => { $('#busybar').style.width = Math.round(p * 100) + '%'; });
      if (opts.models) delete opts.models;
      r.meta = { kind, model, modelName: (S.models[S.cur] || {}).name, settings, opts, time: new Date().toISOString(), ms: Math.round(performance.now() - t0), dataVer: S.dataVer };
      S.results[kind] = r; S.current = kind; S.section = null; S.cmp = null;
      S.history.unshift({ id: Date.now(), label: t(TASKS[kind].title) + ' · ' + r.meta.modelName + ' · ' + new Date().toLocaleTimeString(), r }); if (S.history.length > 30) S.history.pop();
      if (['pls', 'plsc', 'bootstrap', 'cbsem'].includes(kind)) applyOverlay(kind);
      setView('results'); pushRecent(kind);
    } catch (e) {
      const msg = e.details ? e.details.map(errText).join(' · ') : t('err_' + e.error) !== 'err_' + e.error ? t('err_' + e.error) : (e.error || String(e));
      toast(t('failed') + ': ' + msg, 'bad');
    } finally { bar.hidden = true; }
  }
  function cancelRun() {
    if (worker) { worker.terminate(); worker = null; Object.keys(jobs).forEach(k => { jobs[k].reject({ error: 'cancelled' }); delete jobs[k]; }); }
    $('#busy').hidden = true;
  }

  // ----------------------------------------------------- canvas overlay
  // What the diagram shows after a calculation, as in SmartPLS 4's "Calculation results" panel: one choice for the
  // constructs, one for the inner model (paths) and one for the outer model (indicators), plus "highlight paths"
  // (width by |β|, non-significant paths dashed). p and t values come from a bootstrap run of the same model.
  const OVK = ['pls', 'plsc', 'bootstrap', 'cbsem'];
  const OV_OPTS = {
    lv: ['r2', 'r2adj', 'ave', 'rhoc', 'rhoa', 'alpha', 'none'],
    inner: ['coef_p', 'coef_t', 'coef', 'p', 't', 'f2', 'none'],
    outer: ['load_p', 'load_t', 'load', 'p', 't', 'none'],
    err: ['var', 'std', 'none'],
    corr: ['all', 'factors', 'errors', 'none'],
    est: ['std', 'raw']
  };
  const ovNeedsBoot = () => /p|t/.test(S.ov.inner.replace('coef', '')) || /p|t/.test(S.ov.outer.replace('load', ''));
  function bootFor(kind, model) { // a bootstrap result for exactly this model, to add p/t values to PLS output
    if (kind === 'bootstrap') return S.results.bootstrap;
    const b = S.results.bootstrap, r = S.results[kind], im = x => (x && x.meta && x.meta.settings && x.meta.settings.interMethod) || 'twostage';
    return b && sig(b.meta.model) === sig(model) && b.meta.dataVer === S.dataVer && (!model.interactions.length || im(b) === im(r)) ? b : null;
  }
  function applyOverlay(kind) {
    const r = S.results[kind]; if (!r) return;
    const m = editor.model;
    if (sig(r.meta.model) !== sig(m)) { editor.overlay = null; editor._lastOverlay = null; editor.render(); renderResBar(); return; }
    const ids = m.constructs.map(c => c.id).concat(m.interactions.map(i => i.id));
    const O = S.ov, ov = { paths: {}, r2: {}, outer: {}, err: null, ecov: {}, fcorr: null, dist: null, look: {}, highlight: !!O.hl, kind, hasBoot: false };
    const pathTxt = (b, p, t, f2) => {
      const has = v => v !== undefined && isFinite(v);
      switch (O.inner) {
        case 'none': return undefined;
        case 'coef': return f(b);
        case 'p': return has(p) ? 'p ' + fp(p) : f(b);
        case 't': return has(t) ? 't ' + f(Math.abs(t), 2) : f(b);
        case 'coef_t': return f(b) + (has(t) ? ' (' + f(Math.abs(t), 2) + ')' : '');
        case 'f2': return has(f2) ? 'f² ' + f(f2) : f(b);
        default: return f(b) + (has(p) ? ' (' + fp(p) + ')' : '');
      }
    };
    const outTxt = (l, p, t) => {
      const has = v => v !== undefined && isFinite(v);
      switch (O.outer) {
        case 'none': return '';
        case 'load': return f(l);
        case 'p': return has(p) ? fp(p) : f(l);
        case 't': return has(t) ? f(Math.abs(t), 2) : f(l);
        case 'load_t': return f(l) + (has(t) ? ' (' + f(Math.abs(t), 2) + ')' : '');
        default: return f(l) + (has(p) ? ' (' + fp(p) + ')' : '');
      }
    };
    const lvTxt = (o) => {
      const v = { r2: o.r2, r2adj: o.r2adj, ave: o.ave, rhoc: o.rhoc, rhoa: o.rhoa, alpha: o.alpha }[O.lv];
      const lab = { r2: 'R²', r2adj: 'R² adj', ave: 'AVE', rhoc: 'ρc', rhoa: 'ρA', alpha: 'α' }[O.lv];
      return O.lv === 'none' || v === undefined || !isFinite(v) ? '' : lab + ' ' + f(v);
    };
    if (r.kind === 'cbsem') { // standardised CB-SEM estimates; p and z from the ML standard errors
      const id = nm => ids[r.constructs.indexOf(nm)];
      ov.hasBoot = true;
      const raw = O.est === 'raw', E_ = x => (raw ? x.est : x.std);
      r.paths.forEach(p => { const k = id(p.from) + '>' + id(p.to); ov.paths[k] = pathTxt(E_(p), p.p, p.z); ov.look[k] = { b: p.std, sig: p.p < 0.05 }; });
      r.constructs.forEach((nm, j) => {
        const rr = r.r2.find(x => x.construct === nm), rel = r.reliability[j] || {};
        const txt = lvTxt({ r2: rr ? rr.r2 : undefined, ave: rel.ave, rhoc: rel.cr }); if (txt) ov.r2[id(nm)] = txt;
      });
      m.constructs.forEach(c => { ov.outer[c.id] = c.indicators.map(ind => { const l = r.loadings.find(x => x.construct === c.name && x.indicator === ind); return l ? outTxt(E_(l), l.p, l.z) : ''; }); });
      // indicator error terms (SmartPLS 4 draws them as small circles beside the indicators)
      if (O.err !== 'none') {
        ov.err = {}; ov.dist = {};
        m.constructs.forEach(c => { ov.err[c.id] = c.indicators.map(ind => { const e = (r.resid || []).find(x => x.indicator === ind); return e ? f(O.err === 'std' ? e.std : e.est) : f(0); }); });
        r.covs.filter(c => c.kind === 'resid').forEach(c => { if (id(c.a)) ov.dist[id(c.a)] = f(O.err === 'std' ? c.std : c.est); });
      }
      // correlations: exogenous factors and the error covariances drawn in the model
      const sigTxt = x => f(E_(x)) + (isFinite(x.p) && O.inner !== 'coef' && O.inner !== 'none' ? ' (' + fp(x.p) + ')' : '');
      if (O.corr === 'all' || O.corr === 'factors') ov.fcorr = r.covs.filter(c => c.kind === 'cov' && id(c.a) && id(c.b)).map(c => ({ a: id(c.a), b: id(c.b), txt: sigTxt(c) }));
      if (O.corr === 'all' || O.corr === 'errors') (m.ecov || []).forEach(e => { const x = (r.ecovs || []).find(y => (y.a === e.a && y.b === e.b) || (y.a === e.b && y.b === e.a)); if (x) ov.ecov[e.id] = sigTxt(x); });
    } else {
      const base = r.kind === 'bootstrap' ? r.base : r, boot = bootFor(kind, m), st = {};
      if (boot) { ov.hasBoot = true; boot.rows.forEach(x => { st[x.key] = x; }); }
      const P = k => st[k] ? st[k].p : undefined, T = k => st[k] ? st[k].t : undefined;
      base.constructs.forEach((name, j) => {
        base.pred[j].forEach(i => {
          const key = 'path|' + base.constructs[i] + ' -> ' + name, b = base.paths[j][i], k = ids[i] + '>' + ids[j];
          const txt = pathTxt(b, P(key), T(key), base.f2 && base.f2[i] ? base.f2[i][j] : undefined);
          if (txt !== undefined) ov.paths[k] = txt;
          ov.look[k] = { b, sig: P(key) === undefined ? undefined : P(key) < 0.05 };
        });
        if (j < m.constructs.length) {
          const rel = (base.reliability || [])[j] || {}, endo = base.pred[j].length > 0, multi = base.indicators[j].length > 1 && base.modes[j] === 'A';
          const txt = lvTxt({ r2: endo ? base.r2[j] : undefined, r2adj: endo ? base.r2adj[j] : undefined, ave: multi ? rel.ave : undefined, rhoc: multi ? rel.rhoC : undefined, rhoa: multi ? rel.rhoA : undefined, alpha: multi ? rel.alpha : undefined });
          if (txt) ov.r2[ids[j]] = txt;
          ov.outer[ids[j]] = base.indicators[j].map((ind, q) => {
            const B = base.modes[j] === 'B', key = (B ? 'weight|' : 'loading|') + ind + ' <- ' + name;
            return outTxt(B ? base.weights[j][q] : base.loadings[j][q], P(key), T(key));
          });
        }
      });
    }
    editor.overlay = S.showResults ? ov : null; editor._lastOverlay = ov; editor.render(); renderResBar();
  }
  function renderResBar() {
    const bar = $('#resbar'); if (!bar) return;
    const ov = editor._lastOverlay; bar.hidden = !ov || !S.showResults;
    if (bar.hidden) return;
    const fill = (sel, key, list) => { sel.innerHTML = list.filter(v => !(ov.kind === 'cbsem' && ['r2adj', 'alpha', 'f2', 'rhoa'].includes(v))).map(v => `<option value="${v}"${S.ov[key] === v ? ' selected' : ''}>${esc(t('ov_' + key + '_' + v))}</option>`).join(''); };
    fill($('#ov_lv'), 'lv', OV_OPTS.lv); fill($('#ov_inner'), 'inner', OV_OPTS.inner); fill($('#ov_outer'), 'outer', OV_OPTS.outer); fill($('#ov_err'), 'err', OV_OPTS.err); fill($('#ov_corr'), 'corr', OV_OPTS.corr); fill($('#ov_est'), 'est', OV_OPTS.est);
    $('#ov_errw').hidden = $('#ov_corrw').hidden = $('#ov_estw').hidden = ov.kind !== 'cbsem';
    $('#ov_hl').checked = !!S.ov.hl;
    $('#ov_hint').innerHTML = !ov.hasBoot && (ovNeedsBoot() || S.ov.hl) ? `${esc(t('ov_boot_hint'))}<button type="button" data-act="runboot">${esc(t('an_bootstrap'))}</button>` : '';
  }

  // ------------------------------------------------- moderation dialog and right-click menu (SmartPLS-style)
  function openModDialog(pre) {
    const cs = editor.model.constructs; if (cs.length < 3) { toast(t('mod_need3'), 'bad'); return; }
    pre = pre || {};
    const opts = v => cs.map(c => `<option value="${c.id}"${c.id === v ? ' selected' : ''}>${esc(c.name)}</option>`).join('');
    const paths = editor.model.paths;
    let y = pre.y || (paths[0] && paths[0].to) || cs[cs.length - 1].id;
    let x = pre.x || (paths.find(p => p.to === y) || {}).from || cs.find(c => c.id !== y).id;
    let w = pre.w || (cs.find(c => c.id !== y && c.id !== x) || {}).id;
    $('#md_y').innerHTML = opts(y); $('#md_x').innerHTML = opts(x); $('#md_w').innerHTML = opts(w);
    const preview = () => {
      const n = id => (editor.byId(id) || {}).name || '';
      $('#md_preview').textContent = t('mod_preview', { w: n($('#md_w').value), x: n($('#md_x').value), y: n($('#md_y').value) });
    };
    ['#md_y', '#md_x', '#md_w'].forEach(q => { $(q).onchange = preview; });
    preview(); $('#moddlg').showModal();
  }
  function closeCtx() { const m = $('#ctxmenu'); if (m) m.hidden = true; }
  function openCtx(s, cx, cy, pt) {
    const menu = $('#ctxmenu'), M = editor.model, items = [];
    const it = (act, label, cls) => items.push(`<button type="button" role="menuitem" data-ctx="${act}"${cls ? ` class="${cls}"` : ''}>${esc(label)}</button>`);
    const hr = () => items.push('<hr>');
    if (!s) {
      it('addlv', t('ctx_addlv')); it('addnote', t('ctx_addnote')); it('addmodsel', t('add_moderator') + '…'); it('hoc', t('hoc_title') + '…'); hr(); it('layout', t('layout')); it('fit', t('fit'));
    } else if (s.type === 'construct') {
      const c = editor.byId(s.id); if (!c) return;
      items.push(`<div class="ctxhead">${esc(c.name)}</div>`);
      it('rename', t('ctx_rename'));
      it('mode', c.mode === 'B' ? t('ctx_to_a') : t('ctx_to_b'));
      ['left', 'right', 'top', 'bottom'].forEach(side => { if (c.side !== side || c.ipos) it('side:' + side, t('ctx_side', { s: t('side_' + side) })); });
      if (c.ipos && Object.keys(c.ipos).length) it('resetind', t('ctx_resetind'));
      if (S.selCols.length) it('assign', t('assign_selected', { n: S.selCols.length }));
      if (c.indicators.length) it('hideind', c.hideInd ? t('ctx_showind') : t('ctx_hideind'));
      hr(); it('addmodto', t('add_moderator') + '…'); it('hoc', t('hoc_title') + '…');
      if (M.paths.some(p => p.to === c.id)) it('addquadto', t('add_quadratic') + '…');
      hr(); it('delete', t('delete'), 'danger');
    } else if (s.type === 'path') {
      const p = M.paths.find(q => q.id === s.id); if (!p) return;
      items.push(`<div class="ctxhead">${esc(editor.byId(p.from).name)} → ${esc(editor.byId(p.to).name)}</div>`);
      it('addmodpath', t('add_moderator') + '…'); it('addquad', t('add_quadratic')); hr(); it('delete', t('delete'), 'danger');
    } else if (s.type === 'inter') {
      it('delete', t('delete'), 'danger');
    } else if (s.type === 'indicator') {
      items.push(`<div class="ctxhead">${esc(s.name)}</div>`);
      it('ecovfrom', t('ctx_ecov') + '…'); hr(); it('delete', t('remove_from_construct'), 'danger');
    } else if (s.type === 'ecov') {
      const e = (M.ecov || []).find(x => x.id === s.id); if (!e) return;
      items.push(`<div class="ctxhead">${esc(e.a)} ↔ ${esc(e.b)}</div>`); it('delete', t('delete'), 'danger');
    } else if (s.type === 'note') {
      it('editnote', t('ctx_editnote')); hr(); it('delete', t('delete'), 'danger');
    }
    menu.innerHTML = items.join(''); menu.hidden = false;
    menu._ctx = { s, pt };
    const W = window.innerWidth, H = window.innerHeight, r = menu.getBoundingClientRect();
    menu.style.left = Math.max(4, Math.min(cx, W - r.width - 4)) + 'px';
    menu.style.top = Math.max(4, Math.min(cy, H - r.height - 4)) + 'px';
    const first = menu.querySelector('button'); if (first) first.focus();
  }
  function ctxAction(act) {
    const menu = $('#ctxmenu'), { s, pt } = menu._ctx || {}; closeCtx();
    const M = editor.model;
    if (act === 'addlv') { const c = editor.addConstruct(Math.round(pt.x), Math.round(pt.y)); setTimeout(() => { const i = $('#p_name'); if (i) { i.focus(); i.select(); } }, 30); return c; }
    if (act === 'layout') return editor.autoLayout();
    if (act === 'fit') return editor.fit();
    if (act === 'addmodsel') return openModDialog();
    if (act === 'addnote') { editor.addNote(Math.round(pt.x), Math.round(pt.y), ''); return focusNote(); }
    if (act === 'editnote') return focusNote();
    if (act === 'hideind') { const c = editor.byId(s.id); editor.snapshot(); c.hideInd = !c.hideInd; editor.changed(); return; }
    if (act === 'ecovfrom') { editor.setTool('path'); editor.pendingInd = s.name; editor.render(); toast(t('ecov_pick'), 'info'); return; }
    if (act === 'hoc') return openHOC(s && s.type === 'construct' ? s.id : null);
    if (act === 'delete') return editor.removeSelected();
    if (act === 'rename') { setTimeout(() => { const i = $('#p_name'); if (i) { i.focus(); i.select(); } }, 30); return; }
    if (act === 'assign') { editor.assign(s.id, S.selCols); S.selCols = []; renderIndicators(); renderProps(); return; }
    if (act === 'mode') { const c = editor.byId(s.id); editor.snapshot(); c.mode = c.mode === 'B' ? 'A' : 'B'; editor.changed(); return; }
    if (act.startsWith('side:')) { const c = editor.byId(s.id); editor.snapshot(); c.side = act.slice(5); delete c.ipos; editor.changed(); return; }
    if (act === 'resetind') { const c = editor.byId(s.id); editor.snapshot(); delete c.ipos; editor.changed(); return; }
    if (act === 'addmodto') return openModDialog({ y: s.id });
    if (act === 'addmodpath') { const p = M.paths.find(q => q.id === s.id); return openModDialog({ x: p.from, y: p.to }); }
    if (act === 'addquad' || act === 'addquadto') {
      const p = act === 'addquad' ? M.paths.find(q => q.id === s.id) : M.paths.find(q => q.to === s.id); if (!p) return;
      editor.select({ type: 'path', id: p.id }); return addQuadratic(p);
    }
  }
  function focusNote() { setTimeout(() => { const i = $('#p_note'); if (i) { i.focus(); i.select(); } }, 30); }
  // Higher-order construct by the repeated-indicators approach (Becker, Klein & Wetzels, 2012; Sarstedt et al., 2019):
  // the new construct takes all indicators of the chosen lower-order constructs.
  function openHOC(pre) {
    const cs = editor.model.constructs.filter(c => c.indicators.length); if (cs.length < 2) { toast(t('hoc_need2'), 'bad'); return; }
    $('#hoc_name').value = ''; $('#hoc_type').value = 'rr';
    $('#hoc_list').innerHTML = cs.map(c => `<label class="check"><input type="checkbox" value="${c.id}"${c.id === pre ? ' checked' : ''}> ${esc(c.name)}</label>`).join('');
    $('#hocdlg').showModal(); $('#hoc_name').focus();
  }
  function createHOC() {
    const M = editor.model, ids = $$('#hoc_list input:checked').map(i => i.value), name = $('#hoc_name').value.trim(), type = $('#hoc_type').value;
    if (ids.length < 2) { toast(t('hoc_need2'), 'bad'); return false; }
    if (!name || M.constructs.some(c => c.name === name)) { toast(t('name_taken'), 'bad'); return false; }
    const low = ids.map(id => editor.byId(id)), inds = [];
    low.forEach(c => c.indicators.forEach(n => { if (!inds.includes(n)) inds.push(n); }));
    editor.snapshot();
    // Left of the lower-order constructs, clear of their (usually left-side) indicators, and never on top of another construct.
    const x = Math.min(...low.map(c => c.x)) - 300;
    let y = Math.round(low.reduce((a, c) => a + c.y, 0) / low.length);
    for (let k = 0; k < 20 && M.constructs.some(c => Math.abs(c.x - x) < 110 && Math.abs(c.y - y) < 90); k++) y += 100;
    const h = { id: window.YPEditor.newId('c'), name, mode: type === 'rf' ? 'B' : 'A', indicators: inds, x, y, side: 'left', hideInd: true };
    M.constructs.push(h);
    low.forEach(c => { const [from, to] = type === 'rf' ? [c.id, h.id] : [h.id, c.id]; if (!M.paths.some(p => p.from === from && p.to === to)) M.paths.push({ id: window.YPEditor.newId('p'), from, to }); });
    editor.sel = { type: 'construct', id: h.id }; editor.changed(); renderProps();
    toast(t('hoc_done'), 'good'); return true;
  }
  // ------------------------------------------------- undo / redo and keyboard shortcuts
  // The header buttons undo in the open tab: the data editor's own history on Data, the diagram's on Model.
  function clickAct(a) { const b = document.querySelector(`[data-act="${a}"]`); if (b && !b.disabled) b.click(); }
  function undoState() {
    if (S.view === 'data') { const st = DV && DV.state, ok = !!S.data && !S.data.readOnly; return { u: !!(ok && st && st.undo.length), r: !!(ok && st && st.redo.length) }; }
    if (S.view === 'model') return { u: editor.history.length > 0, r: editor.future.length > 0 };
    return { u: false, r: false };
  }
  function updUndo() {
    const s = undoState();
    [['#gundo', s.u], ['#gredo', s.r]].forEach(([q, on]) => { const b = $(q); if (b) b.disabled = !on; });
    const m = { u: editor.history.length > 0, r: editor.future.length > 0 };
    $$('.etools [data-act=undo]').forEach(b => { b.disabled = !m.u; }); $$('.etools [data-act=redo]').forEach(b => { b.disabled = !m.r; });
  }
  function doUndo(redo) {
    if (S.view === 'data' && DV) redo ? DV.redo() : DV.undo();
    else if (S.view === 'model') redo ? editor.redo() : editor.undo();
    else toast(t('kb_nothing'), 'bad');
    updUndo();
  }
  function openKeys() {
    const mac = /Mac|iPhone|iPad/.test(navigator.platform || ''), C = mac ? '⌘' : 'Ctrl', A = mac ? '⌥' : 'Alt';
    const kb = s => s.split(' / ').map(x => x.split(/\+(?=.)/).map(q => `<kbd>${esc(q.replace('Ctrl', C).replace('Alt', A))}</kbd>`).join('+')).join(' / ');
    const row = (keys, lbl) => `<div class="kb"><span>${esc(t(lbl))}</span><span>${kb(keys)}</span></div>`;
    const sec = (title, rows) => `<h3>${esc(t(title))}</h3>` + rows.map(r => row(r[0], r[1])).join('');
    $('#kblist').innerHTML =
      sec('kb_general', [['Ctrl+Z', 'kb_undo'], ['Ctrl+Y / Ctrl+Shift+Z', 'kb_redo'], ['Ctrl+S', 'kb_save'], ['Ctrl+O', 'kb_open'], ['Ctrl+I', 'kb_import'], ['Alt+N', 'kb_new'],
        ['Alt+1…4', 'kb_views'], ['Ctrl+K', 'kb_calc'], ['Ctrl+Enter', 'kb_run'], ['Ctrl+Shift+Enter', 'kb_boot'], ['F1 / ?', 'kb_help']]) +
      sec('kb_model_sec', [['V', 'kb_select'], ['C', 'kb_construct'], ['P', 'kb_path'], ['M', 'kb_mod'], ['N', 'kb_note'], ['L', 'kb_layout'], ['+ / -', 'kb_zoom'], ['0', 'kb_fit'],
        ['R', 'kb_overlay'], ['←↑→↓', 'kb_nudge'], ['Shift+Click / Ctrl+Click', 'kb_addsel'], ['Ctrl+A', 'kb_selall'], ['Space+Drag', 'kb_pan'], ['Tab / Shift+Tab', 'kb_cycle'], ['Delete', 'kb_delete'], ['Esc', 'kb_esc']]) +
      sec('kb_data_sec', [['Ctrl+Z', 'dv_a_undo'], ['Ctrl+Y', 'dv_a_redo'], ['Ctrl+X', 'dv_a_cut'], ['Ctrl+C', 'dv_a_copy'], ['Ctrl+V', 'dv_a_paste'], ['Ctrl+D', 'dv_a_filldown'],
        ['Delete', 'dv_a_clear'], ['Ctrl+F', 'dv_a_find'], ['Ctrl+G', 'dv_a_goto']]);
    $('#kbdlg').showModal();
  }
  function addQuadratic(pth) {
    if (editor.model.interactions.some(i => i.x === pth.from && i.m === pth.from && i.y === pth.to)) return;
    const a = editor.byId(pth.from), b = editor.byId(pth.to); editor.snapshot();
    editor.model.interactions.push({ id: window.YPEditor.newId('i'), name: a.name + '²', x: pth.from, m: pth.from, y: pth.to, px: (a.x + b.x) / 2, py: Math.max(a.y, b.y) + 90 });
    editor.changed();
  }

  // ---------------------------------------------------------- results
  const KIND_ORDER = ['pls', 'plsc', 'bootstrap', 'cca', 'blindfolding', 'predict', 'cvpat', 'ipma', 'mga', 'nca', 'cta', 'copula', 'fimix', 'pos', 'compare', 'cbsem', 'cbsemmg', 'gsca', 'process', 'regression', 'logistic', 'samplesize'].concat(...PLUGINS.map(p => p.order || Object.keys(p.tasks || {})));
  function renderResults() {
    const el = $('#resultsview'), kinds = KIND_ORDER.filter(k => S.results[k]);
    if (!kinds.length) { el.innerHTML = `<div class="empty"><p>${t('no_results')}</p><button class="primary" data-run="pls">${t('an_pls')}</button></div>`; return; }
    if (!S.current || !S.results[S.current]) S.current = kinds[0];
    const r = S.cmp ? S.cmp : S.results[S.current];
    TABLES.clear();
    rt(() => {
    const rank = { g_final: 0, g_quality: 1, g_data: 2 }; // stable sort so each group heading appears once
    const secs = sections(S.current, r).map((x, i) => [x, i]).sort((a, b) => ((rank[a[0].group] ?? 3) - (rank[b[0].group] ?? 3)) || a[1] - b[1]).map(x => x[0]);
    if (!S.section || !secs.some(s => s.id === S.section)) S.section = secs[0].id;
    const sec = secs.find(s => s.id === S.section);
    el.innerHTML = `<div class="restabs" role="tablist">${kinds.map(k => `<button role="tab" data-kind="${k}" class="${k === S.current ? 'on' : ''}">${t(TASKS[k].title)}</button>`).join('')}
        <span class="grow"></span><button data-act="tstyle" title="${esc(t('ts_title'))}">🎨 ${t('ts_open')}</button><button data-act="cmpreports">⇄ ${t('compare_reports')}</button><button data-act="excel">⬇ Excel</button><button data-act="report">${t('export_report')}</button><button data-act="rerun">${t('rerun')}</button></div>
      <div class="resbody"><nav class="secnav">${groupNav(secs)}</nav><div class="secout rt" id="secout"><div class="sechead">${metaLine(r)}<button class="mini" data-act="copyall" title="${esc(t('copy_all_d'))}">⧉ ${t('copy_all')}</button><button class="mini" data-act="tstyle" title="${esc(t('ts_title'))}">🎨 ${t('ts_open')}</button></div>${sec.html()}</div></div>`;
      numberOutput($('#secout'), sec.title);
    });
  }
  function groupNav(secs) {
    let h = '', g = null;
    secs.forEach(s => { if (s.group !== g) { g = s.group; h += `<h4>${esc(t(g))}</h4>`; } h += `<button data-sec="${s.id}" class="${s.id === S.section ? 'on' : ''}">${esc(s.title)}</button>`; });
    return h;
  }
  function metaLine(r) {
    const m = r.meta; if (m.kind === 'cmp') return `<p class="meta">${t('compare_reports')}</p>`;
    const bd = x => `<bdi>${x}</bdi>`, parts = [esc(t(TASKS[m.kind].title))];
    if (m.modelName) parts.push(esc(modelLabel(m.modelName)));
    parts.push(esc(new Date(m.time).toLocaleString(S.lang === 'ar' ? 'ar' : 'en')), esc(t('done', { s: (m.ms / 1000).toFixed(1) })));
    const b = r.kind === 'bootstrap' ? r.base : r;
    if (b && b.kind === 'pls') { parts.push('N = ' + b.n, esc(t('iterations')) + ': ' + b.iterations); if (!b.converged) parts.push('<span class="warn">⚠ ' + esc(t('not_converged')) + '</span>'); }
    if (sig(m.model) !== sig(editor.model) || (m.dataVer !== undefined && m.dataVer !== S.dataVer)) parts.push(`<span class="warn">${t('stale')}</span>`);
    if (S.data && S.data.filter && m.dataVer === S.dataVer) parts.push(esc(t('dv_filtered_n', { n: S.ds.n, all: S.data.n })));
    return `<p class="meta">${parts.map(bd).join(' · ')}</p>`;
  }
  const sec = (group, id, title, html) => ({ group, id, title, html });
  // structural signature: ignores positions so moving a node does not invalidate results
  const sig = m => JSON.stringify([m.constructs.map(c => [c.id, c.name, c.mode, c.indicators]), m.paths.map(p => [p.from, p.to]), (m.interactions || []).map(i => [i.id, i.x, i.m, i.y]), (m.ecov || []).map(e => [e.a, e.b])]);

  function matrixTable(rowNames, colNames, M, opt) {
    opt = opt || {};
    return table([''].concat(colNames), rowNames.map((rn, i) => [rn].concat(colNames.map((_, j) => {
      const v = M[i][j]; if (opt.skip && opt.skip(i, j)) return cell('', 'blank');
      return cell(f(v), opt.cls ? opt.cls(v, i, j) : '', isFinite(v) ? v : '');
    }))), { title: opt.title, caption: opt.caption, names: true, bounded: opt.bounded });
  }

  function sections(kind, r) {
    switch (r.kind) {
      case 'pls': return plsSections(r);
      case 'bootstrap': return bootSections(r);
      case 'blindfolding': return [sec('g_quality', 'q2', t('q2'), () => card(t('q2'), table([t('construct'), 'SSO', 'SSE', 'Q² (=1-SSE/SSO)', t('q2_com')], r.rows.map(x => [x.construct, f(x.sso, 1), f(x.sseRed, 1), cell(f(x.q2), x.q2 > 0 ? 'good' : 'bad', x.q2), f(x.q2com)]), { title: 'q2' }) + chart(C.bars(r.rows.map(x => ({ label: x.construct, value: x.q2 })), { title: 'Q²', thresholds: [{ value: 0, label: '0' }] }), 'Q2'), { note: t('q2_note', { d: r.distance }), doc: 'blindfolding' }))];
      case 'predict': return predictSections(r);
      case 'ipma': return ipmaSections(r);
      case 'mga': return mgaSections(r);
      case 'nca': return ncaSections(r);
      case 'regression': return regSections(r);
      case 'cbsem': return cbsemSections(r);
      case 'gsca': return gscaSections(r);
      case 'cvpat': return cvpatSections(r);
      case 'logistic': return logitSections(r);
      case 'samplesize': return ssSections(r);
      case 'cca': return ccaSections(r);
      case 'cbsemmg': return mgcbSections(r);
      case 'compare': return compareSections(r);
      case 'cmp': return cmpSections(r);
      case 'fimix': case 'pos': return segSections(r);
      case 'cta': return ctaSections(r);
      case 'copula': return copulaSections(r);
      case 'process': return processSections(r);
    }
    if (PSECTIONS[r.kind]) return PSECTIONS[r.kind](r, UI);
    return [];
  }

  function plsSections(r) {
    const N = r.constructs, J = N.length, s = [];
    const pathCls = v => isFinite(v) && v !== 0 ? '' : 'blank';
    const has = (i, j) => r.pred[j].includes(i);
    const endo = N.map((_, j) => j).filter(j => r.pred[j].length);
    const real = N.map((_, j) => j).filter(j => !r.isInter[j]);
    if (r.meta) s.push(sec('g_final', 'hyp', t('hyp_title'), () => hypCard(r, bootMatch(r))));
    // path coefficients
    s.push(sec('g_final', 'paths', t('path_coefs'), () => {
      const items = []; N.forEach((n, j) => r.pred[j].forEach(i => items.push({ label: N[i] + ' → ' + n, value: r.paths[j][i] })));
      return card(t('path_coefs'), matrixTable(N, N, N.map((_, i) => N.map((__, j) => r.paths[j][i])), { skip: (i, j) => !has(i, j), title: 'paths', bounded: true }) + chart(C.bars(items, { title: t('path_coefs') }), 'paths'), { note: t('matrix_note'), doc: 'pls' });
    }));
    s.push(sec('g_final', 'effects', t('total_effects'), () => {
      const rows = []; N.forEach((n, j) => N.forEach((m, i) => { const tot = r.total[j][i]; if (i !== j && Math.abs(tot) > 1e-12) rows.push([m + ' → ' + n, f(r.paths[j][i]), f(tot - r.paths[j][i]), f(tot)]); }));
      let h = card(t('total_effects'), table([t('relationship'), t('direct'), t('indirect_total'), t('total')], rows, { title: 'effects', bounded: true }), { doc: 'effects' });
      if (r.specific.length) h += card(t('specific_indirect'), table([t('path'), t('value')], r.specific.map(x => [x.path.join(' → '), f(x.value)]), { title: 'specific', bounded: true }));
      return h;
    }));
    s.push(sec('g_final', 'outer', t('outer_loadings'), () => {
      const items = []; const rows = [];
      N.forEach((n, j) => r.indicators[j].forEach((ind, q) => { rows.push([ind, n, cell(f(r.loadings[j][q]), r.modes[j] === 'A' && r.loadings[j][q] < 0.708 ? (r.loadings[j][q] < 0.4 ? 'bad' : 'warn') : '', r.loadings[j][q]), f(r.weights[j][q]), f(r.outerVIF[j][q])]); if (!r.isInter[j]) items.push({ label: ind, value: r.loadings[j][q] }); }));
      return card(t('outer_model'), table([t('indicator'), t('construct'), t('loading'), t('weight'), 'VIF'], rows, { title: 'outer' }) + chart(C.bars(items, { title: t('outer_loadings'), thresholds: [{ value: 0.708, label: '0.708' }] }), 'loadings'), { note: t('loading_note'), doc: 'outer' });
    }));
    s.push(sec('g_final', 'r2', t('r2'), () => card(t('r2'), table([t('construct'), 'R²', t('r2adj')], endo.map(j => [N[j], f(r.r2[j]), f(r.r2adj[j])]), { title: 'r2' }) + chart(C.bars(endo.map(j => ({ label: N[j], value: r.r2[j] })), { title: 'R²', max: 1, thresholds: [{ value: 0.25, label: '0.25' }, { value: 0.5, label: '0.50' }, { value: 0.75, label: '0.75' }] }), 'r2'), { note: t('r2_note'), doc: 'r2' })));
    s.push(sec('g_final', 'f2', t('f2'), () => {
      const items = []; N.forEach((n, j) => r.pred[j].forEach(i => items.push({ label: N[i] + ' → ' + n, value: r.f2[i][j] })));
      return card(t('f2'), matrixTable(N, N, r.f2, { skip: (i, j) => !has(i, j), title: 'f2', cls: v => v >= 0.35 ? 'good' : v >= 0.02 ? '' : 'warn' }) + chart(C.bars(items, { title: 'f²', thresholds: [{ value: 0.02, label: '0.02' }, { value: 0.15, label: '0.15' }, { value: 0.35, label: '0.35' }] }), 'f2'), { note: t('f2_note'), doc: 'f2' });
    }));
    s.push(sec('g_final', 'lvcorr', t('lv_corr'), () => card(t('lv_corr'), chart(C.heatmap(N, N, r.lvCorr, { lower: true, title: t('lv_corr') }), 'lvcorr') + matrixTable(N, N, r.lvCorr, { title: 'lvcorr', bounded: true }))));
    if (r.inter.length) s.push(sec('g_final', 'slopes', t('simple_slopes'), () => r.inter.map(it => {
      const b = k => r.stats['path|' + k] || 0;
      const bx = b(it.x + ' -> ' + it.y), bm = b(it.m + ' -> ' + it.y), bi = b(it.name + ' -> ' + it.y);
      if (it.x === it.m) { // quadratic effect: Y = b·X + b_q·X² (component scores)
        const pts = []; for (let x = -2; x <= 2.0001; x += 0.1) pts.push([x, bx * x + bi * x * x]);
        return card(t('quadratic_effect') + ': ' + it.name, chart(C.scatter([], { lines: [{ points: pts, label: it.y + ' = ' + f(bx) + '·' + it.x + (bi >= 0 ? ' + ' : ' − ') + f(Math.abs(bi)) + '·' + it.x + '²' }], xLabel: it.x, yLabel: it.y, xmin: -2, xmax: 2, title: it.name }), 'quadratic'), { note: t('quadratic_note'), doc: 'nonlinear' });
      }
      const line = mv => ({ points: [-2, 2].map(x => [x, bx * x + bm * mv + bi * x * mv]), label: it.m + (mv > 0 ? ' +1 SD' : mv < 0 ? ' -1 SD' : ' ' + t('mean')) });
      return card(t('simple_slopes') + ': ' + it.name, chart(C.scatter([], { lines: [line(-1), line(0), line(1)], xLabel: it.x, yLabel: it.y, title: it.name + ' → ' + it.y, xmin: -2, xmax: 2 }), 'slopes'), { note: t('slopes_note'), doc: 'slopes' });
    }).join('')));
    s.push(sec('g_quality', 'assess', t('assessment'), () => card(t('assessment'), checklistHTML(assessment(r, null)), { note: t('assessment_note'), doc: 'outer' })));
    // quality
    s.push(sec('g_quality', 'rel', t('reliability'), () => {
      const rows = real.map(j => { const b = r.reliability[j]; return [N[j], cell(f(b.alpha), b.alpha < 0.7 ? 'warn' : '', b.alpha), cell(f(b.rhoA), b.rhoA < 0.7 ? 'warn' : '', b.rhoA), cell(f(b.rhoC), b.rhoC < 0.7 ? 'warn' : b.rhoC > 0.95 ? 'warn' : '', b.rhoC), cell(f(b.ave), b.ave < 0.5 ? 'bad' : 'good', b.ave)]; });
      const bar = (key, title, thr) => chart(C.bars(real.map(j => ({ label: N[j], value: r.reliability[j][key] })), { title, width: 460, max: 1, thresholds: [{ value: thr, label: String(thr) }] }), title);
      return card(t('reliability'), table([t('construct'), "Cronbach's α", 'ρA (rho_a)', 'ρc (rho_c)', 'AVE'], rows, { title: 'reliability' }) +
        `<div class="chartgrid">${bar('alpha', "Cronbach's α", 0.7)}${bar('rhoA', 'ρA', 0.7)}${bar('rhoC', 'ρc', 0.7)}${bar('ave', 'AVE', 0.5)}</div>`, { note: t('rel_note') + (r.settings.consistent ? ' ' + t('plsc_note') : ''), doc: 'rhoa' });
    }));
    s.push(sec('g_quality', 'htmt', 'HTMT', () => {
      const n = real.map(j => N[j]), M = real.map(i => real.map(j => r.htmt[i][j]));
      return card(t('htmt'), chart(C.heatmap(n, n, M, { lower: true, hideDiag: true, threshold: 0.85, min: 0, max: 1, title: 'HTMT' }), 'htmt') + matrixTable(n, n, M, { skip: (i, j) => j >= i, cls: v => v >= 0.9 ? 'bad' : v >= 0.85 ? 'warn' : 'good', title: 'htmt' }), { note: t('htmt_note'), doc: 'htmt' }) +
        (r.htmt2 ? card('HTMT2', matrixTable(n, n, real.map(i => real.map(j => r.htmt2[i][j])), { skip: (i, j) => j >= i, cls: v => v >= 0.9 ? 'bad' : v >= 0.85 ? 'warn' : 'good', title: 'htmt2' }), { note: t('htmt2_note'), doc: 'htmt' }) : '');
    }));
    s.push(sec('g_quality', 'fl', t('fornell'), () => {
      const n = real.map(j => N[j]), M = real.map(i => real.map(j => r.fornell[i][j]));
      return card(t('fornell'), matrixTable(n, n, M, { skip: (i, j) => j > i, cls: (v, i, j) => i === j ? 'diag' : (Math.abs(v) > Math.min(M[i][i], M[j][j]) ? 'bad' : ''), title: 'fornell', bounded: true }), { note: t('fl_note'), doc: 'fl' });
    }));
    s.push(sec('g_quality', 'cross', t('cross_loadings'), () => {
      const own = {}; N.forEach((n, j) => r.indicators[j].forEach(ind => { if (!r.isInter[j]) own[ind] = j; }));
      const rows = r.crossNames.map((ind, a) => [ind].concat(real.map(j => cell(f(r.cross[a][j]), own[ind] === j ? 'diag' : (Math.abs(r.cross[a][j]) > Math.abs(r.cross[a][own[ind]]) ? 'bad' : ''), r.cross[a][j]))));
      return card(t('cross_loadings'), table([t('indicator')].concat(real.map(j => N[j])), rows, { title: 'cross', names: true, bounded: true }), { note: t('cross_note'), doc: 'cross' });
    }));
    s.push(sec('g_quality', 'vif', t('collinearity'), () => {
      const rows = []; N.forEach((n, j) => r.indicators[j].forEach((ind, q) => rows.push([ind, n, cell(f(r.outerVIF[j][q]), r.outerVIF[j][q] >= 5 ? 'bad' : r.outerVIF[j][q] >= 3 ? 'warn' : '', r.outerVIF[j][q])])));
      return card(t('outer_vif'), table([t('indicator'), t('construct'), 'VIF'], rows, { title: 'outer_vif' })) +
        card(t('inner_vif'), matrixTable(N, N, r.innerVIF, { skip: (i, j) => !has(i, j), cls: v => v >= 5 ? 'bad' : v >= 3 ? 'warn' : '', title: 'inner_vif' }), { note: t('vif_note'), doc: 'vif' });
    }));
    s.push(sec('g_quality', 'fit', t('model_fit'), () => {
      const a = r.fit.saturated, b = r.fit.estimated;
      const rows = [['SRMR', cell(f(a.srmr), a.srmr > 0.08 ? 'warn' : 'good', a.srmr), f(b.srmr)], ['d_ULS', f(a.dULS), f(b.dULS)], ['d_G', f(a.dG), f(b.dG)], ['Chi²', f(a.chi2), f(b.chi2)], ['NFI', f(a.nfi), f(b.nfi)], ['RMS_theta', '', isFinite(b.rmsTheta) ? cell(f(b.rmsTheta), b.rmsTheta > 0.12 ? 'warn' : 'good', b.rmsTheta) : '–'], ['GoF', f(r.gof), '']];
      return card(t('model_fit'), table(['', t('saturated'), t('estimated')], rows, { title: 'fit' }), { note: t('fit_note'), doc: 'fit' }) +
        card(t('selection'), table([t('construct'), 'AIC', 'BIC', 'HQ'], r.selection.map(x => [x.construct, f(x.aic), f(x.bic), f(x.hq)]), { title: 'selection' }), { note: t('selection_note'), doc: 'ic' });
    }));
    // data
    s.push(sec('g_data', 'scores', t('lv_scores'), () => {
      const rows = r.scores[0].map((_, i) => [String(r.rows[i] + 1)].concat(r.scores.map(sc => f(sc[i], 4))));
      return card(t('lv_scores'), `<button data-act="addscores">＋ ${t('add_scores')}</button>` + table(['#'].concat(N), rows, { title: 'lv_scores' }));
    }));
    if (r.descriptives) s.push(sec('g_data', 'desc', t('ind_desc'), () => card(t('ind_desc'), table([t('indicator'), 'N', t('n_missing'), t('mean'), t('median'), t('min'), t('max'), t('sd'), t('kurtosis'), t('skewness'), 'CvM', 'P'],
      r.descriptives.map(x => [x.indicator, String(x.n), String(x.missing), f(x.mean), f(x.median), f(x.min), f(x.max), f(x.sd), cell(f(x.kurtosis), Math.abs(x.kurtosis) > 2 ? 'warn' : '', x.kurtosis), cell(f(x.skewness), Math.abs(x.skewness) > 2 ? 'warn' : '', x.skewness), f(x.cvm), fp(x.cvmP)]), { title: 'ind_desc', names: true }), { note: t('ind_desc_note') })));
    s.push(sec('g_data', 'algo', t('algorithm'), () => card(t('algorithm'), table([t('setting'), t('value')], [[t('f_scheme'), t('opt_' + r.settings.scheme)], [t('f_missing'), t('opt_' + r.settings.missing)], [t('f_maxIter'), r.settings.maxIter], [t('stop_criterion'), r.settings.tol], [t('iterations'), r.iterations], [t('converged'), r.converged ? t('yes') : t('no')], ['PLSc', r.settings.consistent ? t('yes') : t('no')], ['N', r.n]], { title: 'algorithm' }))));
    return s;
  }

  // Hypotheses (SmartPLS "final results" style): one row per path with beta, t, p, CI, f² and the decision
  function bootMatch(r) {
    const b = S.results.bootstrap, im = x => (x.meta && x.meta.settings && x.meta.settings.interMethod) || 'twostage';
    return b && r.meta && sig(b.meta.model) === sig(r.meta.model) && b.meta.dataVer === r.meta.dataVer && !!b.settings.consistent === !!r.settings.consistent && im(b) === im(r) ? b : null;
  }
  function hypCard(r, b) {
    const N = r.constructs, alpha = b ? b.alpha : 0.05, lab = b ? (b.ci === 'bca' ? 'BCa ' : '') : '';
    const lo = b ? ((b.alpha / 2) * 100).toFixed(1) + '%' : '', hi = b ? ((1 - b.alpha / 2) * 100).toFixed(1) + '%' : '';
    const size = v => !isFinite(v) ? '' : v >= 0.35 ? t('eff_large') : v >= 0.15 ? t('eff_medium') : v >= 0.02 ? t('eff_small') : t('eff_none');
    const rows = []; let k = 0;
    N.forEach((to, j) => r.pred[j].forEach(i => {
      const x = b ? b.rows.find(q => q.key === 'path|' + N[i] + ' -> ' + to) : null, f2 = r.f2[i] ? r.f2[i][j] : NaN;
      const row = ['H' + (++k), N[i] + ' → ' + to, f(r.paths[j][i])];
      if (b) row.push(x ? f(x.t) : '', x ? cell(fp(x.p) + ' ' + stars(x.p), x.p < alpha ? 'good' : '', x.p) : '', x ? f(x.lo) : '', x ? f(x.hi) : '');
      row.push(f(f2), size(f2), b ? (x && x.p < alpha ? cell(t('hyp_yes'), 'good') : cell(t('hyp_no'), 'bad')) : cell(t('needs_boot'), 'muted'));
      rows.push(row);
    }));
    const head = ['', t('relationship'), 'β'].concat(b ? ['T', 'P', lab + lo, lab + hi] : []).concat(['f²', t('effect_size'), t('decision')]);
    return card(t('hyp_title'), table(head, rows, { title: 'hypotheses' }) + (b ? '' : `<p><button class="primary" data-act="runboot">${t('wf_run_boot')}</button></p>`),
      { note: b ? t('hyp_note', { a: alpha, test: t('opt_' + b.test) }) : t('hyp_note_noboot'), doc: b ? 'bootstrap' : 'f2' });
  }

  const GROUPS = ['path', 'total', 'indirect', 'specific', 'loading', 'weight', 'r2', 'r2adj', 'f2', 'htmt', 'alpha', 'rhoA', 'rhoC', 'ave', 'fit'];
  function bootSections(r) {
    const s = [], hiLabel = r.ci === 'bca' ? 'BCa' : t('percentile');
    GROUPS.forEach(g => {
      const rows = r.rows.filter(x => x.group === g); if (!rows.length) return;
      s.push(sec(['htmt', 'alpha', 'rhoA', 'rhoC', 'ave', 'fit'].includes(g) ? 'g_quality' : 'g_final', 'b_' + g, t('bg_' + g), () => {
        const lo = ((r.alpha / 2) * 100).toFixed(1) + '%', hi = ((1 - r.alpha / 2) * 100).toFixed(1) + '%';
        const tbl = table([t('parameter'), t('original'), t('sample_mean'), t('std_dev'), 'T', 'P', `${hiLabel} ${lo}`, `${hiLabel} ${hi}`],
          rows.map(x => [x.label, f(x.original), f(x.mean), f(x.sd), f(x.t), cell(fp(x.p) + ' ' + stars(x.p), g === 'htmt' ? '' : (x.p < r.alpha ? 'good' : ''), x.p), f(x.lo), cell(f(x.hi), g === 'htmt' && x.hi >= 1 ? 'bad' : g === 'htmt' && x.hi >= 0.85 ? 'warn' : '', x.hi)]),
          { title: 'boot_' + g, cls: 'clickable', rowAttr: i => `data-draw="${r.rows.indexOf(rows[i])}"`, bounded: ['path', 'total', 'indirect', 'specific', 'loading', 'r2', 'r2adj', 'alpha', 'rhoA', 'rhoC', 'ave'].includes(g) });
        return card(t('bg_' + g), tbl + `<div id="drawbox" class="note">${t('click_row_hist')}</div>` + ciChart(rows, g), { note: (g === 'htmt' ? t('htmt_boot_note') : t('boot_note', { b: r.samples, f: r.failed, test: t('opt_' + r.test) })), doc: r.ci === 'bca' ? 'bca' : 'bootstrap' });
      }));
    });
    s.unshift(sec('g_final', 'b_hyp', t('hyp_title'), () => hypCard(r.base, r)));
    s.splice(1, 0, sec('g_final', 'b_writeup', t('writeup'), () => card(t('assessment'), checklistHTML(assessment(r.base, r)), { note: t('assessment_note') }) + card(t('writeup'), `<div class="writeup" id="writeup">${writeup(r)}</div><button class="mini" data-act="copywriteup">${t('copy')}</button>`, { note: t('writeup_note') })));
    s.push(sec('g_data', 'b_info', t('algorithm'), () => card(t('algorithm'), table([t('setting'), t('value')], [[t('f_samples'), r.samples], [t('failed_samples'), r.failed], [t('f_ci'), t('opt_' + r.ci)], [t('f_test'), t('opt_' + r.test)], [t('f_alpha'), r.alpha], [t('f_seed'), r.meta.opts.seed], ['PLSc', r.settings.consistent ? t('yes') : t('no')], ['N', r.n]], { title: 'bootstrap_settings' }))));
    s.push(sec('g_data', 'b_base', t('base_estimates'), () => `<p class="note">${t('base_note')}</p>` + plsSections(r.base).filter(x => ['rel', 'htmt', 'fit', 'r2'].includes(x.id)).map(x => x.html()).join('')));
    return s;
  }
  // forest-style CI chart
  function ciChart(rows, g) {
    const h = 30 + rows.length * 24 + 40, w = 680, lw = Math.min(280, 20 + Math.max(...rows.map(x => x.label.length * 6.2)));
    const lo = Math.min(0, ...rows.map(x => x.lo)), hi = Math.max(0, ...rows.map(x => x.hi));
    const X = v => lw + (v - lo) / ((hi - lo) || 1) * (w - lw - 30);
    let s = `<line x1="${X(0)}" x2="${X(0)}" y1="20" y2="${h - 30}" stroke="var(--line)"/>`;
    rows.forEach((x, i) => {
      const y = 30 + i * 24, sig = g !== 'htmt' && (x.lo > 0 || x.hi < 0);
      s += `<text x="${lw - 6}" y="${y + 4}" text-anchor="end">${esc(x.label)}</text><line x1="${X(x.lo)}" x2="${X(x.hi)}" y1="${y}" y2="${y}" stroke="${sig ? 'var(--c1)' : 'var(--muted)'}" stroke-width="3"/><circle cx="${X(x.original)}" cy="${y}" r="4.5" fill="${sig ? 'var(--c1)' : 'var(--muted)'}"/>`;
    });
    [lo, (lo + hi) / 2, hi].forEach(v => { s += `<text x="${X(v)}" y="${h - 12}" text-anchor="middle">${C.opts.minus ? v.toFixed(2).replace(/^-/, FMT.MINUS) : v.toFixed(2)}</text>`; });
    return chart(`<svg class="chart" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(t('ci_plot'))}"><style>.chart text{font-family:system-ui,sans-serif;font-size:11px;fill:var(--ink,#222)}</style>${C.opts.title ? `<text class="tt" x="${w / 2}" y="14" text-anchor="middle" style="font-weight:600;font-size:13px">${esc(t('ci_plot'))}</text>` : ''}${s}</svg>`, 'ci');
  }

  function predictSections(r) {
    return [
      sec('g_final', 'pp_ind', t('pp_indicators'), () => card(t('pp_indicators'), table([t('indicator'), t('construct'), 'Q²predict', 'PLS RMSE', 'PLS MAE', 'LM RMSE', 'LM MAE', 'LM Q²predict'],
        r.rows.map(x => [x.indicator, x.construct, cell(f(x.q2), x.q2 > 0 ? 'good' : 'bad', x.q2), cell(f(x.plsRMSE), x.plsRMSE < x.lmRMSE ? 'good' : 'warn', x.plsRMSE), cell(f(x.plsMAE), x.plsMAE < x.lmMAE ? 'good' : 'warn', x.plsMAE), f(x.lmRMSE), f(x.lmMAE), f(x.lmQ2)]), { title: 'plspredict' }) +
        chart(C.grouped(r.rows.map(x => ({ label: x.indicator, values: [x.plsRMSE, x.lmRMSE] })), ['PLS-SEM RMSE', 'LM RMSE'], { title: 'RMSE' }), 'rmse') +
        chart(C.bars(r.rows.map(x => ({ label: x.indicator, value: x.q2 })), { title: 'Q²predict', thresholds: [{ value: 0, label: '0' }] }), 'q2predict'), { note: t('pp_note', { k: r.folds, r: r.reps }), doc: 'predict' })),
      sec('g_final', 'pp_lv', t('pp_constructs'), () => card(t('pp_constructs'), table([t('construct'), 'Q²predict', 'RMSE', 'MAE'], r.lvRows.map(x => [x.construct, f(x.q2), f(x.rmse), f(x.mae)]), { title: 'plspredict_lv' }))),
      sec('g_data', 'pp_err', t('pp_errors'), () => card(t('pp_errors'), `<div class="chartgrid">${r.rows.map(x => chart(C.histogram(x.errors, { title: x.indicator + ' (skew ' + f(x.errSkew, 2) + ')', width: 360, height: 200, marks: [{ value: 0, label: '0' }] }), x.indicator)).join('')}</div>`, { note: t('pp_err_note') }))
    ];
  }

  function ipmaSections(r) {
    const lv = r.lvRows, ind = r.indRows;
    const mi = a => a.reduce((s, x) => s + x.importance, 0) / a.length, mp = a => a.reduce((s, x) => s + x.performance, 0) / a.length;
    return [
      sec('g_final', 'ip_lv', t('ipma_constructs'), () => card(t('ipma_constructs') + ' – ' + r.target, chart(C.scatter(lv.map(x => ({ x: x.importance, y: x.performance, label: x.construct })), { title: t('ipma_map'), xLabel: t('importance'), yLabel: t('performance'), quadrants: { x: mi(lv), y: mp(lv) } }), 'ipma') +
        table([t('construct'), t('importance'), t('performance')], lv.map(x => [x.construct, f(x.importance), f(x.performance, 2)]), { title: 'ipma_lv' }), { note: t('ipma_note', { p: f(r.targetPerformance, 2) }), doc: 'ipma' })),
      sec('g_final', 'ip_ind', t('ipma_indicators'), () => card(t('ipma_indicators'), chart(C.scatter(ind.map(x => ({ x: x.importance, y: x.performance, label: x.indicator })), { title: t('ipma_map'), xLabel: t('importance'), yLabel: t('performance'), quadrants: { x: mi(ind), y: mp(ind) } }), 'ipma_ind') +
        table([t('indicator'), t('construct'), t('importance'), t('performance')], ind.map(x => [x.indicator, x.construct, f(x.importance), f(x.performance, 2)]), { title: 'ipma_ind' }))),
      sec('g_data', 'ip_w', t('rescaled_weights'), () => card(t('rescaled_weights'), table([t('construct'), t('indicator'), t('weight')], r.rescaledWeights.flatMap(w => w.indicators.map((n, q) => [w.construct, n, f(w.weights[q])])), { title: 'ipma_weights' })))
    ];
  }

  function mgaSections(r) {
    const out = [];
    r.results.forEach((res, k) => {
      const lab = res.g1 + ' vs ' + res.g2;
      ['path', 'total', 'indirect', 'r2', 'loading', 'weight'].forEach(g => {
        const rows = res.rows.filter(x => x.group === g); if (!rows.length) return;
        const bt = !!res.bootSamples;
        out.push(sec('g_final', 'm' + k + g, t('bg_' + g), () => card(t('bg_' + g) + ' – ' + lab, table([t('parameter'), res.g1 + ` (n=${res.n1})`, res.g2 + ` (n=${res.n2})`, t('difference'), t('perm_p')].concat(bt ? ['SE 1', 'SE 2', 'PLS-MGA p (1>2)', 'PLS-MGA p', t('parametric') + ' p', 'Welch-Satterthwaite p'] : []),
          rows.map(x => [x.label, f(x.g1), f(x.g2), f(x.diff), cell(fp(x.p) + ' ' + stars(x.p), x.p < 0.05 ? 'good' : '', x.p)].concat(bt ? [f(x.se1), f(x.se2), fp(x.hP1), cell(fp(x.hP2), x.hP2 < 0.05 ? 'good' : '', x.hP2), cell(fp(x.parP), x.parP < 0.05 ? 'good' : '', x.parP), cell(fp(x.wsP), x.wsP < 0.05 ? 'good' : '', x.wsP)] : [])), { title: 'mga_' + g }) +
          (g === 'path' ? chart(C.grouped(rows.map(x => ({ label: x.label, values: [x.g1, x.g2] })), [res.g1, res.g2], { title: t('path_coefs') }), 'mga') : ''), { note: t('mga_note', { p: res.permutations }) + (res.bootSamples ? ' ' + t('mga_boot_note', { b: res.bootSamples }) : ''), doc: 'mga' })));
      });
      out.push(sec('g_quality', 'micom' + k, 'MICOM', () => card(t('micom2'), table([t('construct'), 'c', '5% quantile', t('perm_p'), t('result')], res.micom.map(x => [x.construct, f(x.c, 4), f(x.c5, 4), fp(x.pc), cell(x.c >= x.c5 ? t('established') : t('not_established'), x.c >= x.c5 ? 'good' : 'bad')]), { title: 'micom2' }), { note: t('micom2_note'), doc: 'micom' }) +
        card(t('micom3'), table([t('construct'), t('mean_diff'), '2.5%', '97.5%', t('perm_p'), t('logvar_ratio'), '2.5%', '97.5%', t('perm_p')], res.micom.map(x => [x.construct, f(x.meanDiff), f(x.meanLo), f(x.meanHi), cell(fp(x.pMean), x.pMean < 0.05 ? 'warn' : 'good', x.pMean), f(x.varDiff), f(x.varLo), f(x.varHi), cell(fp(x.pVar), x.pVar < 0.05 ? 'warn' : 'good', x.pVar)]), { title: 'micom3' }), { note: t('micom3_note') })));
    });
    return out;
  }

  function ncaSections(r) {
    return [sec('g_final', 'nca_d', t('nca_effects'), () => card(t('nca_effects'), table([t('relationship'), t('effect_size_d'), t('perm_p'), t('result')], r.rows.map(x => [x.x + ' → ' + x.y, f(x.d), fp(x.p), cell(x.d >= 0.1 && x.p < 0.05 ? t('necessary') : t('not_necessary'), x.d >= 0.1 && x.p < 0.05 ? 'good' : '')]), { title: 'nca' }), { note: t('nca_note'), doc: 'nca' })),
      sec('g_final', 'nca_plot', t('nca_plots'), () => r.rows.map(x => card(x.x + ' → ' + x.y, `<div class="chartgrid">${chart(C.scatter(x.points.map(p => ({ x: p[0], y: p[1] })), { step: x.steps, title: 'CE-FDH  d = ' + f(x.d), xLabel: x.x, yLabel: x.y }), 'nca')}${table([x.y + ' %', x.x + ' % ' + t('required')], x.bottleneck.map(b => [String(b.y), b.x === null ? 'NA' : f(b.x, 1)]), { title: 'bottleneck' })}</div>`)).join(''))];
  }

  function processVars() {
    const v = numNames();
    const ok = editor.model.constructs.length && !E.validate(editor.model, S.ds).length;
    return (ok ? editor.model.constructs.map(c => 'LV: ' + c.name) : []).concat(v);
  }
  const pcell = p => cell(fp(p) + ' ' + stars(p), p < 0.05 ? 'good' : '', p);
  const thr = (v, ok, label) => cell(f(v), ok ? 'good' : 'warn', v);
  // toolkit handed to plugin result renderers
  // fmt: YPFormat (APA number formatting); pEq(p) gives "= .023" / "< .001" for prose; ts(): the table & figure style
  const UI = { t, f, fp, pEq, esc, stars, table, cell, chart, card, sec, pcell, C, E, S, fmt: FMT, ts: () => S.ts, matrixTable: (...a) => matrixTable(...a), lang: () => S.lang, toast };
  function cbsemSections(r) {
    const F = r.fit;
    const fitRows = [
      ['χ²', f(F.chi2), ''], ['df', String(F.df), ''], ['p (χ²)', fp(F.p), '> 0.05'], ['χ²/df', f(F.chi2 / F.df), '< 3'],
      ['CFI', thr(F.cfi, F.cfi >= 0.95), '≥ 0.95'], ['TLI', thr(F.tli, F.tli >= 0.95), '≥ 0.95'],
      ['RMSEA', thr(F.rmsea, F.rmsea <= 0.06), '≤ 0.06'], ['RMSEA 90% CI', f(F.rmseaLo) + ' – ' + f(F.rmseaHi), ''],
      ['SRMR', thr(F.srmr, F.srmr <= 0.08), '≤ 0.08'], ['GFI', f(F.gfi), '≥ 0.90'], ['AGFI', f(F.agfi), '≥ 0.90'], ['NFI', f(F.nfi), '≥ 0.90'],
      ['AIC', f(F.aic, 1), t('lower_better')], ['BIC', f(F.bic, 1), t('lower_better')], ['N', String(r.n), ''], [t('free_params'), String(F.params), ''], [t('iterations'), String(F.iterations) + (F.converged ? '' : ' ⚠'), '']];
    const N = r.constructs;
    return [
      sec('g_quality', 'cb_fit', t('cb_fit'), () => (r.heywood ? `<p class="warn">⚠ ${t('heywood')}</p>` : '') + card(t('cb_fit'), table(['', t('value'), t('guideline')], fitRows, { title: 'cbsem_fit' }), { note: t('cb_fit_note'), doc: 'cbfit' })),
      sec('g_final', 'cb_paths', t('path_coefs'), () => card(t('path_coefs'), table([t('relationship'), t('estimate'), 'SE', 'z', 'p', t('std_estimate')].concat(r.boot ? ['Boot SE', 'Boot p', '2.5%', '97.5%'] : []), r.paths.map(p => [p.from + ' → ' + p.to, f(p.est), f(p.se), f(p.z), pcell(p.p), f(p.std)].concat(r.boot ? [f(p.bootSE), pcell(p.bootP), f(p.lo), f(p.hi)] : [])), { title: 'cbsem_paths' }) +
        chart(C.bars(r.paths.map(p => ({ label: p.from + ' → ' + p.to, value: p.std })), { title: t('std_estimate') }), 'cbsem_paths'), { note: t('cb_paths_note'), doc: 'cbsem' })),
      sec('g_final', 'cb_load', t('outer_loadings'), () => card(t('outer_loadings'), table([t('construct'), t('indicator'), t('estimate'), 'SE', 'z', 'p', t('std_estimate')].concat(r.boot ? ['Boot SE', '2.5%', '97.5%'] : []), r.loadings.map(l => [l.construct, l.indicator, f(l.est), l.fixed ? t('fixed') : f(l.se), l.fixed ? '' : f(l.z), l.fixed ? cell('') : pcell(l.p), cell(f(l.std), l.std < 0.7 ? 'warn' : '', l.std)].concat(r.boot ? [f(l.bootSE), f(l.lo), f(l.hi)] : [])), { title: 'cbsem_loadings' }) +
        chart(C.bars(r.loadings.map(l => ({ label: l.indicator, value: l.std })), { title: t('std_estimate'), thresholds: [{ value: 0.7, label: '0.70' }] }), 'cbsem_loadings'), { note: t('cb_load_note'), doc: 'cbsem' })),
      sec('g_final', 'cb_r2', t('r2'), () => card(t('r2'), table([t('construct'), 'R²'], r.r2.map(x => [x.construct, f(x.r2)]), { title: 'cbsem_r2' }), { doc: 'cbsem' })),
      sec('g_final', 'cb_eff', t('total_effects'), () => card(t('total_effects') + ' (' + t('std_estimate') + ')', table([t('relationship'), t('direct'), t('indirect_total'), t('total')], r.effects.map(e => [e.from + ' → ' + e.to, f(e.direct), f(e.indirect), f(e.total)]), { title: 'cbsem_effects', bounded: true }), { doc: 'effects' })),
      sec('g_quality', 'cb_rel', t('reliability'), () => card(t('reliability'), table([t('construct'), 'CR', 'AVE', '√AVE'], r.reliability.map(x => [x.construct, cell(f(x.cr), x.cr >= 0.7 ? 'good' : 'warn', x.cr), cell(f(x.ave), x.ave >= 0.5 ? 'good' : 'bad', x.ave), f(Math.sqrt(x.ave))]), { title: 'cbsem_reliability' }) +
        matrixTable(N, N, r.lvcorr.map((row, i) => row.map((v, j) => (i === j ? Math.sqrt(r.reliability[i].ave) : v))), { skip: (i, j) => j > i, cls: (v, i, j) => i === j ? 'diag' : (Math.abs(v) > Math.min(Math.sqrt(r.reliability[i].ave), Math.sqrt(r.reliability[j].ave)) ? 'bad' : ''), title: 'cbsem_fornell', caption: t('fornell'), bounded: true }), { note: t('cb_rel_note'), doc: 'ave' })),
      sec('g_data', 'cb_var', t('cb_variances'), () => card(t('cb_variances'), table(['', t('type'), t('estimate'), 'SE', 'z', 'p', t('std_estimate')], r.covs.map(c => [c.a === c.b ? c.a : c.a + ' ↔ ' + c.b, t('cbk_' + c.kind), cell(f(c.est), c.kind !== 'cov' && c.est < 0 ? 'bad' : '', c.est), f(c.se), f(c.z), pcell(c.p), f(c.std)]).concat(r.resid.map(x => [x.indicator, t('cbk_error'), cell(f(x.est), x.est < 0 ? 'bad' : '', x.est), f(x.se), f(x.z), pcell(x.p), f(x.std)])).concat((r.ecovs || []).map(x => [x.a + ' ↔ ' + x.b, t('cbk_ecov'), f(x.est), f(x.se), f(x.z), pcell(x.p), f(x.std)])), { title: 'cbsem_variances' }))),
      sec('g_quality', 'cb_mi', t('cb_mi'), () => card(t('cb_mi'), table([t('parameter'), t('type'), 'MI', 'p', 'EPC', t('std_epc')], (r.mi || []).filter(x => x.mi >= 3.84).slice(0, 40).map(x => [x.label, t('mi_' + x.type), cell(f(x.mi, 2), x.mi >= 10 ? 'warn' : '', x.mi), fp(x.p), f(x.epc), f(x.sepc)]), { title: 'cbsem_mi' }), { note: t('cb_mi_note'), doc: 'cbmi' })),
      sec('g_data', 'cb_res', t('cb_residuals'), () => card(t('cb_residuals'), chart(C.heatmap(r.indicators, r.indicators, r.resCorr, { lower: true, hideDiag: true, min: -0.2, max: 0.2, title: t('cb_residuals') }), 'residuals'), { note: t('cb_res_note') }))
    ];
  }
  function segSections(r) {
    const isF = r.kind === 'fimix', segs = r.segments, head = [t('relationship'), t('global')].concat(segs.map(s => t('segment') + ' ' + s.segment));
    const out = [];
    if (isF) {
      const crit = ['aic', 'aic3', 'aic4', 'bic', 'caic', 'hq', 'mdl5'], minOf = k => Math.min(...r.table.map(x => x[k]));
      out.push(sec('g_quality', 'fx_crit', t('fx_criteria'), () => card(t('fx_criteria'), table(['K', 'lnL', 'AIC', 'AIC3', 'AIC4', 'BIC', 'CAIC', 'HQ', 'MDL5', 'EN'], r.table.map(x => [String(x.K), f(x.lnL, 2)].concat(crit.map(k => cell(f(x[k], 2), x[k] === minOf(k) ? 'good' : '', x[k]))).concat([f(x.en)])), { title: 'fimix_criteria' }), { note: t('fx_crit_note'), doc: 'fimix' })));
    }
    out.push(sec('g_final', 'seg_paths', t('seg_results'), () => card(t('seg_sizes'), table([t('segment'), t('share'), 'N'], segs.map(s => [String(s.segment), f(s.share * 100, 1) + '%', String(s.count)]), { title: 'segment_sizes' }) +
      (isF ? '' : `<p class="meta">${t('pos_objective', { a: f(r.globalObjective), b: f(r.objective) })}</p>`), { doc: isF ? 'fimix' : 'pos' }) +
      card(t('path_coefs'), table(head, r.global.map((g, q) => [g.from + ' → ' + g.to, f(g.value)].concat(segs.map(s => f(s.paths[q].value)))), { title: 'segment_paths' }) +
        chart(C.grouped(r.global.map((g, q) => ({ label: g.from + ' → ' + g.to, values: [g.value].concat(segs.map(s => s.paths[q].value)) })), [t('global')].concat(segs.map(s => t('segment') + ' ' + s.segment)), { title: t('path_coefs') }), 'segments')) +
      card('R²', table([t('construct')].concat(isF ? [] : [t('global')]).concat(segs.map(s => t('segment') + ' ' + s.segment)), segs[0].r2.map((x, q) => [x.construct].concat(isF ? [] : [f(r.globalR2[q].r2)]).concat(segs.map(s => f(s.r2[q].r2)))), { title: 'segment_r2' }), { note: isF ? t('fx_seg_note') : t('pos_note', { m: r.minSize }) })));
    out.push(sec('g_data', 'seg_mem', t('membership'), () => card(t('membership'), table(['#', t('segment')].concat(isF ? segs.map(s => 'P(' + s.segment + ')') : []), r.membership.map(x => [String(x.row), String(x.segment)].concat(isF ? x.probs.map(v => f(v)) : [])), { title: 'membership' }) + `<button data-act="addseg">＋ ${t('add_segments')}</button>`, { note: t('membership_note') })));
    return out;
  }
  function ctaSections(r) {
    return [sec('g_quality', 'cta', t('an_cta'), () => r.constructs.map(c => card(c.construct + ' – ' + (c.reflectiveRejected ? t('cta_reject') : t('cta_keep')),
      table([t('tetrad'), t('value'), t('sample_mean'), t('std_dev'), 'T', 'p', t('ci_low_adj'), t('ci_high_adj'), t('result')], c.rows.map(x => [x.tetrad, f(x.value, 4), f(x.mean, 4), f(x.sd, 4), f(x.t), fp(x.p), f(x.lo, 4), f(x.hi, 4), cell(x.sig ? t('cta_nonzero') : t('cta_zero'), x.sig ? 'bad' : 'good')]), { title: 'cta_' + c.construct }),
      { note: t('cta_note', { m: c.tetrads, a: f(c.adjAlpha, 4), b: r.samples }), doc: 'cta' })).join(''))];
  }
  function copulaSections(r) {
    return [
      sec('g_quality', 'cop_tests', t('cop_tests'), () => card(t('cop_tests'), table([t('outcome'), t('model'), t('term'), t('value'), t('std_dev'), 'T', 'p', '2.5%', '97.5%'], r.tests.flatMap(x => x.copulas.map(c => [x.outcome, x.model, c.term, f(c.value), f(c.sd), f(c.t), cell(fp(c.p), c.p < 0.05 ? 'bad' : 'good', c.p), f(c.lo), f(c.hi)]).concat(x.paths.map(pp => [x.outcome, x.model, pp.term + ' (' + t('original') + ' ' + f(pp.original) + ')', f(pp.value), f(pp.sd), f(pp.t), fp(pp.p), f(pp.lo), f(pp.hi)]))), { title: 'copula' }), { note: t('cop_note', { b: r.samples }), doc: 'copula' })),
      sec('g_quality', 'cop_norm', t('cop_normality'), () => card(t('cop_normality'), table([t('construct'), 'KS D', t('critical_5'), t('skewness'), t('kurtosis'), t('result')], r.normality.map(x => [x.construct, f(x.D), f(x.crit), f(x.skew), f(x.kurt), cell(x.nonNormal ? t('nonnormal') : t('normal_like'), x.nonNormal ? 'good' : 'warn')]), { title: 'copula_normality' }), { note: t('cop_norm_note'), doc: 'copula' }))];
  }
  function processLabel(r, key) {
    const W = r.w, lv = r.wvals || [], lvl = q => [t('low'), t('mean'), t('high')][q] + ' (' + f(lv[q]) + ')';
    const M = i => r.m[i];
    let m;
    if (key === 'total') return t('total') + ': ' + r.x + ' → ' + r.y;
    if (key === 'direct') return t('direct') + ': ' + r.x + ' → ' + r.y;
    if (key === 'total_ind') return t('indirect_total');
    if ((m = key.match(/^ind_(\d)$/))) { const i = +m[1]; if (r.pmodel === 6 && i === 2) return r.x + ' → ' + M(0) + ' → ' + M(1) + ' → ' + r.y; return r.x + ' → ' + M(i) + ' → ' + r.y; }
    if ((m = key.match(/^cond_(\d)$/))) return t('cond_effect') + ' ' + r.x + ' → ' + r.y + ' | ' + W + ' = ' + lvl(+m[1]);
    if ((m = key.match(/^cind_(\d)_(\d)$/))) return r.x + ' → ' + M(+m[1]) + ' → ' + r.y + ' | ' + W + ' = ' + lvl(+m[2]);
    if ((m = key.match(/^imm_(\d)$/))) return t('imm') + ' (' + M(+m[1]) + ')';
    return key;
  }
  function processSections(r) {
    return [
      sec('g_final', 'pr_eff', t('pr_effects'), () => card(t('pm_' + r.pmodel), table([t('effect'), t('value'), 'Boot SE', 'Boot 2.5%', 'Boot 97.5%', t('result')], r.effects.map((e, q) => [processLabel(r, e.key), f(e.value), f(e.se), f(e.lo), f(e.hi), cell(e.lo > 0 || e.hi < 0 ? t('significant') : t('not_significant'), e.lo > 0 || e.hi < 0 ? 'good' : '')].concat([])), { title: 'process_effects' }) +
        (r.condSE ? table([t('cond_effect'), 'SE', 't', 'p'], r.wvals.map((w, q) => { const e = r.effects.find(x => x.key === 'cond_' + q), tt = e.value / r.condSE[q]; return [processLabel(r, 'cond_' + q), f(r.condSE[q]), f(tt), fp(E.tTwoTailedP(tt, r.equations[0].df))]; }), { title: 'process_conditional' }) : ''), { note: t('pr_note', { b: r.samples, n: r.n }) + (r.center ? ' ' + t('pr_centered') : ''), doc: 'process' })),
      sec('g_final', 'pr_eq', t('pr_equations'), () => r.equations.map(eq => card(t('outcome') + ': ' + eq.outcome, `<p class="meta">R² = ${f(eq.r2)} · F = ${f(eq.F, 2)} · df = ${eq.df}</p>` + table([t('term'), 'b', 'SE', 't', 'p', 'LLCI', 'ULCI'], eq.terms.map(x => [x.name, f(x.b), f(x.se), f(x.t), pcell(x.p), f(x.lo), f(x.hi)]), { title: 'process_' + eq.outcome }))).join(''))];
  }

  function sampleSizeInputs(fd) {
    const m = editor.model, o = { pmin: +fd.ssPmin || 0.2, alpha: +fd.ssAlpha || 0.05, power: +fd.ssPower || 0.8 };
    if (m.constructs.length) {
      const maxForm = Math.max(0, ...m.constructs.filter(c => c.mode === 'B').map(c => c.indicators.length));
      const maxArrows = Math.max(0, ...m.constructs.map(c => m.paths.filter(p => p.to === c.id).length + (m.interactions || []).filter(i => i.y === c.id).length));
      o.tenTimes = 10 * Math.max(maxForm, maxArrows);
    }
    const r = S.results.pls || S.results.plsc;
    if (r) { let best = null; r.pred.forEach((P, j) => P.forEach(i => { const v = Math.abs(r.paths[j][i]); if (!best || v < best.v) best = { v, label: r.constructs[i] + ' → ' + r.constructs[j] }; })); if (best) o.fromModel = best; }
    if (S.ds) o.currentN = S.ds.n;
    return o;
  }
  function bootTable(rows, title, bounded) {
    return table([t('parameter'), t('original'), t('sample_mean'), t('std_dev'), 'T', 'P', '2.5%', '97.5%'], rows.map(x => [x.label, f(x.original), f(x.mean), f(x.sd), f(x.t), cell(fp(x.p) + ' ' + stars(x.p), x.p < 0.05 ? 'good' : '', x.p), f(x.lo), f(x.hi)]), { title, bounded });
  }
  function gscaSections(r) {
    const grp = g => r.rows.filter(x => x.group === g), fitRow = k => r.rows.find(x => x.key === 'fit|' + k);
    return [
      sec('g_quality', 'gs_fit', t('model_fit'), () => card(t('model_fit') + ' (GSCA)', table(['', t('value'), '2.5%', '97.5%'], ['FIT', 'AFIT', 'GFI', 'SRMR'].map(k => { const x = fitRow(k); return [k, f(x.original), f(x.lo), f(x.hi)]; }), { title: 'gsca_fit' }), { note: t('gsca_fit_note', { b: r.samples, i: r.iterations }), doc: 'gsca' })),
      sec('g_final', 'gs_path', t('path_coefs'), () => card(t('path_coefs'), bootTable(grp('path'), 'gsca_paths', true) + chart(C.bars(grp('path').map(x => ({ label: x.label, value: x.original })), { title: t('path_coefs') }), 'gsca_paths'), { doc: 'gsca' }) + card('R²', bootTable(grp('r2'), 'gsca_r2', true))),
      sec('g_final', 'gs_w', t('outer_model'), () => card(t('bg_weight'), bootTable(grp('weight'), 'gsca_weights')) + card(t('bg_loading'), bootTable(grp('loading'), 'gsca_loadings', true))),
      sec('g_data', 'gs_corr', t('lv_corr'), () => card(t('lv_corr'), matrixTable(r.constructs, r.constructs, r.lvCorr, { title: 'gsca_lvcorr', bounded: true })))
    ];
  }
  function cvpatSections(r) {
    const line = (lbl, x) => [lbl, f(x.plsLoss), f(x.benchLoss), f(x.diff), f(x.t), cell(fp(x.p), x.p < 0.05 ? 'good' : 'warn', x.p)];
    const head = [t('construct'), t('loss_pls'), t('loss_bench'), t('loss_diff'), 't', 'p'];
    return [sec('g_final', 'cv', t('an_cvpat'), () => ['ia', 'lm'].map(b => card(t('cvpat_vs_' + b), table(head, [line(t('overall'), r.overall[b])].concat(r.constructs.map(c => line(c.construct, c[b]))), { title: 'cvpat_' + b }), { note: t('cvpat_note', { k: r.folds, r: r.reps }), doc: 'cvpat' })).join(''))];
  }
  function logitSections(r) {
    const roc = (() => { const pts = [[0, 0]], P = r.events, N = r.n - r.events; let tp = 0, fp_ = 0; r.fitted.slice().reverse().forEach(([, y]) => { if (y) tp++; else fp_++; pts.push([fp_ / N, tp / P]); }); return pts; })();
    const tb = r.table;
    return [
      sec('g_final', 'lg_coef', t('coefficients'), () => (r.separation ? `<p class="warn">⚠ ${t('separation')}</p>` : '') + card(t('an_logistic') + ': ' + r.y + ' (' + t('event') + ' = ' + r.event + ', ' + t('reference_cat') + ' = ' + r.reference + ')',
        table([t('term'), 'B', 'SE', 'z', 'p', t('odds_ratio'), 'OR 2.5%', 'OR 97.5%', 'VIF'], r.terms.map(x => [x.name, f(x.b), f(x.se), f(x.z), pcell(x.p), f(x.or), f(x.orLo), f(x.orHi), f(x.vif)]), { title: 'logistic' }), { note: t('logit_note'), doc: 'logistic' })),
      sec('g_quality', 'lg_fit', t('model_fit'), () => card(t('model_fit'), table(['', t('value')], [['N', String(r.n)], [t('events'), String(r.events)], ['−2LL', f(r.deviance, 2)], ['LR χ² (df = ' + r.LRdf + ')', f(r.LR, 2)], ['p (LR)', fp(r.LRp)], ['McFadden R²', f(r.mcfadden)], ['Cox & Snell R²', f(r.coxSnell)], ['Nagelkerke R²', f(r.nagelkerke)], ['AIC', f(r.aic, 2)], ['BIC', f(r.bic, 2)], ['AUC (ROC)', f(r.auc)], ['Hosmer–Lemeshow χ² (df = ' + r.hlDf + ')', f(r.hl, 2)], ['p (HL)', cell(fp(r.hlP), r.hlP >= 0.05 ? 'good' : 'warn', r.hlP)]], { title: 'logistic_fit' }), { doc: 'logistic' }) +
        card(t('classification'), table(['', t('pred_event'), t('pred_ref')], [[t('obs_event'), String(tb.tp), String(tb.fn)], [t('obs_ref'), String(tb.fp), String(tb.tn)]], { title: 'classification' }) + `<p class="meta">${t('accuracy')} ${f(tb.accuracy * 100, 1)}% · ${t('sensitivity')} ${f(tb.sensitivity * 100, 1)}% · ${t('specificity')} ${f(tb.specificity * 100, 1)}% (cut-off 0.5)</p>` +
        chart(C.scatter([], { lines: [{ points: roc, label: 'ROC (AUC ' + f(r.auc) + ')' }, { points: [[0, 0], [1, 1]], color: 'var(--muted)' }], xLabel: '1 − ' + t('specificity'), yLabel: t('sensitivity'), xmin: 0, xmax: 1, ymin: 0, ymax: 1, width: 420, height: 400, title: 'ROC' }), 'roc')))
    ];
  }
  function ssSections(r) {
    return [sec('g_final', 'ss', t('an_samplesize'), () => card(t('an_samplesize'), `<p class="big">n<sub>min</sub> = <b>${r.n}</b> <span class="meta">(|β|<sub>min</sub> = ${f(r.pmin, 2)}, α = ${r.alpha}, ${t('power')} = ${r.power})</span></p>` +
      table(['|β|min', 'n min'], r.table.map(x => [f(x.beta, 2), String(x.n)]), { title: 'sample_size' }) +
      `<ul>${r.fromModel ? `<li>${t('ss_from_model', { p: esc(r.fromModel.label), b: f(r.fromModel.v), n: Math.ceil((r.z / r.fromModel.v) ** 2) })}</li>` : ''}${r.tenTimes ? `<li>${t('ss_ten_times', { n: r.tenTimes })}</li>` : ''}${r.currentN ? `<li>${t('ss_current', { n: r.currentN })}</li>` : ''}</ul>` +
      chart(C.bars(r.table.map(x => ({ label: '|β| = ' + x.beta, value: x.n })), { title: 'n min' }), 'sample_size'), { note: t('ss_note'), doc: 'samplesize' }))];
  }

  // ---------------------------------------------------- assessment & write-up
  function assessment(r, rb) {
    const items = [], real = r.constructs.map((_, j) => j).filter(j => !r.isInter[j]);
    const refl = real.filter(j => r.modes[j] === 'A' && r.indicators[j].length > 1), form = real.filter(j => r.modes[j] === 'B');
    const add = (status, key, vars) => items.push({ status, text: t(key, vars) });
    if (!r.converged) add('bad', 'chk_converge');
    const L = []; refl.forEach(j => r.loadings[j].forEach((v, q) => L.push({ v, name: r.indicators[j][q] })));
    const low = L.filter(x => x.v < 0.708), vlow = L.filter(x => x.v < 0.4);
    add(vlow.length ? 'bad' : low.length ? 'warn' : 'ok', 'chk_loadings', { n: low.length, list: low.map(x => x.name).join(', ') || '–' });
    const relBad = refl.filter(j => r.reliability[j].rhoA < 0.7 || r.reliability[j].rhoC < 0.7), relHigh = refl.filter(j => r.reliability[j].rhoC > 0.95);
    add(relBad.length ? 'bad' : relHigh.length ? 'warn' : 'ok', 'chk_reliability', { list: relBad.concat(relHigh).map(j => r.constructs[j]).join(', ') || '–' });
    const aveBad = refl.filter(j => r.reliability[j].ave < 0.5);
    add(aveBad.length ? 'bad' : 'ok', 'chk_ave', { list: aveBad.map(j => r.constructs[j]).join(', ') || '–' });
    let hmax = 0, hpair = ''; real.forEach((i, a) => real.forEach((j, b) => { if (b > a && r.htmt[i][j] > hmax) { hmax = r.htmt[i][j]; hpair = r.constructs[i] + ' – ' + r.constructs[j]; } }));
    add(hmax >= 0.9 ? 'bad' : hmax >= 0.85 ? 'warn' : 'ok', 'chk_htmt', { v: f(hmax), pair: hpair });
    if (rb) { const hu = rb.rows.filter(x => x.group === 'htmt'), mx = hu.reduce((a, x) => (x.hi > a.hi ? x : a), { hi: -Infinity }); if (hu.length) add(mx.hi >= 1 ? 'bad' : mx.hi >= 0.9 ? 'warn' : 'ok', 'chk_htmt_ci', { v: f(mx.hi), pair: mx.label }); }
    if (form.length) { let vmax = 0; form.forEach(j => r.outerVIF[j].forEach(v => { vmax = Math.max(vmax, v); })); add(vmax >= 5 ? 'bad' : vmax >= 3 ? 'warn' : 'ok', 'chk_outer_vif', { v: f(vmax) }); }
    let ivmax = 0; r.pred.forEach((P, j) => P.forEach(i => { if (isFinite(r.innerVIF[i][j])) ivmax = Math.max(ivmax, r.innerVIF[i][j]); }));
    add(ivmax >= 5 ? 'bad' : ivmax >= 3 ? 'warn' : 'ok', 'chk_inner_vif', { v: f(ivmax) });
    if (rb) { const ps = rb.rows.filter(x => x.group === 'path'), ns = ps.filter(x => !(x.p < 0.05)); add(ns.length ? 'info' : 'ok', 'chk_paths', { s: ps.length - ns.length, n: ps.length, list: ns.map(x => x.label).join(', ') || '–' }); }
    const r2 = r.pred.map((P, j) => (P.length && !r.isInter[j] ? r.r2[j] : null)).filter(v => v !== null);
    if (r2.length) add(Math.min(...r2) < 0.1 ? 'warn' : 'info', 'chk_r2', { lo: f(Math.min(...r2)), hi: f(Math.max(...r2)) });
    const sr = r.fit.saturated.srmr; add(sr > 0.08 ? 'warn' : 'ok', 'chk_srmr', { v: f(sr) });
    let bmin = Infinity; r.pred.forEach((P, j) => P.forEach(i => { bmin = Math.min(bmin, Math.abs(r.paths[j][i])); }));
    if (isFinite(bmin) && bmin > 0) { const need = Math.ceil((2.486 / bmin) ** 2); add(r.n >= need ? 'ok' : 'warn', 'chk_n', { n: r.n, need, b: f(bmin) }); }
    return items;
  }
  function checklistHTML(items) {
    const icon = { ok: '✓', warn: '⚠', bad: '✗', info: 'ℹ' };
    return `<ul class="checklist">${items.map(x => `<li class="${x.status}"><span>${icon[x.status]}</span>${esc(x.text)}</li>`).join('')}</ul>`;
  }
  function writeup(rb) {
    const r = rb.base, ar = S.lang === 'ar', real = r.constructs.map((_, j) => j).filter(j => !r.isInter[j]);
    const refl = real.filter(j => r.modes[j] === 'A' && r.indicators[j].length > 1);
    const span = a => (a.length ? f(Math.min(...a)) + '–' + f(Math.max(...a)) : '–');
    const pAPA = p => (p < 0.001 ? '< .001' : '= ' + p.toFixed(3).replace(/^0/, ''));
    const L = []; refl.forEach(j => r.loadings[j].forEach(v => L.push(v)));
    const rel = k => refl.map(j => r.reliability[j][k]);
    let hmax = 0; real.forEach((i, a) => real.forEach((j, b) => { if (b > a) hmax = Math.max(hmax, r.htmt[i][j]); }));
    const hu = rb.rows.filter(x => x.group === 'htmt'), hiMax = hu.length ? Math.max(...hu.map(x => x.hi)) : NaN;
    let iv = []; r.pred.forEach((P, j) => P.forEach(i => { if (isFinite(r.innerVIF[i][j])) iv.push(r.innerVIF[i][j]); }));
    const paths = rb.rows.filter(x => x.group === 'path');
    const r2s = r.pred.map((P, j) => (P.length && !r.isInter[j] ? r.constructs[j] + ' (R² = ' + f(r.r2[j]) + ')' : null)).filter(Boolean);
    const ci = x => '[' + f(x.lo) + ', ' + f(x.hi) + ']';
    const pathTxt = paths.map(x => x.label.replace(' -> ', ' → ') + ' (β = ' + f(x.original) + ', t = ' + f(x.t, 2) + ', p ' + pAPA(x.p) + ', 95% CI ' + ci(x) + ')');
    const sig = paths.filter(x => x.p < 0.05), ns = paths.filter(x => !(x.p < 0.05));
    if (ar) return `<p>قُيِّم نموذج القياس وفق إرشادات Hair وآخرين (2019). تراوحت التشبعات الخارجية بين ${span(L)}${L.filter(v => v < 0.708).length ? `، وجاء ${L.filter(v => v < 0.708).length} منها دون 0.708` : '، وكلها فوق 0.708'}. وتراوح معامل ألفا كرونباخ بين ${span(rel('alpha'))}، وρA بين ${span(rel('rhoA'))}، والثبات المركب ρc بين ${span(rel('rhoC'))}، ومتوسط التباين المستخلص (AVE) بين ${span(rel('ave'))}. وبلغت أعلى قيمة لنسبة HTMT ${f(hmax)}${isFinite(hiMax) ? `، وأعلى حدّ أعلى لفترة الثقة 95% ${f(hiMax)}` : ''}${hmax < 0.85 ? '، مما يدعم الصدق التمايزي' : ''}.</p>
      <p>وفي النموذج الهيكلي تراوحت قيم VIF الداخلية بين ${span(iv)}. وأظهر الإقلاع الذاتي بـ ${rb.samples} عينة فرعية أن ${sig.length} من ${paths.length} مسارات دالة إحصائياً عند 0.05: ${sig.length ? pathTxt.filter((_, q) => paths[q].p < 0.05).join('؛ ') : '–'}.${ns.length ? ` ولم تكن المسارات التالية دالة: ${pathTxt.filter((_, q) => !(paths[q].p < 0.05)).join('؛ ')}.` : ''} ويفسّر النموذج من تباين المتغيرات التابعة: ${r2s.join('، ')}.</p>
      <p class="note">استُعمل برنامج BabPls (الإصدار ${window.YPDocs.version}) بمخطط ترجيح ${t('opt_' + r.settings.scheme)} و${rb.samples} عينة إقلاع (${t('opt_' + rb.ci)}، ${t('opt_' + rb.test)}).</p>`;
    return `<p>The measurement model was assessed following Hair et al. (2019). Outer loadings ranged from ${span(L)}${L.filter(v => v < 0.708).length ? `, with ${L.filter(v => v < 0.708).length} below 0.708` : ', all above 0.708'}. Cronbach’s alpha ranged from ${span(rel('alpha'))}, ρA from ${span(rel('rhoA'))} and composite reliability ρc from ${span(rel('rhoC'))}; the average variance extracted (AVE) ranged from ${span(rel('ave'))}. The highest HTMT ratio was ${f(hmax)}${isFinite(hiMax) ? ` and the highest upper bound of the 95% confidence intervals was ${f(hiMax)}` : ''}${hmax < 0.85 ? ', supporting discriminant validity' : ''}.</p>
      <p>In the structural model, inner VIF values ranged from ${span(iv)}. Bootstrapping with ${rb.samples} subsamples showed ${sig.length} of ${paths.length} paths to be significant at the 5% level: ${sig.length ? pathTxt.filter((_, q) => paths[q].p < 0.05).join('; ') : '–'}.${ns.length ? ` The following paths were not significant: ${pathTxt.filter((_, q) => !(paths[q].p < 0.05)).join('; ')}.` : ''} The model explains ${r2s.join(', ')}.</p>
      <p class="note">Analysis performed with BabPls (version ${window.YPDocs.version}) using the ${t('opt_' + r.settings.scheme).toLowerCase()} weighting scheme and ${rb.samples} bootstrap subsamples (${t('opt_' + rb.ci).toLowerCase()} confidence intervals, ${t('opt_' + rb.test).toLowerCase()} test).</p>`;
  }

  // ------------------------------------------------------- Excel export of all results
  function exportExcel() {
    const kinds = KIND_ORDER.filter(k => S.results[k]); if (!kinds.length) return;
    const st = S.ts, sheets = [], toNum = v => (typeof v === 'string' && /^\s*[-−]?(\d+(\.\d*)?|\.\d+)(e[-+]?\d+)?\s*$/i.test(v) ? Number(v.replace('−', '-')) : v);
    const z = n => '0'.repeat(n), dfmt = st.apa ? '.' + z(st.dec) : '0.' + z(st.dec), dfmt0 = '0.' + z(st.dec);
    const pfmt = `[<${(Math.pow(10, -st.pDec)).toFixed(st.pDec)}]"<${st.apa ? '' : '0'}.${z(st.pDec - 1)}1";${st.apa ? '' : '0'}.${z(st.pDec)}`;
    const ruled = st.rules !== 'none', grid = st.rules === 'grid';
    let nt = 0;
    kinds.forEach(k => {
      sections(k, S.results[k]).forEach(sc => {
        TABLES.clear();
        const box = document.createElement('div'); box.innerHTML = rt(() => sc.html());
        $$('.tblock', box).forEach((b, i) => {
          const tb = TABLES.get(b.dataset.tb); if (!tb) return;
          const ttl = b.querySelector('.ttl').textContent.trim() || ((b.closest('[data-title]') || {}).dataset || {}).title || sc.title;
          const rows = [], last = tb.rows.length - 1;
          if (st.captions) { rows.push([{ v: t('apa_table') + ' ' + (++nt), s: { b: 1 } }]); rows.push([{ v: S.lang === 'ar' ? ttl : FMT.titleCase(ttl), s: { i: 1 } }]); }
          const hs = j => ({ b: grid || st.preset === 'modern' || !st.apa ? 1 : 0, fill: grid || !!st.headBg, bt: ruled ? (st.rules === 'booktabs' ? 2 : 1) : 0, bb: ruled ? 1 : 0, al: j ? 'center' : '' });
          rows.push(tb.head.map((h, j) => ({ v: String(h), s: hs(j) })));
          tb.rows.forEach((r, ri) => rows.push(r.map((v0, j) => {
            const v = toNum(v0), kind = tb.kinds[j], s = { bb: ri === last && ruled ? (st.rules === 'booktabs' ? 2 : 1) : grid ? 1 : 0 };
            if (typeof v === 'number' && isFinite(v) && j) s.fmt = kind === 'p' ? pfmt : (Number.isInteger(v) && !/\./.test(String(v0))) ? '' : kind === 'bounded' ? dfmt : dfmt0;
            return { v, s };
          })));
          const notes = b.querySelector('.tnotes').textContent.trim(); if (notes) rows.push([]), rows.push([{ v: notes, s: { i: 0 } }]);
          sheets.push({ name: (t(TASKS[k].title).replace(/\s*\(.*$/, '').slice(0, 12) + ' ' + sc.title).slice(0, 31 - (i ? 3 : 0)) + (i ? ' ' + (i + 1) : ''), rows, styled: true, freeze: st.captions ? 3 : 1 });
        });
      });
    });
    const u8 = window.YPIO.writeXLSX(sheets, S.lang === 'ar');
    download(slug(S.name) + '_results.xlsx', new Blob([u8], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
    renderResults();
  }

  function ccaSections(r) {
    const ft = r.fitTest, row = x => [x.index === 'srmr' ? 'SRMR' : x.index === 'dULS' ? 'd_ULS' : 'd_G', f(x.value), f(x.hi95), f(x.hi99), fp(x.p), cell(x.ok === null ? '–' : x.ok ? t('supported') : t('not_supported'), x.ok ? 'good' : 'bad')];
    const head = ['', t('value'), 'HI95', 'HI99', 'p', t('result')];
    const base = plsSections(r.base);
    return [sec('g_quality', 'cca_fit', t('cca_fit'), () => card(t('cca_fit') + ' – ' + t('saturated'), r.fitTest.saturatedPD ? table(head, ft.saturated.map(row), { title: 'cca_saturated' }) : `<p class="warn">${t('cca_not_pd')}</p>`, { note: t('cca_fit_note', { b: r.samples }), doc: 'cca' }) +
        card(t('cca_fit') + ' – ' + t('estimated'), r.fitTest.estimatedPD ? table(head, ft.estimated.map(row), { title: 'cca_estimated' }) : `<p class="warn">${t('cca_not_pd')}</p>`, { doc: 'cca' }))]
      .concat(base.filter(x => ['assess', 'outer', 'rel', 'htmt', 'fl', 'cross', 'vif'].includes(x.id)).map(x => Object.assign({}, x, { group: 'g_quality' })));
  }
  function mgcbSections(r) {
    const L = r.levels, lv = ['configural', 'metric', 'scalar'];
    const fitRow = k => [t('inv_' + k), f(L[k].chi2, 2), String(L[k].df), fp(L[k].p), f(L[k].cfi), f(L[k].tli), f(L[k].rmsea), f(L[k].srmr), f(L[k].aic, 1), f(L[k].bic, 1)];
    return [
      sec('g_quality', 'mg_inv', t('cb_invariance'), () => card(t('cb_invariance') + ' – ' + r.groups.map((g, i) => g + ' (n=' + r.ns[i] + ')').join(' / '), table(['', 'χ²', 'df', 'p', 'CFI', 'TLI', 'RMSEA', 'SRMR', 'AIC', 'BIC'], lv.map(fitRow), { title: 'cbsem_invariance_fit' }) +
        table([t('comparison'), 'Δχ²', 'Δdf', 'p', 'ΔCFI', 'ΔRMSEA', t('result')], r.invariance.map(x => { const ok = x.p >= 0.05 || (x.dcfi >= -0.01 && x.drmsea <= 0.015); return [t('inv_' + x.model) + ' vs ' + t('inv_' + x.vs), f(x.dchi, 2), String(x.ddf), fp(x.p), f(x.dcfi), f(x.drmsea), cell(ok ? t('established') : t('not_established'), ok ? 'good' : 'bad')]; }), { title: 'cbsem_invariance_tests' }), { note: t('cb_inv_note'), doc: 'cbsemmg' })),
      sec('g_final', 'mg_paths', t('cb_mga'), () => card(t('cb_mga'), table([t('relationship')].concat(r.groups.map(g => g + ' (B)')).concat(['Δχ² (1 df)', 'p']), r.pathTests.map(x => [x.path].concat(x.values.map(v => f(v))).concat([f(x.dchi, 2), cell(fp(x.p) + ' ' + stars(x.p), x.p < 0.05 ? 'good' : '', x.p)])), { title: 'cbsem_mga' }) +
        chart(C.grouped(r.pathTests.map((x, q) => ({ label: x.path, values: r.groupEstimates.map(g => g.paths[q].std) })), r.groups, { title: t('std_estimate') }), 'cbsem_mga'), { note: t('cb_mga_note'), doc: 'cbsemmg' })),
      sec('g_final', 'mg_means', t('latent_means'), () => card(t('latent_means'), table([t('segment'), t('construct'), t('estimate'), t('std_estimate')], r.latentMeans.map(x => [x.group, x.construct, f(x.mean), f(x.std)]), { title: 'cbsem_latent_means' }), { note: t('latent_means_note', { g: r.groups[0] }) })),
      sec('g_data', 'mg_load', t('outer_loadings'), () => card(t('outer_loadings') + ' (' + t('std_estimate') + ')', table([t('construct'), t('indicator')].concat(r.groups), r.groupEstimates[0].loadings.map((l, q) => [l.construct, l.indicator].concat(r.groupEstimates.map(g => f(g.loadings[q].std)))), { title: 'cbsem_mg_loadings' })))
    ];
  }
  function compareSections(r) {
    if (r.method === 'cbsem') {
      const ok = r.models.filter(m => m.fit);
      return [sec('g_final', 'cmp_cb', t('an_compare'), () => card(t('cmp_cbsem'), table([t('model'), 'χ²', 'df', 'p', 'CFI', 'TLI', 'RMSEA', 'SRMR', 'AIC', 'BIC', t('bic_weight')], ok.map(m => [m.name, f(m.fit.chi2, 2), String(m.fit.df), fp(m.fit.p), f(m.fit.cfi), f(m.fit.tli), f(m.fit.rmsea), f(m.fit.srmr), f(m.fit.aic, 1), f(m.fit.bic, 1), cell(f(m.bicWeight), m.bicWeight === Math.max(...ok.map(x => x.bicWeight)) ? 'good' : '', m.bicWeight)]), { title: 'compare_cbsem' }) +
        (r.diffs.length ? table([t('restricted'), t('less_restricted'), 'Δχ²', 'Δdf', 'p'], r.diffs.map(d => [d.restricted, d.free, f(d.dchi, 2), String(d.ddf), cell(fp(d.p), d.p < 0.05 ? 'warn' : 'good', d.p)]), { title: 'compare_chi2' }) : '') +
        (r.models.some(m => m.error) ? `<p class="warn">${r.models.filter(m => m.error).map(m => esc(m.name) + ': ' + esc(errMsg(m.error))).join('<br>')}</p>` : ''), { note: t('cmp_cb_note'), doc: 'modelselection' }))];
    }
    return [sec('g_final', 'cmp_pls', t('an_compare'), () => r.targets.map(tg => card(t('target') + ': ' + tg.construct, table([t('model'), t('predictors'), 'R²', 'AIC', 'BIC', 'HQ', t('bic_weight')], tg.rows.map(x => [x.model, String(x.k), f(x.r2), f(x.aic, 2), f(x.bic, 2), f(x.hq, 2), cell(f(x.bicWeight), x.bicWeight === Math.max(...tg.rows.map(y => y.bicWeight)) ? 'good' : '', x.bicWeight)]), { title: 'compare_' + tg.construct }), { note: t('cmp_pls_note'), doc: 'modelselection' })).join('') +
      card(t('model_fit'), table([t('model'), 'N', 'SRMR', 'GoF'], r.models.map(m => [m.name, m.error ? errMsg(m.error) : String(m.n), f(m.srmr), f(m.gof)]), { title: 'compare_fit' })))];
  }
  function errMsg(code) { const k = 'err_' + code; return t(k) !== k ? t(k) : code; }
  // flattened statistics of a result, for side-by-side comparison of two reports
  function flatten(r) {
    const o = {};
    if (r.kind === 'pls') { Object.assign(o, r.stats); o['fit|GoF'] = r.gof; }
    else if (r.kind === 'bootstrap') r.rows.forEach(x => { o[x.key] = x.original; o['p|' + x.label + ' (' + x.group + ')'] = x.p; });
    else if (r.kind === 'cbsem') { ['chi2', 'df', 'cfi', 'tli', 'rmsea', 'srmr', 'aic', 'bic'].forEach(k => { o['fit|' + k] = r.fit[k]; }); r.paths.forEach(x => { o['path|' + x.from + ' -> ' + x.to] = x.std; }); r.loadings.forEach(x => { o['loading|' + x.indicator + ' <- ' + x.construct] = x.std; }); r.r2.forEach(x => { o['r2|' + x.construct] = x.r2; }); }
    else if (r.kind === 'gsca') r.rows.forEach(x => { o[x.key] = x.original; });
    else if (r.kind === 'cca') { Object.assign(o, r.base.stats); }
    else if (r.kind === 'regression' || r.kind === 'logistic') r.terms.forEach(x => { o['coef|' + x.name] = x.b; });
    else return null;
    return o;
  }
  function cmpSections(c) {
    const A = flatten(c.a.r), B = flatten(c.b.r);
    const keys = Array.from(new Set(Object.keys(A).concat(Object.keys(B))));
    const groups = Array.from(new Set(keys.map(k => k.split('|')[0])));
    return groups.map(g => sec('g_final', 'cmp_' + g, t('bg_' + g) !== 'bg_' + g ? t('bg_' + g) : g, () => card(t('compare_reports'), table([t('parameter'), 'A', 'B', 'B − A'], keys.filter(k => k.split('|')[0] === g).map(k => { const a = A[k], b = B[k], d = isFinite(a) && isFinite(b) ? b - a : NaN; return [k.slice(g.length + 1), f(a), f(b), cell(f(d), Math.abs(d) >= 0.1 ? 'warn' : '', d)]; }), { title: 'compare_' + g }), { note: 'A = ' + esc(c.a.label) + '<br>B = ' + esc(c.b.label) })));
  }
  function openCompare() {
    const cand = S.history.filter(h => flatten(h.r));
    if (cand.length < 2) { toast(t('compare_need_two'), 'bad'); return; }
    const opt = sel => cand.map((h, i) => `<option value="${h.id}"${i === sel ? ' selected' : ''}>${esc(h.label)}</option>`).join('');
    $('#runtitle').textContent = t('compare_reports'); $('#rundesc').textContent = t('compare_reports_d');
    $('#runfields').innerHTML = `<label>A<select name="cmpA">${opt(1)}</select></label><label>B<select name="cmpB">${opt(0)}</select></label>`;
    $('#rundlg').dataset.kind = '__compare'; $('#rundlg').showModal();
  }
  // ---- datasets: write back to CSV, add columns, define groups, covariance input
  function datasetCSV(ds) { // matrix-generated data (read-only) are stored as CSV like imported data
    const c = v => { const s = String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const rows = [ds.names.map(c).join(',')];
    for (let i = 0; i < ds.n; i++) rows.push(ds.cols.map((col, j) => (isNaN(col[i]) ? '' : ds.kinds[j] === 'cat' ? c(ds.labels[j][col[i] - 1]) : c(col[i]))).join(','));
    return rows.join('\n');
  }
  // [{ name, values: array indexed by analysed case (NaN = missing), labels? }]: cases outside the filter stay missing;
  // an undoable edit of the data editor
  function addColumns(list) {
    if (!S.data) return;
    const rows = S.ds.rowIndex, n = S.data.n;
    const cols = list.map(col => {
      const v = new Float64Array(n).fill(NaN);
      for (let q = 0; q < col.values.length; q++) { const i = rows ? rows[q] : q; if (i < n) v[i] = col.values[q]; }
      return { name: col.name, values: v, labels: col.labels ? col.labels.map((l, i) => [i + 1, l]) : null };
    });
    if (DV) DV.addVariables(cols, t('add_scores')); else return;
    toast(t('columns_added', { n: list.length }), 'good');
  }
  function addScoresToData() {
    const r = S.results[S.current]; const base = r.kind === 'bootstrap' ? r.base : r.kind === 'cca' ? r.base : r;
    addColumns(base.constructs.map((nm, j) => { const v = new Float64Array(S.ds.n).fill(NaN); base.rows.forEach((row, t_) => { v[row] = base.scores[j][t_]; }); return { name: 'LV_' + nm.replace(/\s+/g, '_'), values: v }; }));
  }
  function addSegmentsToData() {
    const r = S.results[S.current], v = new Float64Array(S.ds.n).fill(NaN);
    r.membership.forEach(x => { v[x.row - 1] = x.segment; });
    addColumns([{ name: (r.kind === 'fimix' ? 'FIMIX_K' : 'POS_K') + r.K, values: v, labels: Array.from({ length: r.K }, (_, i) => t('segment') + ' ' + (i + 1)) }]);
  }
  function importCovMatrix(text, fname) {
    let parsed; try { parsed = E.parseCovMatrix(text); } catch (e) { toast(t('csv_error') + ': ' + errMsg(e.message), 'bad'); return; }
    const n = parseInt(window.prompt(t('cov_n_prompt'), '200'), 10);
    if (!(n > parsed.names.length)) { toast(t('err_cov_n'), 'bad'); return; }
    let cols; try { cols = E.dataFromCov(parsed.names, parsed.C, n, parsed.means, 1); } catch (e) { toast(errMsg(e.message), 'bad'); return; }
    const ds = { names: parsed.names, cols, kinds: parsed.names.map(() => 'num'), labels: parsed.names.map(() => null), n };
    S.fromMatrix = { n, file: fname, correlation: parsed.isCorr };
    setData(datasetCSV(ds), fname, false); toast(t('cov_loaded', { n }), 'good');
  }
  // ---- multiple models per project
  function renderModelTabs() {
    const el = $('#modeltabs'); if (!el) return;
    if (!S.models.length) S.models = [{ name: t('model') + ' 1', model: editor.model }];
    el.innerHTML = S.models.map((m, i) => `<span class="mtab${i === S.cur ? ' on' : ''}"><button data-mtab="${i}" title="${esc(t('rename_hint'))}">${esc(modelLabel(m.name))}</button>${S.models.length > 1 ? `<button class="x" data-mdel="${i}" title="${esc(t('close_model'))}" aria-label="${esc(t('close_model'))}">×</button>` : ''}</span>`).join('') + `<button class="mini" data-act="mnew" title="${esc(t('new_model'))}">＋ ${t('new_model')}</button>`;
  }
  function useModel(i) {
    syncModel(); S.cur = i; editor.history = []; editor.setModel(S.models[i].model); editor._fitted = false;
    renderModelTabs(); renderProps(); renderIndicators(); requestAnimationFrame(() => editor.fit());
    if (['pls', 'plsc', 'bootstrap', 'cbsem'].includes(S.current) && S.results[S.current]) applyOverlay(S.current);
    autosave();
  }

  function regSections(r) {
    return [sec('g_final', 'reg', t('an_regression'), () => card(r.y + ' ~ ' + r.terms.slice(1).map(x => x.name).join(' + '),
      `<p class="meta">N = ${r.n} · R² = ${f(r.r2)} · ${t('r2adj')} = ${f(r.r2adj)} · <i>F</i>(${r.df1}, ${r.df2}) = ${f(r.F, 2)} · <i>p</i> ${pEq(r.pF)}</p>` +
      table([t('term'), 'B', 'β', 'SE', 't', 'p', 'VIF'].concat(r.bootSamples ? ['Boot SE', 'Boot p', '2.5%', '97.5%'] : []), r.terms.map(x => [x.name, f(x.b), f(x.beta), f(x.se), f(x.t), cell(fp(x.p) + ' ' + stars(x.p), x.p < 0.05 ? 'good' : '', x.p), f(x.vif)].concat(r.bootSamples ? [f(x.bootSE), pcell(x.bootP), f(x.lo), f(x.hi)] : [])), { title: 'regression' }) +
      (r.bootSamples ? `<p class="meta">${t('reg_boot_note', { b: r.bootSamples, lo: f(r.r2Lo), hi: f(r.r2Hi) })}</p>` : '') +
      chart(C.scatter(r.residuals.map(p => ({ x: p[0], y: p[1] })), { title: t('residual_plot'), xLabel: t('fitted'), yLabel: t('residual') }), 'residuals'), { doc: 'regression' }))];
  }

  // ------------------------------------------------------------- report
  function exportReport() {
    const r = S.results[S.current]; if (!r) return;
    const rank = { g_final: 0, g_quality: 1, g_data: 2 }; // stable sort so each group heading appears once
    const secs = sections(S.current, r).map((x, i) => [x, i]).sort((a, b) => ((rank[a[0].group] ?? 3) - (rank[b[0].group] ?? 3)) || a[1] - b[1]).map(x => x[0]);
    const css = Array.from(document.styleSheets).map(ss => { try { return Array.from(ss.cssRules).map(x => x.cssText).join('\n'); } catch (e) { return ''; } }).join('\n');
    TABLES.clear();
    const box = document.createElement('div'); box.className = 'rt';
    box.innerHTML = rt(() => secs.map(s => `<h2 class="rep">${esc(s.title)}</h2>` + s.html()).join(''));
    numberOutput(box); // tables and figures are numbered through the whole report
    const html = `<!doctype html><html lang="${S.lang}" dir="${S.lang === 'ar' ? 'rtl' : 'ltr'}"${S.theme !== 'auto' ? ` data-theme="${S.theme}"` : ''}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>BabPls – ${esc(S.name)}</title><style>${css}\nbody{padding:24px;max-width:1100px;margin:auto;overflow:auto;height:auto}.ttools,.cardtools,figcaption{display:none}.tablewrap{max-height:none}</style></head><body><h1>BabPls · ${esc(S.name)}</h1>${metaLine(r)}<div class="rt">${box.innerHTML}</div><p class="note">${t('generated_by')}</p></body></html>`;
    download(slug(S.name) + '_' + S.current + '.html', html, 'text/html;charset=utf-8');
    renderResults();
  }
  // figures are exported with the figure style baked in (fonts, gridlines, palette, background)
  function figBox(fig) { return fig.querySelector('.fbody') || fig; }
  function svgOf(fig) {
    const svg = fig.querySelector('svg').cloneNode(true), box = figBox(fig);
    const cs = getComputedStyle(box), st = S.ts;
    const vars = ['--ink', '--line', '--grid', '--c1', '--c2', '--c3', '--c4', '--c5', '--c6', '--neg', '--warn', '--muted', '--bg2', '--good-bg', '--bad-bg', '--edge', '--accent', '--hm-pos', '--hm-neg'];
    const bg = figBg(box);
    svg.setAttribute('style', vars.map(v => `${v}:${cs.getPropertyValue(v)}`).join(';') + (bg ? ';background:' + bg : ''));
    if (fig.closest('.rt')) {
      const el = document.createElementNS('http://www.w3.org/2000/svg', 'style');
      el.textContent = `.chart text{font-family:${TFONTS[st.figFont] || 'sans-serif'} !important;font-size:${st.figSize}px !important}.chart .tt{font-size:${st.figSize + 2}px !important}${st.figGrid ? '' : '.chart .gd{display:none}'}`;
      svg.appendChild(el);
    }
    return new XMLSerializer().serializeToString(svg);
  }
  function figBg(box) {
    if (box.closest && box.closest('.rt')) { if (S.ts.figBg === 'transparent') return ''; if (S.ts.figBg === 'white') return '#ffffff'; }
    return getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#ffffff';
  }
  function chartPNG(fig, scale) {
    return new Promise((ok, bad) => {
      const src = svgOf(fig), svg = fig.querySelector('svg'), w = +svg.getAttribute('width'), h = +svg.getAttribute('height'), k = scale || 2, img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas'); c.width = w * k; c.height = h * k;
        const g = c.getContext('2d'), bg = figBg(figBox(fig)); if (bg) { g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); } g.scale(k, k); g.drawImage(img, 0, 0);
        c.toBlob(b => (b ? ok(b) : bad(new Error('png'))), 'image/png');
      };
      img.onerror = bad;
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(src);
    });
  }
  function exportChart(fig, kind) {
    const name = slug(fig.dataset.title);
    if (kind === 'svg') { download(name + '.svg', svgOf(fig), 'image/svg+xml'); return; }
    if (kind === 'copyfig') { copyFigure(fig); return; }
    if (kind === 'png') chartPNG(fig).then(b => download(name + '.png', b));
  }

  // ---------------------------------------------------------- copy to the clipboard
  // Tables go as rich HTML (formatting survives a paste into Word / Google Docs; Excel reads the x:num values) plus a
  // tab-separated plain-text version of the raw values; figures go as PNG images.
  function clipWrite(items, text) {
    const nav = navigator.clipboard;
    if (nav && nav.write && window.ClipboardItem) return nav.write([new ClipboardItem(items)]);
    if (nav && text !== undefined) return Promise.resolve(text).then(x => nav.writeText(x));
    return Promise.reject(new Error('clipboard'));
  }
  const blobOf = (x, type) => Promise.resolve(x).then(v => (v instanceof Blob ? v : new Blob([v], { type })));
  const tsvOf = tb => [tb.head].concat(tb.rows).map(r => r.map(v => String(v === null || v === undefined ? '' : v).replace(/[\t\n]/g, ' ')).join('\t')).join('\n');
  function copyHTMLDoc(inner) { return `<html><head><meta charset="utf-8"></head><body>${inner}</body></html>`; }
  // a table block as self-contained HTML with inline APA (or chosen) formatting on white paper
  function tableCopyHTML(block) {
    const st = S.ts, tb = TABLES.get(block.dataset.tb) || { rows: [], kinds: [] }, rtl = S.lang === 'ar', dir = rtl ? 'rtl' : 'ltr';
    const ff = (TFONTS[st.font] || 'Arial,sans-serif').replace(/"/g, "'"), fs = st.size + 'pt', ink = st.ink && !/^#f/i.test(st.ink) ? st.ink : '#000000';
    const rc = st.accent || ink, R = RULES[st.rules] || RULES.apa, w = x => x ? `${x}pt solid ${rc}` : '';
    const pad = st.pad === 'compact' ? '1pt 5pt' : '2pt 7pt', start = rtl ? 'right' : 'left';
    const base = `font-family:${ff};font-size:${fs};color:${ink};`;
    const cap = st.captions ? `<p style="margin:0;${base}"><b>${esc(block.querySelector('.tnum').textContent)}</b></p><p style="margin:0 0 6pt;${base}"><i>${esc(block.querySelector('.ttl').textContent)}</i></p>` : '';
    const tbl = block.querySelector('table'), hrows = Array.from(tbl.tHead.rows), brows = Array.from(tbl.tBodies[0].rows);
    const clean = el => el.innerHTML.replace(/<span class="sig">(.*?)<\/span>/g, '$1').replace(/<button[^>]*>.*?<\/button>/g, '');
    const css = o => Object.entries(o).filter(([, v]) => v !== '' && v !== undefined).map(([k, v]) => `${k}:${v}`).join(';');
    let h = `<table dir="${dir}" style="border-collapse:collapse;${base}border-spacing:0">`;
    hrows.forEach((tr, ri) => {
      h += '<tr>' + Array.from(tr.cells).map(c => {
        const span = c.classList.contains('span'), lastRow = ri === hrows.length - 1 || +c.rowSpan > 1;
        const o = { padding: pad, 'text-align': c.cellIndex === 0 && ri === 0 ? start : 'center', 'vertical-align': 'bottom', 'font-weight': st.apa && !st.headBg ? 'normal' : 'bold',
          'border-top': ri === 0 ? w(R.top) : '', 'border-bottom': span ? w(R.span || R.head) : lastRow ? w(R.head) : '', border: R.cell ? `${R.cell}pt solid ${rc}` : '',
          background: st.headBg || '', color: st.headBg ? (st.headInk || '#ffffff') : '' };
        return `<th${c.colSpan > 1 ? ` colspan="${c.colSpan}"` : ''}${c.rowSpan > 1 ? ` rowspan="${c.rowSpan}"` : ''} style="${css(o)}">${clean(c)}</th>`;
      }).join('') + '</tr>';
    });
    brows.forEach((tr, ri) => {
      const last = ri === brows.length - 1, zebra = st.zebra && ri % 2 === 1 ? '#f2f2f2' : '';
      h += '<tr>' + Array.from(tr.cells).map((c, j) => {
        const raw = (tb.rows[ri] || [])[j], num = c.classList.contains('num');
        const flag = st.flags === 'shade' ? ['good', 'bad', 'warn'].find(k => c.classList.contains(k)) : '';
        const o = { padding: pad, 'text-align': num ? 'right' : start, 'white-space': 'nowrap', 'border-bottom': last ? w(R.bottom) : R.row ? `${R.row}pt solid #bfbfbf` : '', border: R.cell ? `${R.cell}pt solid ${rc}` : '',
          background: flag ? { good: '#d1fae5', bad: '#fee2e2', warn: '#fef3c7' }[flag] : zebra, 'font-weight': c.classList.contains('diag') ? 'bold' : '' };
        const xn = num && typeof raw === 'number' && isFinite(raw) ? ` x:num="${raw}"` : '';
        return `<${c.tagName.toLowerCase()}${xn}${num ? ' dir="ltr"' : ''} style="${css(o)}">${clean(c)}</${c.tagName.toLowerCase()}>`;
      }).join('') + '</tr>';
    });
    h += '</table>';
    const notes = Array.from(block.querySelectorAll('.tnote')).map(n => `<p style="margin:4pt 0 0;${base}">${n.innerHTML}</p>`).join('');
    return `<div dir="${dir}" style="${base}">${cap}${h}${notes}</div>`;
  }
  function blockText(block) {
    const tb = TABLES.get(block.dataset.tb); if (!tb) return '';
    const cap = S.ts.captions ? block.querySelector('.tnum').textContent + '\n' + block.querySelector('.ttl').textContent + '\n' : '';
    return cap + tsvOf(tb);
  }
  function copyTable(id) {
    const block = document.querySelector(`.tblock[data-tb="${id}"]`), tb = TABLES.get(id); if (!tb) return;
    const html = block ? tableCopyHTML(block) : '';
    clipWrite({ 'text/html': blobOf(copyHTMLDoc(html), 'text/html'), 'text/plain': blobOf(tsvOf(tb), 'text/plain') }, tsvOf(tb))
      .then(() => toast(t('copied_table'), 'good'), () => toast(t('copy_failed'), 'bad'));
  }
  function copyFigure(fig) {
    clipWrite({ 'image/png': chartPNG(fig) }).then(() => toast(t('copied_figure'), 'good'), () => toast(t('copy_failed'), 'bad'));
  }
  // every table and figure of the shown section, in order (figures as embedded PNG images)
  function copyAll(root) {
    const parts = $$('.tblock, figure.chartbox', root || $('#secout')); if (!parts.length) return;
    const nT = parts.filter(p => p.classList.contains('tblock')).length;
    const rd = b => new Promise(ok => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.readAsDataURL(b); });
    const built = Promise.all(parts.map(p => {
      if (p.classList.contains('tblock')) return Promise.resolve({ html: tableCopyHTML(p), text: blockText(p) });
      const svg = p.querySelector('svg'), st = S.ts, ff = (TFONTS[st.font] || 'Arial').replace(/"/g, "'"), base = `font-family:${ff};font-size:${st.size}pt;color:#000;margin:0`;
      const cap = st.captions ? `<p style="${base}"><b>${esc(p.querySelector('.fnum').textContent)}</b></p><p style="${base};margin-bottom:6pt"><i>${esc(p.querySelector('.ftl').textContent)}</i></p>` : '';
      return chartPNG(p).then(rd).then(u => ({ html: `<div>${cap}<p style="margin:0"><img src="${u}" width="${svg.getAttribute('width')}" height="${svg.getAttribute('height')}" alt="${esc(p.querySelector('.ftl').textContent)}"></p></div>`, text: st.captions ? p.querySelector('.fnum').textContent + '\n' + p.querySelector('.ftl').textContent : '' }));
    }));
    const sep = '<p style="margin:0">&nbsp;</p>';
    clipWrite({ 'text/html': built.then(a => new Blob([copyHTMLDoc(a.map(x => x.html).join(sep))], { type: 'text/html' })), 'text/plain': built.then(a => new Blob([a.map(x => x.text).filter(Boolean).join('\n\n')], { type: 'text/plain' })) }, built.then(a => a.map(x => x.text).join('\n\n')))
      .then(() => toast(t('copied_all', { t: nT, f: parts.length - nT }), 'good'), () => toast(t('copy_failed'), 'bad'));
  }
  function exportModelImage(kind) {
    const svg = $('#canvas'), g = svg.querySelector('g');
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    Array.from(g.children).forEach(ch => { if (ch.classList.contains('bgcatch')) return; const b = ch.getBBox(); x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.width); y1 = Math.max(y1, b.y + b.height); });
    if (!isFinite(x0)) return;
    const pad = 20, w = Math.ceil(x1 - x0 + 2 * pad), h = Math.ceil(y1 - y0 + 2 * pad);
    const clone = svg.cloneNode(true), cg = clone.querySelector('g');
    cg.removeAttribute('transform'); cg.querySelector('.bgcatch').remove();
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); clone.setAttribute('width', w); clone.setAttribute('height', h); clone.setAttribute('viewBox', `${x0 - pad} ${y0 - pad} ${w} ${h}`);
    clone.querySelectorAll('.sel, .pend').forEach(n => n.classList.remove('sel', 'pend'));
    const css = Array.from(document.styleSheets).map(ss => { try { return Array.from(ss.cssRules).map(x => x.cssText).filter(x => /#canvas/.test(x)).join('\n'); } catch (e) { return ''; } }).join('\n');
    const style = document.createElementNS('http://www.w3.org/2000/svg', 'style'); style.textContent = css; clone.insertBefore(style, clone.firstChild);
    const cs = getComputedStyle(document.documentElement);
    clone.setAttribute('style', ['--ink', '--line', '--edge', '--accent', '--c1', '--c2', '--c3', '--c4', '--c5', '--c6', '--lv', '--lv-ink', '--ind', '--bg', '--panel', '--muted', '--sel', '--good-bg', '--grid'].map(v => `${v}:${cs.getPropertyValue(v)}`).join(';') + `;background:${cs.getPropertyValue('--bg')};font-family:${svg.style.fontFamily}`);
    clone.removeAttribute('data-tool'); clone.removeAttribute('id'); clone.setAttribute('id', 'canvas');
    const src = new XMLSerializer().serializeToString(clone), name = slug(S.name) + '_model';
    if (kind === 'svg') { download(name + '.svg', src, 'image/svg+xml'); return; }
    const img = new Image();
    img.onload = () => { const c = document.createElement('canvas'), k = 3; c.width = w * k; c.height = h * k; const x = c.getContext('2d'); x.fillStyle = cs.getPropertyValue('--bg'); x.fillRect(0, 0, c.width, c.height); x.scale(k, k); x.drawImage(img, 0, 0); c.toBlob(bl => download(name + '.png', bl)); };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(src);
  }

  // ------------------------------------------------------------ appearance
  const PALETTES = {
    theme: null,
    okabe: ['#0072B2', '#D55E00', '#009E73', '#E69F00', '#CC79A7', '#56B4E9'],
    vivid: ['#e11d48', '#2563eb', '#16a34a', '#f59e0b', '#9333ea', '#0891b2'],
    ocean: ['#0c4a6e', '#0284c7', '#0f766e', '#38bdf8', '#14b8a6', '#6366f1'],
    earth: ['#8c510a', '#01665e', '#bf812d', '#35978f', '#543005', '#80cdc1'],
    gray: ['#262626', '#737373', '#a3a3a3', '#404040', '#8a8a8a', '#c4c4c4']
  };
  const FONTS = window.YPEditor.FONTS;
  // fonts for tables and figures: Calibri 11 / Arial 11 / Times New Roman 12 are the APA 7 suggestions
  const TFONTS = Object.assign({ calibri: 'Calibri,Carlito,"Segoe UI",Arial,"Noto Sans Arabic",sans-serif' }, FONTS);
  // rule weights in points: top of the header, below the header, below a spanner, bottom of the table, between rows, every cell
  const RULES = { apa: { top: 0.75, head: 0.75, span: 0.75, bottom: 0.75 }, booktabs: { top: 1.5, head: 0.75, span: 0.5, bottom: 1.5 }, rows: { top: 0.75, head: 1.5, bottom: 0.75, row: 0.5 }, grid: { cell: 0.75 }, none: {} };
  const FIGPAL = { apa: ['#4a4a4a', '#9a9a9a', '#cccccc', '#1a1a1a', '#737373', '#b3b3b3'], apaDark: ['#cfcfcf', '#8f8f8f', '#5e5e5e', '#f0f0f0', '#adadad', '#737373'] };
  // the generated stylesheet of result tables and figures (scope .rt: the results view and exported reports)
  function tsCSS(st) {
    const F = TFONTS[st.font] || 'inherit', ink = st.ink || 'var(--ink)', rc = st.accent || ink, R = RULES[st.rules] || RULES.apa;
    const px = v => (v * 4 / 3).toFixed(2) + 'px', b = v => v ? `${px(v)} solid ${rc}` : '0', pad = st.pad === 'compact' ? '2px 8px' : '5px 12px';
    let c = `.rt .tcap,.rt .tnotes,.rt .fcap{font-family:${F};font-size:${st.size}pt}
.rt .tablewrap{border:0;border-radius:0}
.rt table.grid{font-family:${F};font-size:${st.size}pt;color:${ink};border-collapse:${R.cell ? 'collapse' : 'separate'};border-spacing:0;width:max-content;min-width:${st.rules === 'grid' ? '100%' : '0'}}
.rt .grid th,.rt .grid td{border:0;padding:${pad};background:var(--panel);color:${ink}}
.rt .grid thead th{background:${st.headBg || 'var(--panel)'};color:${st.headBg ? st.headInk || '#fff' : st.headInk || ink};font-weight:${st.apa && !st.headBg ? 'normal' : '600'};text-align:center;vertical-align:bottom}
.rt .grid thead tr:first-child th:first-child{text-align:start}
.rt .grid tbody th{font-weight:normal}
.rt .grid thead tr:first-child th{border-top:${b(R.top)}}
.rt .grid thead tr:last-child th,.rt .grid thead th[rowspan]{border-bottom:${b(R.head)}}
.rt .grid thead th.span{border-bottom:${b(R.span || R.head)}}
.rt .grid tbody tr:last-child>*{border-bottom:${b(R.bottom)}}
.rt .grid td.num{text-align:right;direction:ltr}
.rt .grid td.txt{text-align:start}
`;
    if (R.row) c += `.rt .grid tbody tr:not(:last-child)>*{border-bottom:${px(R.row)} solid color-mix(in srgb,${rc} 30%,transparent)}\n`;
    if (R.cell) c += `.rt .grid th,.rt .grid td{border:${px(R.cell)} solid color-mix(in srgb,${rc} 45%,transparent)}\n`;
    if (st.zebra) c += `.rt .grid tbody tr:nth-child(even)>*{background:color-mix(in srgb,${st.accent || 'var(--ink)'} 7%,var(--panel))}\n`;
    if (st.flags === 'shade') c += `.rt .grid td.good{background:var(--good-bg)}.rt .grid td.bad{background:var(--bad-bg)}.rt .grid td.warn{background:var(--warn-bg)}\n`;
    else if (st.flags === 'text') c += `.rt .grid td.good{color:var(--good)}.rt .grid td.bad{color:var(--bad)}.rt .grid td.warn{color:var(--warn)}\n`;
    if (!st.captions) c += `.rt .tnum,.rt .ttl,.rt .fnum,.rt .ftl{display:none}\n`;
    if (!st.notesBelow) c += `.rt .tnote.prob{color:var(--muted)}\n`;
    // figures
    const pal = st.figPal === 'apa' ? FIGPAL.apa : PALETTES[st.figPal], dark = st.figPal === 'apa' ? FIGPAL.apaDark : null;
    const vars = p => p ? p.map((x, i) => `--c${i + 1}:${x}`).join(';') + (st.figPal === 'apa' || st.figPal === 'gray' ? `;--neg:${p[2]};--warn:${p[3]};--hm-pos:${p[0]};--hm-neg:${p[1]}` : '') : '';
    if (st.figBg === 'white') c += `.rt .chartbox .fbody{background:#fff;color:#1c1c1c;--ink:#1c1c1c;--line:#8c8c8c;--grid:#e6e6e6;--muted:#6b6b6b;--bg2:#f2f2f2;--good-bg:#dcefe4;--bad-bg:#f7dfdf;--warn:#b45309;--neg:#c0392b;--panel:#fff;${vars(pal)}}\n`;
    else {
      if (pal) c += `.rt .chartbox .fbody{${vars(pal)}}\n`;
      if (dark) c += `@media (prefers-color-scheme: dark){:root:not([data-theme="light"]) .rt .chartbox .fbody{${vars(dark)}}}\n:root[data-theme="dark"] .rt .chartbox .fbody{${vars(dark)}}\n`;
      if (st.figBg === 'transparent') c += `.rt .chartbox .fbody{background:transparent}\n`;
    }
    c += `.rt .chartbox .chart text{font-family:${TFONTS[st.figFont] || 'inherit'};font-size:${st.figSize}px}.rt .chartbox .chart .tt{font-size:${st.figSize + 2}px}\n`;
    if (!st.figGrid) c += `.rt .chartbox .chart .gd{display:none}\n`;
    return c;
  }
  function applyTS() {
    let el = document.getElementById('tscss');
    if (!el) { el = document.createElement('style'); el.id = 'tscss'; document.head.appendChild(el); }
    el.textContent = tsCSS(S.ts); S.ap.decimals = S.ts.dec;
  }
  // theme colour that an "auto" colour field currently shows
  const AUTO = { lvFill: '--lv', lvStroke: '--accent', lvText: '--lv-ink', indFill: '--ind', indStroke: '--edge', indText: '--ink', pathColor: '--edge', outerColor: '--edge', interFill: '--good-bg', interStroke: '--c3', color: '--edge' };
  function applyAppearance() {
    const root = document.documentElement, pal = PALETTES[S.ap.palette];
    ['--c1', '--c2', '--c3', '--c4', '--c5', '--c6'].forEach((v, i) => { if (pal) root.style.setProperty(v, pal[i]); else root.style.removeProperty(v); });
    document.body.style.fontFamily = S.ap.uiFont !== 'system' ? FONTS[S.ap.uiFont] : '';
    root.style.fontSize = ''; document.body.style.fontSize = S.ap.uiScale !== 100 ? (14 * S.ap.uiScale / 100) + 'px' : '';
  }
  function hex(v) { v = (v || '').trim(); if (/^#[0-9a-f]{6}$/i.test(v)) return v; if (/^#[0-9a-f]{3}$/i.test(v)) return '#' + v.slice(1).split('').map(c => c + c).join(''); const m = v.match(/\d+/g); return m && m.length >= 3 ? '#' + m.slice(0, 3).map(x => (+x).toString(16).padStart(2, '0')).join('') : '#000000'; }
  function colorField(scope, key, val, label) {
    const shown = val || hex(getComputedStyle(document.documentElement).getPropertyValue(AUTO[key] || '--ink'));
    return `<label class="cf">${esc(label)}<span><input type="color" data-${scope}="${key}" value="${shown}"><button type="button" class="mini${val ? '' : ' on'}" data-auto-${scope}="${key}">${t('auto_color')}</button></span></label>`;
  }
  const numField = (scope, key, val, label, min, max, step) => `<label>${esc(label)} <output>${val}</output><input type="range" data-${scope}="${key}" min="${min}" max="${max}" step="${step || 1}" value="${val}"></label>`;
  const selField = (scope, key, val, label, opts) => `<label>${esc(label)}<select data-${scope}="${key}">${opts.map(o => `<option value="${o}"${String(val) === String(o) ? ' selected' : ''}>${esc(t('st_' + o))}</option>`).join('')}</select></label>`;
  const chkField = (scope, key, val, label) => `<label class="check"><input type="checkbox" data-${scope}="${key}"${val ? ' checked' : ''}> ${esc(label)}</label>`;

  function presetPreview(p) {
    const D = window.YPEditor.STYLE_DEFAULTS, st = Object.assign({}, D, p), v = k => st[k] || `var(${AUTO[k]})`;
    const lv = st.lvShape === 'circle' ? `<circle cx="46" cy="22" r="15" style="fill:${v('lvFill')};stroke:${v('lvStroke')}"/>` : st.lvShape === 'ellipse' ? `<ellipse cx="46" cy="22" rx="24" ry="14" style="fill:${v('lvFill')};stroke:${v('lvStroke')}"/>` : `<rect x="22" y="9" width="48" height="26" rx="${st.lvShape === 'rounded' ? 8 : 2}" style="fill:${v('lvFill')};stroke:${v('lvStroke')}"/>`;
    return `<svg viewBox="0 0 120 44" width="120" height="44">${lv}<rect x="86" y="14" width="28" height="16" rx="${st.indShape === 'rounded' ? 5 : 1}" style="fill:${v('indFill')};stroke:${v('indStroke')}"/><line x1="70" y1="22" x2="85" y2="22" style="stroke:${v('pathColor')};stroke-width:1.5"/><rect x="2" y="14" width="10" height="16" style="fill:${v('indFill')};stroke:${v('indStroke')}"/><line x1="12" y1="22" x2="22" y2="22" style="stroke:${v('pathColor')};stroke-width:1.5"/><text x="46" y="25" text-anchor="middle" style="font-size:9px;fill:${v('lvText')};font-family:${FONTS[st.font]}">Aa</text></svg>`;
  }
  function styleBody() {
    const g = editor.style(), P = window.YPEditor.PRESETS;
    return `<div class="presets">${Object.keys(P).map(k => `<button type="button" class="preset" data-preset="${k}">${presetPreview(P[k])}<span>${esc(t('preset_' + k))}</span></button>`).join('')}</div>
      <div class="stgrid">
      <fieldset><legend>${t('st_diagram')}</legend>
        ${selField('g', 'font', g.font, t('st_font'), Object.keys(FONTS))}
        ${numField('g', 'labelFont', g.labelFont, t('st_label_size'), 8, 18, 0.5)}
        ${chkField('g', 'showOuter', g.showOuter, t('st_show_outer'))}${chkField('g', 'showR2', g.showR2, t('st_show_r2'))}
        <label>${t('st_decimals')}<select data-ts="dec">${[0, 1, 2, 3, 4].map(d => `<option value="${d}"${S.ts.dec === d ? ' selected' : ''}>${d}</option>`).join('')}</select></label>
      </fieldset>
      <fieldset><legend>${t('st_constructs')}</legend>
        ${selField('g', 'lvShape', g.lvShape, t('st_shape'), ['circle', 'ellipse', 'rect', 'rounded'])}
        ${numField('g', 'lvW', g.lvW, t('st_width'), 60, 220, 2)}${numField('g', 'lvH', g.lvH, t('st_height'), 30, 120, 2)}
        ${colorField('g', 'lvFill', g.lvFill, t('st_fill'))}${colorField('g', 'lvStroke', g.lvStroke, t('st_border'))}${colorField('g', 'lvText', g.lvText, t('st_text'))}
        ${numField('g', 'lvFont', g.lvFont, t('st_font_size'), 8, 24, 0.5)}${numField('g', 'lvStrokeW', g.lvStrokeW, t('st_border_w'), 0, 5, 0.2)}
        ${chkField('g', 'lvBold', g.lvBold, t('st_bold'))}
      </fieldset>
      <fieldset><legend>${t('st_indicators')}</legend>
        ${selField('g', 'indShape', g.indShape, t('st_shape'), ['rect', 'rounded'])}
        ${numField('g', 'indW', g.indW, t('st_width'), 40, 160, 2)}${numField('g', 'indH', g.indH, t('st_height'), 16, 44, 1)}
        ${colorField('g', 'indFill', g.indFill, t('st_fill'))}${colorField('g', 'indStroke', g.indStroke, t('st_border'))}${colorField('g', 'indText', g.indText, t('st_text'))}
        ${numField('g', 'indFont', g.indFont, t('st_font_size'), 7, 20, 0.5)}
      </fieldset>
      <fieldset><legend>${t('st_arrows')}</legend>
        ${colorField('g', 'pathColor', g.pathColor, t('st_path_color'))}${numField('g', 'pathW', g.pathW, t('st_path_w'), 0.5, 6, 0.1)}
        ${selField('g', 'pathStyle', g.pathStyle, t('st_line_style'), ['solid', 'dashed', 'dotted'])}
        ${colorField('g', 'outerColor', g.outerColor, t('st_outer_color'))}${numField('g', 'outerW', g.outerW, t('st_outer_w'), 0.5, 4, 0.1)}
        ${selField('g', 'modStyle', g.modStyle, t('st_mod_style'), ['line', 'node'])}
        ${colorField('g', 'interFill', g.interFill, t('st_inter_fill'))}${colorField('g', 'interStroke', g.interStroke, t('st_inter_stroke'))}
      </fieldset>
      <fieldset><legend>${t('st_app')}</legend>
        <label>${t('st_palette')}<select data-ap="palette">${Object.keys(PALETTES).map(k => `<option value="${k}"${S.ap.palette === k ? ' selected' : ''}>${esc(t('pal_' + k))}</option>`).join('')}</select></label>
        <div class="swatches">${(PALETTES[S.ap.palette] || ['--c1', '--c2', '--c3', '--c4', '--c5', '--c6'].map(v => `var(${v})`)).map(c => `<i style="background:${c}"></i>`).join('')}</div>
        <label>${t('st_ui_font')}<select data-ap="uiFont">${Object.keys(FONTS).map(k => `<option value="${k}"${S.ap.uiFont === k ? ' selected' : ''}>${esc(t('st_' + k))}</option>`).join('')}</select></label>
        <label>${t('st_ui_scale')} <output>${S.ap.uiScale}%</output><input type="range" data-ap="uiScale" min="85" max="130" step="5" value="${S.ap.uiScale}"></label>
      </fieldset>
      <fieldset><legend>${t('ts_title')}</legend><p class="note">${t('ts_link_note')}</p><button type="button" data-act="tstyle">🎨 ${t('ts_open')}</button></fieldset></div>`;
  }
  function openStyle() {
    editor.snapshot(); $('#stylebody').innerHTML = styleBody(); $('#styledlg').showModal();
  }
  function resetStyle() {
    editor.snapshot(); editor.model.style = { global: {}, el: {} };
    S.ap.palette = 'theme'; applyAppearance(); afterStyle(true);
  }
  function afterStyle(redraw) {
    if (S.results && S.current && ['pls', 'plsc', 'bootstrap', 'cbsem'].includes(S.current)) applyOverlay(S.current); else editor.render();
    if (redraw && $('#styledlg').open) $('#stylebody').innerHTML = styleBody();
    autosave();
  }
  function setStyle(scope, key, value) {
    const st = editor.model.style;
    if (scope === 'g') { if (value === '' || value === null) delete st.global[key]; else st.global[key] = value; }
    else if (scope === 'el') {
      const id = editor.sel && (editor.sel.id); if (!id) return;
      const e = st.el[id] = st.el[id] || {};
      if (value === '' || value === null) delete e[key]; else e[key] = value;
      if (!Object.keys(e).length) delete st.el[id];
    } else if (scope === 'ap') {
      S.ap[key] = ['decimals', 'uiScale'].includes(key) ? +value : value; applyAppearance();
      if (key === 'uiFont' || key === 'uiScale') prefs(true);
      if (key === 'decimals' && S.view === 'results') renderResults();
    }
  }
  function inputValue(el) { return el.type === 'checkbox' ? el.checked : (el.type === 'range' || el.type === 'number') ? +el.value : el.value; }
  function bindStyle() {
    const handle = (ev, commit) => {
      const el = ev.target; const scope = ['g', 'el', 'ap'].find(s => el.dataset && el.dataset[s] !== undefined); if (!scope) return;
      if (scope === 'el' && !editor._elSnap) { editor.snapshot(); editor._elSnap = true; }
      setStyle(scope, el.dataset[scope], inputValue(el));
      const out = el.parentElement.querySelector('output'); if (out) out.textContent = el.value + (el.dataset.ap === 'uiScale' ? '%' : '');
      const auto = el.closest('.cf'); if (auto) auto.querySelector('button').classList.remove('on');
      afterStyle(false);
      if (commit && scope === 'ap' && el.dataset.ap === 'palette' && $('#styledlg').open) $('#stylebody').innerHTML = styleBody();
    };
    document.addEventListener('input', e => handle(e, false));
    document.addEventListener('change', e => handle(e, true));
    document.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.preset) { editor.model.style.global = JSON.parse(JSON.stringify(window.YPEditor.PRESETS[b.dataset.preset])); afterStyle(true); }
      if (b.dataset.autoG) { setStyle('g', b.dataset.autoG, ''); afterStyle(true); }
      if (b.dataset.autoEl) { setStyle('el', b.dataset.autoEl, ''); afterStyle(false); renderProps(); }
      if (b.dataset.elact === 'reset' && editor.sel) { editor.snapshot(); delete editor.model.style.el[editor.sel.id]; afterStyle(false); renderProps(); }
      if (b.dataset.elact === 'all' && editor.sel) {
        editor.snapshot(); const st = editor.model.style, e = st.el[editor.sel.id] || {};
        const isPath = editor.sel.type === 'path';
        Object.entries(e).forEach(([k, v]) => { st.global[isPath ? { color: 'pathColor', width: 'pathW', style: 'pathStyle' }[k] : k] = v; });
        const ids = isPath ? editor.model.paths.map(p => p.id) : editor.model.constructs.map(c => c.id);
        ids.forEach(id => { delete st.el[id]; });
        afterStyle(false); renderProps(); toast(t('applied_all'), 'good');
      }
    });
  }
  // ---- table & figure style dialog (results toolbar, section header and the Appearance dialog open it)
  function tsBody() {
    const st = S.ts, o = (k, v, lab) => `<option value="${v}"${String(st[k]) === String(v) ? ' selected' : ''}>${esc(lab)}</option>`;
    const sel = (k, label, opts, lab) => `<label>${esc(label)}<select data-ts="${k}">${opts.map(v => o(k, v, lab(v))).join('')}</select></label>`;
    const rng = (k, label, min, max, step, unit) => `<label>${esc(label)} <output>${st[k]}${unit || ''}</output><input type="range" data-ts="${k}" min="${min}" max="${max}" step="${step}" value="${st[k]}"></label>`;
    const chk = (k, label) => `<label class="check"><input type="checkbox" data-ts="${k}"${st[k] ? ' checked' : ''}> ${esc(label)}</label>`;
    const col = (k, label, auto) => `<label class="cf">${esc(label)}<span><input type="color" data-ts="${k}" value="${st[k] || hex(getComputedStyle(document.documentElement).getPropertyValue(auto))}"><button type="button" class="mini${st[k] ? '' : ' on'}" data-tsauto="${k}">${t('auto_color')}</button></span></label>`;
    const fonts = Object.keys(TFONTS), pals = ['apa'].concat(Object.keys(PALETTES));
    return `<div class="presets" role="group" aria-label="${esc(t('ts_presets'))}">${Object.keys(TS_PRESETS).map(k => `<button type="button" class="preset tsp${st.preset === k ? ' on' : ''}" data-tspreset="${k}" aria-pressed="${st.preset === k}">${esc(t('tsp_' + k))}</button>`).join('')}</div>
      <div class="tslayout"><div class="stgrid">
      <fieldset><legend>${t('ts_tables')}</legend>
        ${sel('font', t('st_font'), fonts, k => t('st_' + k))}${rng('size', t('ts_size'), 7, 14, 0.5, ' pt')}
        ${sel('rules', t('ts_rules'), Object.keys(RULES), k => t('tsr_' + k))}${sel('pad', t('ts_pad'), ['normal', 'compact'], k => t('tspad_' + k))}
        ${chk('zebra', t('ts_zebra'))}${sel('flags', t('ts_flags'), ['text', 'shade', 'none'], k => t('tsf_' + k))}
        ${col('ink', t('ts_ink'), '--ink')}${col('headBg', t('ts_head_bg'), '--panel')}${col('headInk', t('ts_head_ink'), '--ink')}${col('accent', t('ts_accent'), '--ink')}
      </fieldset>
      <fieldset><legend>${t('ts_numbers')}</legend>
        ${sel('dec', t('st_decimals'), [0, 1, 2, 3, 4], String)}${sel('pDec', t('ts_pdec'), [2, 3, 4], String)}
        ${chk('apa', t('ts_lz'))}${chk('minus', t('ts_minus'))}${chk('ital', t('ts_ital'))}
        ${chk('captions', t('ts_captions'))}${chk('notesBelow', t('ts_notes_below'))}${chk('spanners', t('ts_spanners'))}
      </fieldset>
      <fieldset><legend>${t('ts_figures')}</legend>
        ${sel('figPal', t('st_palette'), pals, k => t('pal_' + k))}
        <div class="swatches">${(st.figPal === 'apa' ? FIGPAL.apa : PALETTES[st.figPal] || ['--c1', '--c2', '--c3', '--c4', '--c5', '--c6'].map(v => `var(${v})`)).map(c => `<i style="background:${c}"></i>`).join('')}</div>
        ${sel('figFont', t('st_font'), fonts, k => t('st_' + k))}${rng('figSize', t('ts_fig_size'), 8, 16, 0.5, ' px')}
        ${chk('figGrid', t('ts_fig_grid'))}${sel('figBg', t('ts_fig_bg'), ['white', 'theme', 'transparent'], k => t('tsb_' + k))}
      </fieldset></div>
      <div><h4>${t('ts_preview')}</h4><div id="tsprev" class="tsprev rt"></div></div></div>`;
  }
  function tsPreview() {
    const el = $('#tsprev'); if (!el || !$('#tsdlg').open) return;
    const rows = [['Image → Satisfaction', 0.4123, 0.0512, 8.05, 0.00002, 0.312, 0.509], ['Value → Satisfaction', 0.1789, 0.0688, 2.6, 0.0093, 0.044, 0.311], ['Image → Loyalty', -0.0871, 0.0601, -1.449, 0.1474, -0.205, 0.031], ['Satisfaction → Loyalty', 0.5234, 0.0577, 9.07, 0.0000001, 0.409, 0.633]];
    el.innerHTML = rt(() => card(t('ts_sample'), table([t('relationship'), 'β', 'SE', 't', 'p', '2.5%', '97.5%'], rows.map(r => [r[0], f(r[1]), f(r[2]), f(r[3], 2), pcell(r[4]), f(r[5]), f(r[6])]), { title: 'sample', bounded: [1, 2, 5, 6] }) +
      chart(C.bars(rows.map(r => ({ label: r[0], value: r[1] })), { title: t('path_coefs'), width: 460, thresholds: [{ value: 0.2, label: '0.20' }] }), 'sample'), { note: t('ts_sample_note') }));
    numberOutput(el);
  }
  function openTS() {
    if ($('#styledlg').open) $('#styledlg').close();
    $('#tsbody').innerHTML = tsBody(); $('#tsdlg').showModal(); tsPreview();
  }
  // live: the stylesheet is regenerated and the visible output rebuilt; the style is saved in the project and as the
  // browser's default for new projects
  function tsChanged(redrawForm) {
    applyTS(); prefs(true); autosave();
    if (S.view === 'results' && $('#resultsview') && !$('#resultsview').hidden) { const sc = $('#secout') ? $('#secout').scrollTop : 0; renderResults(); if ($('#secout')) $('#secout').scrollTop = sc; }
    if (redrawForm && $('#tsdlg').open) $('#tsbody').innerHTML = tsBody();
    tsPreview();
  }
  function bindTS() {
    const num = ['size', 'figSize', 'dec', 'pDec'];
    const on = (e, commit) => {
      const el = e.target, k = el.dataset && el.dataset.ts; if (k === undefined || !(k in TS_BASE)) return;
      let v = inputValue(el); if (num.includes(k)) v = +v;
      if (S.ts[k] === v && !commit) return;
      S.ts[k] = v; S.ts.preset = 'custom';
      const out = el.parentElement.querySelector('output'); if (out) out.textContent = el.value + (k === 'size' ? ' pt' : k === 'figSize' ? ' px' : '');
      const auto = el.closest('.cf'); if (auto) auto.querySelector('button').classList.remove('on');
      $$('#tsbody [data-tspreset]').forEach(b => { b.classList.remove('on'); b.setAttribute('aria-pressed', 'false'); });
      tsChanged(commit && k === 'figPal');
    };
    document.addEventListener('input', e => on(e, false));
    document.addEventListener('change', e => on(e, true));
    document.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.tspreset) { S.ts = tsPreset(b.dataset.tspreset); tsChanged(true); }
      if (b.dataset.tsauto) { S.ts[b.dataset.tsauto] = ''; S.ts.preset = 'custom'; tsChanged(true); }
      if (b.dataset.act === 'ts-reset') { S.ts = tsPreset('apa'); tsChanged(true); toast(t('ts_reset_done'), 'good'); }
      if (b.dataset.act === 'tstyle') openTS();
    });
  }
  function elStyleHTML(sel) {
    const e = editor.model.style.el[sel.id] || {}, g = editor.style();
    if (sel.type === 'construct') return `<details class="elstyle"><summary>🎨 ${t('appearance')}</summary>
      ${colorField('el', 'lvFill', e.lvFill || '', t('st_fill'))}${colorField('el', 'lvStroke', e.lvStroke || '', t('st_border'))}${colorField('el', 'lvText', e.lvText || '', t('st_text'))}
      ${selField('el', 'lvShape', e.lvShape || g.lvShape, t('st_shape'), ['circle', 'ellipse', 'rect', 'rounded'])}
      ${numField('el', 'lvW', e.lvW || g.lvW, t('st_width'), 60, 220, 2)}${numField('el', 'lvFont', e.lvFont || g.lvFont, t('st_font_size'), 8, 24, 0.5)}
      ${colorField('el', 'indFill', e.indFill || '', t('st_ind_fill'))}${colorField('el', 'indStroke', e.indStroke || '', t('st_ind_border'))}${colorField('el', 'indText', e.indText || '', t('st_ind_text'))}
      ${colorField('el', 'outerColor', e.outerColor || '', t('st_outer_color'))}
      <div><button data-elact="all">${t('apply_all')}</button><button data-elact="reset">${t('reset')}</button></div></details>`;
    if (sel.type === 'path') return `<details class="elstyle"><summary>🎨 ${t('appearance')}</summary>
      ${colorField('el', 'color', e.color || '', t('st_path_color'))}${numField('el', 'width', e.width || g.pathW, t('st_path_w'), 0.5, 6, 0.1)}
      ${selField('el', 'style', e.style || g.pathStyle, t('st_line_style'), ['solid', 'dashed', 'dotted'])}
      <div><button data-elact="all">${t('apply_all')}</button><button data-elact="reset">${t('reset')}</button></div></details>`;
    return '';
  }

  // ------------------------------------------------------------ help & references
  function renderHelp() {
    const D = window.YPDocs, L = S.lang, el = $('#helpview');
    const nav = `<nav class="secnav"><h4>${t('user_guide')}</h4>${D.guide.map(g => `<button data-help="${g.id}" class="${S.help === g.id ? 'on' : ''}">${esc(g[L].title)}</button>`).join('')}
      <h4>${t('examples')}</h4><button data-help="examples" class="${S.help === 'examples' ? 'on' : ''}">${t('examples_all')}</button>${(window.YP_EXAMPLES || []).map(ex => `<button data-help="ex:${ex.id}" class="${S.help === 'ex:' + ex.id ? 'on' : ''}">${esc(ex.title[L])}</button>`).join('')}
      <h4>${t('methods_refs')}</h4><button data-help="methods" class="${S.help === 'methods' ? 'on' : ''}">${t('methods')}</button><button data-help="biblio" class="${S.help === 'biblio' ? 'on' : ''}">${t('bibliography')}</button>
      <h4>BabPls</h4><button data-help="about" class="${S.help === 'about' ? 'on' : ''}">${t('about')}</button></nav>`;
    // short author-year label from an APA entry: "Hair et al., 2022"
    const cite = k => {
      const r = allRefs()[k].replace(/<[^>]+>/g, ''), yr = (r.match(/\((\d{4}[a-z]?)\)/) || [])[1] || '';
      const names = r.split(/\(\d{4}[a-z]?\)/)[0].split(/,\s*/).map(x => x.replace(/^&\s*/, '').trim()).filter(x => x && !/^([A-Z]\.\s?-?)+|\(Eds?\.\)/.test(x));
      const who = names.length > 2 ? names[0] + ' et al.' : names.join(' & ');
      return `<a href="#ref-${k}" data-ref="${k}">${esc(who + ', ' + yr)}</a>`;
    };
    let body;
    if (S.help === 'methods') body = `<h2>${t('methods')}</h2><p class="note">${t('methods_note')}</p>` + allMethods().map(m => { const x = m[L] || m.en; return `<section class="card method" id="m-${m.id}"><header><h3>${esc(x.title)}</h3><button class="infobtn" data-info="${m.id}" title="${esc(t('info_origin'))}" aria-label="${esc(t('info_origin'))}">!</button></header>${x.origin ? `<p class="origin"><b>${t('info_origin')}:</b> ${esc(x.origin)}</p>` : ''}<p>${esc(x.text)}</p>${m.formula ? `<div class="formula">${m.formula}</div>` : ''}<p class="refs">${t('sources')}: ${(m.refs || []).filter(k => allRefs()[k]).map(cite).join(L === 'ar' ? '؛ ' : '; ')}</p></section>`; }).join('');
    else if (S.help === 'biblio') { const R = allRefs(); body = `<h2>${t('bibliography')}</h2><ol class="biblio">${Object.keys(R).sort().map(k => `<li id="ref-${k}" dir="ltr">${R[k]}</li>`).join('')}</ol>`; }
    else if (S.help === 'examples') body = examplesIndex();
    else if (S.help.startsWith('ex:') && (window.YP_EXAMPLES || []).some(x => 'ex:' + x.id === S.help)) body = exampleHTML(window.YP_EXAMPLES.find(x => 'ex:' + x.id === S.help));
    else if (S.help === 'about') body = `<div class="about"><img src="assets/logo.svg" alt="" width="64" height="64"><h2>BabPls ${D.version}</h2>${D.about[L].split('{v}').join(D.version)}</div>`;
    else { const g = D.guide.find(x => x.id === S.help) || D.guide[0]; body = `<h2>${esc(g[L].title)}</h2><div class="guide">${g[L].html}</div>`; }
    el.innerHTML = `<div class="resbody">${nav}<div class="secout helpout" id="helpout">${body}</div></div>`;
  }
  function allMethods() { const D = window.YPDocs; return D.methods.concat(...PLUGINS.map(p => p.methods || [])); }
  function methodById(id) { return allMethods().find(m => m.id === id); }
  function allRefs() { return Object.assign({}, window.YPDocs.refs, ...PLUGINS.map(p => p.refs || {})); }
  // "!" popover: where a test comes from (origin), what it does, its formula and sources
  function openInfo(id, anchor) {
    const m = methodById(id); if (!m) return;
    const L = S.lang, R = allRefs(), x = m[L] || m.en;
    let pop = $('#infopop'); if (!pop) { pop = document.createElement('div'); pop.id = 'infopop'; pop.className = 'infopop'; pop.setAttribute('role', 'dialog'); document.body.appendChild(pop); }
    pop.innerHTML = `<header><b>${esc(x.title)}</b><button class="x" data-act="infoclose" aria-label="${esc(t('close'))}">×</button></header>
      ${x.origin ? `<p class="origin"><b>${t('info_origin')}:</b> ${esc(x.origin)}</p>` : ''}<p>${esc(x.text)}</p>
      ${m.formula ? `<div class="formula">${m.formula}</div>` : ''}
      <p class="refs">${(m.refs || []).filter(k => R[k]).map(k => `<span dir="ltr">${R[k]}</span>`).join('<br>')}</p>
      <button class="mini" data-doc="${id}">📖 ${t('methods')}</button>`;
    pop.hidden = false;
    const dlg = anchor && anchor.closest('dialog'); (dlg || document.body).appendChild(pop);
    const r = anchor ? anchor.getBoundingClientRect() : { left: 40, bottom: 80 }, w = Math.min(520, window.innerWidth - 24);
    pop.style.width = w + 'px'; pop.style.left = Math.max(12, Math.min(window.innerWidth - w - 12, r.left - 20)) + 'px'; pop.style.top = (r.bottom + 8) + 'px';
    requestAnimationFrame(() => { const b = pop.getBoundingClientRect(); if (b.bottom > window.innerHeight - 8) pop.style.top = Math.max(8, window.innerHeight - b.height - 8) + 'px'; });
  }
  function closeInfo() { const p = $('#infopop'); if (p) p.hidden = true; }
  function openDoc(id) {
    S.help = 'methods'; setView('help');
    requestAnimationFrame(() => { const m = document.getElementById('m-' + id); if (m) { m.scrollIntoView({ block: 'start' }); m.classList.add('flash'); setTimeout(() => m.classList.remove('flash'), 1600); } });
  }

  // ------------------------------------------------------------ views
  // plugin analyses join the Calculate menu under their own headings
  const RECENT = 'babpls.recent';
  function pushRecent(kind) { try { const a = JSON.parse(localStorage.getItem(RECENT) || '[]').filter(k => k !== kind); a.unshift(kind); localStorage.setItem(RECENT, JSON.stringify(a.slice(0, 5))); } catch (e) { /* no storage */ } }
  function openCalc() {
    const m = $('#calcmenu'), q = $('#calcq'); let rec = [];
    try { rec = JSON.parse(localStorage.getItem(RECENT) || '[]').filter(k => TASKS[k]); } catch (e) { /* no storage */ }
    $('#calcrecent').innerHTML = rec.length ? `<h5>${t('recent')}</h5>` + rec.map(k => `<button data-run="${k}">${esc(t(TASKS[k].title))}</button>`).join('') : '';
    m.style.top = Math.round($('#calcbtn').getBoundingClientRect().bottom + 6) + 'px';
    q.value = ''; filterCalc(); m.hidden = false; q.focus();
  }
  // extra search words (Arabic and English) for analyses whose titles do not contain the everyday term
  const CALC_KW = {
    pls: 'sem معادلات هيكلية نموذج مسار path model', plsc: 'consistent متسقة', bootstrap: 'دلالة احصائية significance p value t قيمة فرضيات hypotheses',
    blindfolding: 'q2 predictive relevance تنبؤ', predict: 'تنبؤ prediction', cvpat: 'تنبؤ prediction', ipma: 'اهمية اداء importance performance',
    mga: 'مجموعات groups مقارنة multigroup', cbsem: 'cfa تحليل عاملي توكيدي confirmatory factor amos', cbsemmg: 'ثبات القياس invariance مجموعات',
    regression: 'انحدار regression ols', logistic: 'انحدار لوجستي', samplesize: 'حجم العينة sample size power قوة',
    hayes: 'وساطة وسيط معدل تعديل تفاعل اثر غير مباشر mediation mediator moderation moderator interaction indirect conditional process hayes',
    amos_sem: 'cfa تحليل عاملي توكيدي confirmatory factor sem', amos_mg: 'ثبات القياس invariance مجموعات', amos_lgm: 'نمو growth طولي longitudinal',
    st_desc: 'وصفي متوسط انحراف معياري mean sd descriptive', st_normality: 'طبيعية normality shapiro توزيع',
    st_ttest_one: 't test اختبار ت', st_ttest_ind: 't test اختبار ت مستقلتين independent', st_ttest_paired: 't test اختبار ت مترابطتين paired',
    st_anova: 'anova تحليل التباين', st_ancova: 'ancova مصاحب covariate', st_rmanova: 'قياسات متكررة repeated', st_manova: 'manova متعدد',
    st2_corr: 'ارتباط بيرسون سبيرمان correlation pearson spearman', st2_linreg: 'انحدار regression هرمي', st2_crosstab: 'كاي chi square جداول توافق contingency',
    st2_rel: 'ثبات الفا كرونباخ reliability cronbach alpha omega', st2_efa: 'عاملي استكشافي efa factor', st2_pca: 'مكونات رئيسة pca', st2_meta: 'تحليل بعدي meta analysis'
  };
  function filterCalc() {
    const norm = x => String(x).toLowerCase().replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
    const words = norm($('#calcq').value.trim()).split(/\s+/).filter(Boolean);
    $('#calcrecent').hidden = words.length > 0;
    let any = false, head = null, headHas = false;
    $$('#calclist > *').forEach(el => {
      if (el.tagName === 'H5') { if (head) head.hidden = !headHas; head = el; headHas = false; return; }
      const k = el.dataset.i, hay = norm([el.textContent, I18N.en[k], I18N.ar[k], el.dataset.run, CALC_KW[el.dataset.run] || ''].join(' '));
      el.hidden = !words.every(w => hay.includes(w)); if (!el.hidden) { any = true; headHas = true; }
    });
    if (head) head.hidden = !headHas;
    // the first group has no heading: hide nothing there
    $('#calcnone').hidden = any;
  }
  function buildPluginMenu() {
    const m = $('#calclist'); if (!m || m.dataset.plugins) return; m.dataset.plugins = '1';
    PLUGINS.forEach(p => (p.menu || []).forEach(g => {
      const h = document.createElement('h5'); h.dataset.i = g.group; m.appendChild(h);
      g.items.forEach(k => { const b = document.createElement('button'); b.dataset.run = k; b.dataset.i = TASKS[k].title; m.appendChild(b); });
    }));
  }
  function setView(v) {
    S.view = v;
    $$('.tabs [data-view]').forEach(b => b.classList.toggle('on', b.dataset.view === v));
    $$('main > .view').forEach(el => { el.hidden = el.id !== v + 'view' && !(v === 'model' && el.id === 'modelview'); });
    if (v === 'data') renderData();
    if (v === 'model') { renderModelTabs(); renderIndicators(); renderProps(); requestAnimationFrame(() => { if (!editor._fitted && editor.model.constructs.length) { editor.fit(); editor._fitted = true; } }); }
    if (v === 'results') renderResults();
    if (v === 'help') renderHelp();
    updUndo();
  }
  function refreshAll() { applyLang(); setView(S.view); }

  // ------------------------------------------------------------ editor
  const editor = new window.YPEditor($('#canvas'), {
    // re-apply results to the diagram if the structure still matches them (e.g. after undoing a colour change)
    change: () => { renderProps(); renderIndicators(); autosave(); updUndo(); if (['pls', 'plsc', 'bootstrap', 'cbsem'].includes(S.current) && S.results[S.current]) applyOverlay(S.current); },
    select: () => renderProps(),
    render: () => { },
    tool: tl => $$('[data-tool]').forEach(b => b.classList.toggle('on', b.dataset.tool === tl)),
    warn: k => toast(t(k), 'bad'),
    moderated: () => toast(t('mod_added'), 'good'),
    editNote: id => { editor.select({ type: 'note', id }); focusNote(); },
    context: (s, x, y, pt) => openCtx(s, x, y, pt),
    rename: id => { const c = editor.byId(id); setTimeout(() => { const i = $('#p_name'); if (i) { i.focus(); i.select(); } }, 30); return c; },
    created: () => setTimeout(() => { const i = $('#p_name'); if (i) { i.focus(); i.select(); } }, 30)
  });

  function autoPrefix() {
    if (!S.ds) return;
    const own = owners(), groups = {};
    S.ds.names.forEach((n, j) => {
      if (S.ds.kinds[j] !== 'num' || own[n]) return;
      const m = n.match(/^(.*?)[\s_\-.]*\d+$/); if (!m || !m[1]) return;
      (groups[m[1]] = groups[m[1]] || []).push(n);
    });
    const keys = Object.keys(groups).filter(k => groups[k].length >= 2);
    if (!keys.length) { toast(t('no_prefix'), 'bad'); return; }
    editor.snapshot();
    keys.forEach((k, i) => {
      const nm = k.charAt(0).toUpperCase() + k.slice(1);
      editor.model.constructs.push({ id: window.YPEditor.newId('c'), name: nm, mode: 'A', indicators: groups[k], x: 200 + (i % 3) * 300, y: 150 + Math.floor(i / 3) * 230, side: 'left' });
    });
    editor.changed(); editor.fit(); toast(t('prefix_done', { n: keys.length }), 'good');
  }

  function loadExample() {
    if (window.YP_EXDATA && window.YP_EXAMPLES) { loadExampleSet('customer'); return; }
    const ex = window.YP_EXAMPLE;
    if (!ex) { toast(t('example_failed'), 'bad'); return; }
    S.name = t('example_name'); $('#pname').value = S.name; S.results = {};
    setData(ex.csv, 'customer_satisfaction.csv', true);
    S.fromMatrix = null; S.history = []; S.models = [{ name: t('model') + ' 1', model: JSON.parse(JSON.stringify(ex.model)) }]; S.cur = 0;
    editor.history = []; editor.setModel(S.models[0].model); editor._fitted = false;
    setView('model'); toast(t('example_loaded'), 'good'); autosave();
  }

  // Example gallery (js/examples.js + js/example-data.js): load a dataset with its models, or load it and open an
  // analysis with the settings the guide describes.
  function loadExampleSet(id, quiet) {
    const ex = (window.YP_EXAMPLES || []).find(x => x.id === id), d = window.YP_EXDATA && window.YP_EXDATA[id];
    if (!ex || !d) { toast(t('example_failed'), 'bad'); return false; }
    S.name = ex.title[S.lang] || ex.title.en; $('#pname').value = S.name; S.results = {}; S.history = []; S.current = null; S.cmp = null;
    if (d.matrix) {
      const p = E.parseCovMatrix(d.matrix), cols = E.dataFromCov(p.names, p.C, d.n, p.means, 1);
      S.fromMatrix = { n: d.n, file: d.file, correlation: p.isCorr };
      setData(datasetCSV({ names: p.names, cols, kinds: p.names.map(() => 'num'), labels: p.names.map(() => null), n: d.n }), d.file, true);
    } else { S.fromMatrix = null; setData(d.csv, d.file, true); }
    S.models = d.models.map(m => ({ name: m.name, model: JSON.parse(JSON.stringify(m.model)) })); S.cur = 0;
    editor.history = []; editor.setModel(S.models[0].model); editor._fitted = false; renderModelTabs();
    S.example = id; autosave();
    if (!quiet) { setView(S.models[0].model.constructs.length ? 'model' : 'data'); toast(t('example_loaded'), 'good'); }
    return true;
  }
  function runExample(id, q) {
    const ex = (window.YP_EXAMPLES || []).find(x => x.id === id), a = ex && ex.analyses[q]; if (!a) return;
    if (S.example !== id || !S.ds || S.dataName !== ex.file) { if (!loadExampleSet(id, true)) return; }
    if (a.model !== S.cur && S.models[a.model]) useModel(a.model);
    S['last_' + a.kind] = Object.assign({}, a.preset);
    setView(S.models[S.cur].model.constructs.length ? 'model' : 'data');
    openRun(a.kind);
  }
  function exampleHTML(ex) {
    const L = S.lang, d = (window.YP_EXDATA || {})[ex.id] || {};
    const step = a => `<ol>${a.how[L].map(x => `<li>${esc(x)}</li>`).join('')}</ol>`;
    return `<h2>${esc(ex.title[L])}</h2><p>${esc(ex.story[L])}</p>
      <p class="actions"><button class="primary" data-exload="${ex.id}">${t('ex_load')}</button> <a class="btn" href="examples/${esc(ex.file)}" download>⬇ ${esc(ex.file)}</a></p>
      <h3>${t('ex_vars')}</h3>${table([t('variable'), t('description')], ex.vars.map(v => [v[0], L === 'ar' ? v[1] : v[2]]), { title: 'variables_' + ex.id })}
      ${d.models && d.models.some(m => m.model.constructs.length) ? `<p class="note">${t('ex_models', { m: d.models.map(m => '«' + esc(m.name) + '»').join(L === 'ar' ? '، ' : ', ') })}</p>` : `<p class="note">${t('ex_nomodel')}</p>`}
      <h3>${t('ex_analyses')}</h3>` + ex.analyses.map((a, q) => `<section class="card exan"><header><h3>${esc(t(TASKS[a.kind].title))}${d.models && d.models.length > 1 ? ' · ' + esc(d.models[a.model].name) : ''}</h3><button class="primary" data-exrun="${ex.id}|${q}">▶ ${t('ex_run')}</button></header>
        <h4>${t('ex_how')}</h4>${step(a)}<h4>${t('ex_read')}</h4><p>${esc(a.read[L])}</p><h4>${t('ex_expect')}</h4><p class="expect">${esc(a.expect[L])}</p></section>`).join('');
  }
  function examplesIndex() {
    const L = S.lang;
    return `<h2>${t('examples')}</h2><p class="note">${t('examples_note')}</p><div class="exgrid">` + (window.YP_EXAMPLES || []).map(ex => `<section class="card"><header><h3>${esc(ex.title[L])}</h3></header><p>${esc(ex.story[L])}</p>
      <p class="note">${ex.analyses.map(a => esc(t(TASKS[a.kind].title))).filter((v, i, arr) => arr.indexOf(v) === i).join(' · ')}</p>
      <p class="actions"><button data-help="ex:${ex.id}">${t('ex_guide')}</button> <button class="primary" data-exload="${ex.id}">${t('ex_load')}</button></p></section>`).join('') + '</div>';
  }

  // ------------------------------------------------------------ wiring
  function readFile(file, cb) { const fr = new FileReader(); fr.onload = () => cb(String(fr.result)); fr.readAsText(file); }
  function bind() {
    $('#ctxmenu').addEventListener('click', e => { const b = e.target.closest('[data-ctx]'); if (b) ctxAction(b.dataset.ctx); });
    document.addEventListener('pointerdown', e => { if (!e.target.closest('#ctxmenu')) closeCtx(); }, true);
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closeCtx(); });
    window.addEventListener('blur', closeCtx);
    $('#mdcancel').addEventListener('click', () => $('#moddlg').close());
    $('#hoccancel').addEventListener('click', () => $('#hocdlg').close());
    $('#hocdlg').addEventListener('submit', e => { e.preventDefault(); if (createHOC()) $('#hocdlg').close(); });
    $('#moddlg').addEventListener('submit', e => {
      e.preventDefault();
      const err = editor.addModeration($('#md_y').value, $('#md_x').value, $('#md_w').value);
      if (err) { toast(t(err), 'bad'); return; }
      $('#moddlg').close(); toast(t('mod_added'), 'good');
    });
    [['#ov_lv', 'lv'], ['#ov_inner', 'inner'], ['#ov_outer', 'outer'], ['#ov_err', 'err'], ['#ov_corr', 'corr'], ['#ov_est', 'est']].forEach(([q, k]) => $(q).addEventListener('change', e => { S.ov[k] = e.target.value; prefs(true); if (OVK.includes(S.current)) applyOverlay(S.current); }));
    $('#ov_hl').addEventListener('change', e => { S.ov.hl = e.target.checked; prefs(true); if (OVK.includes(S.current)) applyOverlay(S.current); });
    $('#csvfile').addEventListener('change', e => {
      const fl = e.target.files[0]; if (!fl) return; e.target.value = '';
      const ext = fl.name.split('.').pop().toLowerCase(), done = ok => { if (ok && !editor.model.constructs.length) setView('model'); }, after = txt => done(setData(txt, fl.name));
      S.fromMatrix = null;
      if (ext === 'xlsx' || ext === 'sav') {
        const fr = new FileReader();
        // .sav keeps its dictionary: variable and value labels, missing values, measurement levels, formats
        fr.onload = async () => { try { if (ext === 'sav') { const r = window.YPIO.readSAV(fr.result); done(useData(DATA.fromVars(r.vars, r.n), fl.name)); } else after(await window.YPIO.xlsxToCSV(fr.result)); } catch (err) { const k = 'err_' + err.message; toast(t('csv_error') + ': ' + (t(k) !== k ? t(k) : err.message), 'bad'); } };
        fr.readAsArrayBuffer(fl);
      } else readFile(fl, after);
    });
    $('#projfile').addEventListener('change', e => { const fl = e.target.files[0]; if (!fl) return; readFile(fl, txt => { try { loadProject(JSON.parse(txt)); toast(t('project_loaded'), 'good'); autosave(); } catch (err) { toast(t('bad_project'), 'bad'); } }); e.target.value = ''; });
    $('#pname').addEventListener('change', e => { S.name = e.target.value.trim() || 'Untitled'; autosave(); });
    $('#lang').addEventListener('click', () => { S.lang = S.lang === 'ar' ? 'en' : 'ar'; prefs(true); refreshAll(); renderResBar(); });
    $('#theme').addEventListener('click', () => { S.theme = { auto: 'dark', dark: 'light', light: 'auto' }[S.theme]; applyTheme(); prefs(true); toast(t('theme_' + S.theme)); });
    $('#indsearch').addEventListener('input', renderIndicators);
    $('#cancelrun').addEventListener('click', cancelRun);
    $('#rundlg').addEventListener('submit', e => {
      e.preventDefault(); const kind = $('#rundlg').dataset.kind;
      if (kind === '__compare') {
        const fd = {}; $$('input,select', $('#runfields')).forEach(el => { fd[el.name] = el.value; }); $('#rundlg').close();
        { const a = S.history.find(h => String(h.id) === fd.cmpA), b = S.history.find(h => String(h.id) === fd.cmpB); S.cmp = { kind: 'cmp', a, b, meta: { kind: 'cmp', model: editor.model, time: new Date().toISOString(), ms: 0 } }; S.section = null; setView('results'); }
        return;
      }
      run(kind);
    });
    $('#covfile').addEventListener('change', e => { const fl = e.target.files[0]; if (!fl) return; e.target.value = ''; readFile(fl, txt => importCovMatrix(txt, fl.name)); });
    $('#runcancel').addEventListener('click', () => $('#rundlg').close());
    const menu = $('#calcmenu');
    $('#calcbtn').addEventListener('click', e => { e.stopPropagation(); if (menu.hidden) openCalc(); else menu.hidden = true; });
    document.addEventListener('click', e => { if (!e.target.closest('#calcmenu')) menu.hidden = true; });
    $('#calcq').addEventListener('input', filterCalc);
    $('#calcq').addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); const b = $$('#calclist button[data-run]').find(x => !x.hidden); if (b) b.click(); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); const b = $$('#calcmenu button[data-run]').find(x => !x.hidden && x.offsetParent); if (b) b.focus(); }
      else if (e.key === 'Escape') menu.hidden = true;
    });
    menu.addEventListener('keydown', e => {
      if (!['ArrowDown', 'ArrowUp'].includes(e.key) || !e.target.matches('button[data-run]')) return;
      e.preventDefault(); const bs = $$('#calcmenu button[data-run]').filter(x => !x.hidden && x.offsetParent), i = bs.indexOf(e.target);
      const nx = bs[i + (e.key === 'ArrowDown' ? 1 : -1)]; if (nx) nx.focus(); else if (e.key === 'ArrowUp') $('#calcq').focus();
    });
    // drop-down menus (File, image export): one open at a time, closed by an outside click, Escape or choosing an item
    const closeDD = () => $$('[data-dd]').forEach(b => { const m = $('#' + b.dataset.dd); if (m) m.hidden = true; b.setAttribute('aria-expanded', 'false'); });
    $$('[data-dd]').forEach(b => b.addEventListener('click', e => {
      e.stopPropagation(); const m = $('#' + b.dataset.dd), open = m.hidden; closeDD(); m.hidden = !open; b.setAttribute('aria-expanded', String(open));
      if (open) { const f = m.querySelector('button'); if (f) f.focus(); }
    }));
    document.addEventListener('click', e => { if (!e.target.closest('.ddmenu') || e.target.closest('.ddmenu button')) closeDD(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closeDD(); });

    // indicator list: selection + drag
    const list = $('#indlist'); let anchor = null;
    list.addEventListener('click', e => {
      const li = e.target.closest('li[data-col]'); if (!li) return;
      const n = li.dataset.col, all = $$('li[data-col]', list).map(x => x.dataset.col);
      if (e.shiftKey && anchor) { const a = all.indexOf(anchor), b = all.indexOf(n); S.selCols = all.slice(Math.min(a, b), Math.max(a, b) + 1); }
      else if (e.ctrlKey || e.metaKey) S.selCols = S.selCols.includes(n) ? S.selCols.filter(x => x !== n) : S.selCols.concat([n]);
      else S.selCols = S.selCols.length === 1 && S.selCols[0] === n ? [] : [n];
      anchor = n; renderIndicators(); renderProps();
    });
    list.addEventListener('dragstart', e => {
      const li = e.target.closest('li[data-col]'); if (!li) return;
      const names = S.selCols.includes(li.dataset.col) ? S.selCols : [li.dataset.col];
      e.dataTransfer.setData('text/plain', JSON.stringify(names)); e.dataTransfer.effectAllowed = 'copy';
    });

    document.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.view) setView(b.dataset.view);
      if (b.dataset.tool) editor.setTool(b.dataset.tool);
      if (b.dataset.run) { $('#calcmenu').hidden = true; openRun(b.dataset.run); }
      if (b.dataset.kind) { S.cmp = null; S.current = b.dataset.kind; S.section = null; renderResults(); if (['pls', 'plsc', 'bootstrap', 'cbsem'].includes(S.current)) applyOverlay(S.current); }
      if (b.dataset.mtab !== undefined) { const i = +b.dataset.mtab; if (i === S.cur && e.detail === 2) { const nm = window.prompt(t('rename_model'), S.models[i].name); if (nm && nm.trim()) { S.models[i].name = nm.trim(); renderModelTabs(); autosave(); } } else if (i !== S.cur) useModel(i); }
      if (b.dataset.mdel !== undefined) { const i = +b.dataset.mdel; if (S.models.length > 1 && confirm(t('confirm_delete_model', { m: modelLabel(S.models[i].name) }))) { syncModel(); S.models.splice(i, 1); S.cur = Math.max(0, Math.min(S.cur - (i < S.cur ? 1 : 0), S.models.length - 1)); editor.setModel(S.models[S.cur].model); renderModelTabs(); autosave(); } }
      if (b.dataset.help) { S.help = b.dataset.help; renderHelp(); $('#helpout').scrollTop = 0; }
      if (b.dataset.info) { e.preventDefault(); openInfo(b.dataset.info, b); return; }
      if (b.dataset.doc) { closeInfo(); openDoc(b.dataset.doc); }
      if (b.dataset.act === 'infoclose') { closeInfo(); return; }
      if (b.dataset.exload) loadExampleSet(b.dataset.exload);
      if (b.dataset.exrun) { const [id, q] = b.dataset.exrun.split('|'); runExample(id, +q); }
      if (b.dataset.sec) { S.section = b.dataset.sec; renderResults(); $('#secout').scrollTop = 0; }
      if (b.dataset.csv) { const tb = TABLES.get(b.dataset.csv); if (tb) download(slug(S.name) + '_' + slug(tb.title) + '.csv', tb.csv, 'text/csv;charset=utf-8'); }
      if (b.dataset.copy) copyTable(b.dataset.copy);
      if (b.dataset.rmind) { const c = editor.byId(editor.sel.id); editor.snapshot(); c.indicators = c.indicators.filter(n => n !== b.dataset.rmind); editor.changed(); }
      const fig = b.closest('figure.chartbox'); if (fig && b.dataset.act) { exportChart(fig, b.dataset.act); return; }
      switch (b.dataset.act) {
        case 'example': loadExample(); break;
        case 'examples': S.help = 'examples'; setView('help'); break;
        case 'import': $('#csvfile').click(); break;
        case 'open': $('#projfile').click(); break;
        case 'save': download(slug(S.name) + '.babpls.json', JSON.stringify(projectJSON(true)), 'application/json'); break;
        case 'new': if (confirm(t('confirm_new'))) { S.name = 'Untitled'; $('#pname').value = S.name; S.data = null; S.ds = null; S.dataVer++; if (DV) DV.reset(); S.results = {}; S.history = []; S.fromMatrix = null; editor.history = []; editor.setModel(null); S.models = [{ name: t('model') + ' 1', model: editor.model }]; S.cur = 0; renderModelTabs(); try { localStorage.removeItem(STORE); } catch (e) { } setView('data'); } break;
        case 'undo': editor.undo(); updUndo(); break;
        case 'redo': editor.redo(); updUndo(); break;
        case 'gundo': doUndo(false); break;
        case 'gredo': doUndo(true); break;
        case 'keys': openKeys(); break;
        case 'wfreport': { const k = ['bootstrap', 'pls', 'plsc'].find(x => freshFor(S.results[x])); if (k) { S.current = k; S.cmp = null; exportReport(); } break; }
        case 'delete': editor.removeSelected(); break;
        case 'layout': editor.autoLayout(); break;
        case 'zin': editor.zoom(1.2); break;
        case 'zout': editor.zoom(1 / 1.2); break;
        case 'fit': editor.fit(); break;
        case 'prefix': autoPrefix(); break;
        case 'assign': if (editor.sel && editor.sel.type === 'construct') { editor.assign(editor.sel.id, S.selCols); S.selCols = []; renderIndicators(); renderProps(); } break;
        case 'addmod': editor.addModerator(editor.sel.id, $('#p_mod').value); break;
        case 'overlay': S.showResults = !S.showResults; b.classList.toggle('on', S.showResults); editor.overlay = S.showResults ? editor._lastOverlay || null : null; editor.render(); renderResBar(); break;
        case 'modelimg': exportModelImage('svg'); break;
        case 'modelpng': exportModelImage('png'); break;
        case 'style': openStyle(); break;
        case 'style-reset': resetStyle(); break;
        case 'report': exportReport(); break;
        case 'excel': exportExcel(); break;
        case 'copyall': copyAll(b.closest('.tsprev') || $('#secout')); break;
        case 'cmpreports': openCompare(); break;
        case 'addscores': addScoresToData(); break;
        case 'addseg': addSegmentsToData(); break;
        case 'groups': if (S.data && DV) DV.open('bin'); else toast(t('no_data'), 'bad'); break;
        case 'covimport': $('#covfile').click(); break;
        case 'mnew': { syncModel(); const copy = JSON.parse(JSON.stringify(editor.model)); S.models.push({ name: t('model') + ' ' + (S.models.length + 1), model: copy }); useModel(S.models.length - 1); toast(t('model_copied'), 'good'); break; }
        case 'addquad': { const pth = editor.model.paths.find(q => q.id === editor.sel.id); if (pth) addQuadratic(pth); break; }
        case 'modtool': { const sl = editor.sel, M = editor.model; if (sl && sl.type === 'path') { const p = M.paths.find(q => q.id === sl.id); openModDialog(p ? { x: p.from, y: p.to } : {}); } else openModDialog(sl && sl.type === 'construct' ? { y: sl.id } : {}); break; }
        case 'runboot': setView('model'); openRun('bootstrap'); break;
        case 'copywriteup': { const w = $('#writeup'); if (w) (navigator.clipboard ? navigator.clipboard.writeText(w.innerText) : Promise.reject()).then(() => toast(t('copied'), 'good'), () => toast(t('copy_failed'), 'bad')); break; }
        case 'rerun': openRun(S.current); break;
      }
    });
    // clickable rows
    document.addEventListener('click', e => {
      const ra = e.target.closest('a[data-ref]');
      if (ra) { e.preventDefault(); S.help = 'biblio'; renderHelp(); const li = document.getElementById('ref-' + ra.dataset.ref); if (li) { li.scrollIntoView({ block: 'center' }); li.classList.add('flash'); setTimeout(() => li.classList.remove('flash'), 1600); } return; }
      const tr = e.target.closest('tr[data-var]');
      if (tr) { S.dataSel = +tr.dataset.var; renderData(); const c = $$('#dataview .card')[1]; if (c) c.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
      const dr = e.target.closest('tr[data-draw]');
      if (dr) {
        const r = S.results[S.current], row = r.rows[+dr.dataset.draw];
        $$('tr.picked').forEach(x => x.classList.remove('picked')); dr.classList.add('picked');
        $('#drawbox').innerHTML = rt(() => chart(C.histogram(row.draws, { title: row.label, xLabel: t('bootstrap_dist'), marks: [{ value: row.original, label: t('original') }, { value: row.lo, label: '', color: 'var(--c2)', dash: '4 3' }, { value: row.hi, label: '', color: 'var(--c2)', dash: '4 3' }] }), row.label));
        numberOutput($('#secout'));
      }
    });
    // Keyboard shortcuts (listed in the F1 sheet, openKeys). Text fields keep their own keys; open dialogs too.
    let lastNudge = 0;
    document.addEventListener('keydown', e => {
      const ctrl = e.ctrlKey || e.metaKey, k = (e.key || '').toLowerCase(), tg = e.target;
      const inField = tg && tg.closest && tg.closest('input,select,textarea,[contenteditable="true"],[contenteditable=""]');
      if (document.querySelector('dialog[open]')) return;
      // everywhere
      if (ctrl && !e.altKey && !e.shiftKey && (k === 's' || k === 'o')) { e.preventDefault(); clickAct(k === 's' ? 'save' : 'open'); return; }
      if (ctrl && e.key === 'Enter' && !inField) { e.preventDefault(); openRun(e.shiftKey ? 'bootstrap' : 'pls'); return; }
      if (e.altKey && !ctrl && /^[1-4]$/.test(e.key)) { e.preventDefault(); const v = ['data', 'model', 'results', 'help'][+e.key - 1], b = $(`.tabs [data-view="${v}"]`); if (b) b.click(); return; }
      if (e.altKey && !ctrl && k === 'n') { e.preventDefault(); clickAct('new'); return; }
      if (e.key === 'F1' || (e.key === '?' && !inField)) { e.preventDefault(); openKeys(); return; }
      if (ctrl && !e.altKey && k === 'k') { e.preventDefault(); e.stopPropagation(); openCalc(); return; }
      if (inField) return;
      if (ctrl && !e.altKey && k === 'i') { e.preventDefault(); clickAct('import'); return; }
      // undo / redo: the data editor handles its own keys; here the model (or a hint in Results/Help)
      if (ctrl && (k === 'z' || k === 'y')) {
        if (S.view === 'data') return;
        e.preventDefault(); doUndo(k === 'y' || e.shiftKey); return;
      }
      if (S.view === 'model' && ctrl && !e.altKey && k === 'a') { e.preventDefault(); editor.selectAll(); return; }
      if (S.view !== 'model' || ctrl || e.altKey) return;
      const sel = editor.sel, M = editor.model;
      if ((e.key === 'Delete' || e.key === 'Backspace') && sel) { e.preventDefault(); editor.removeSelected(); return; }
      if (e.key === 'Escape') { editor.setTool('select'); if (sel) editor.select(null); return; }
      if (e.key.startsWith('Arrow') && editor.selected().some(o => ['construct', 'inter', 'note', 'indicator'].includes(o.type))) {
        e.preventDefault();
        const step = e.shiftKey ? 50 : 10, dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0, dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        if (Date.now() - lastNudge > 800) editor.snapshot(); // one undo step for a burst of nudges
        lastNudge = Date.now();
        editor.moveSelected(dx, dy);
        editor.render(); if (editor.hooks.change) editor.hooks.change(true); return;
      }
      if (e.key === 'Tab' && M.constructs.length && (tg === document.body || (tg.closest && tg.closest('#canvas')))) {
        e.preventDefault();
        const cs = M.constructs, at = sel && sel.type === 'construct' ? cs.findIndex(c => c.id === sel.id) : -1;
        const nx = at < 0 ? (e.shiftKey ? cs.length - 1 : 0) : (at + (e.shiftKey ? -1 : 1) + cs.length) % cs.length;
        editor.select({ type: 'construct', id: cs[nx].id }); renderProps(); return;
      }
      if (e.shiftKey && !['+', '?'].includes(e.key)) return;
      switch (e.key === '+' || e.key === '=' ? '+' : k) {
        case 'v': editor.setTool('select'); break;
        case 'c': editor.setTool('construct'); break;
        case 'p': editor.setTool('path'); break;
        case 'm': clickAct('modtool'); break;
        case 'l': clickAct('layout'); break;
        case 'r': clickAct('overlay'); break;
        case 'n': { const r = editor.svg.getBoundingClientRect(), pt = editor.toModel({ clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }); editor.addNote(Math.round(pt.x), Math.round(pt.y), ''); focusNote(); break; }
        case '+': editor.zoom(1.2); break;
        case '-': editor.zoom(1 / 1.2); break;
        case '0': editor.fit(); break;
        default: return;
      }
      e.preventDefault();
    });
    window.addEventListener('resize', () => editor.render());
  }

  // ------------------------------------------------------------- start
  if (/Electron\//.test(navigator.userAgent)) document.documentElement.classList.add('is-desktop');
  // Installable web app (PWA): offline use and a desktop/start-menu app without any download or security warning
  let installEvt = null;
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) && !/Electron\//.test(navigator.userAgent)) navigator.serviceWorker.register('sw.js').catch(() => { });
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; $('#installbtn').hidden = false; });
  window.addEventListener('appinstalled', () => { $('#installbtn').hidden = true; toast(t('installed'), 'good'); });
  $('#installbtn').addEventListener('click', async () => { if (!installEvt) { setView('help'); S.help = 'desktop'; renderHelp(); return; } installEvt.prompt(); await installEvt.userChoice; installEvt = null; $('#installbtn').hidden = true; });
  prefs(false); applyTheme(); applyAppearance(); applyTS(); buildPluginMenu(); bind(); bindStyle(); bindTS();
  // the data editor gets the app's toolkit: rebuilding the analysis dataset, model references, output helpers
  if (window.YPDataView) DV = window.YPDataView.create({
    S, E, C, t, esc, toast, download, slug, table, card, chart, rt, numberOutput, summaryHTML, setView,
    changed: dataChanged, autosave,
    models: () => { syncModel(); return S.models; },
    modelsJSON: () => { syncModel(); return JSON.stringify(S.models); },
    setModelsJSON: js => { S.models = JSON.parse(js); editor.setModel(S.models[S.cur].model); renderModelTabs(); },
    renamed: (from, to) => { // references to a renamed variable outside the models: selections, last dialog settings
      S.selCols = S.selCols.map(x => (x === from ? to : x)); if (S.settings.weightVar === from) S.settings.weightVar = to;
      Object.keys(S).filter(k => k.startsWith('last_')).forEach(k => { const o = S[k]; Object.keys(o || {}).forEach(q => { if (o[q] === from) o[q] = to; else if (Array.isArray(o[q])) o[q] = o[q].map(x => (x === from ? to : x)); }); });
      editor.render();
    }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeInfo(); });
  document.addEventListener('mousedown', e => { const p = $('#infopop'); if (p && !p.hidden && !e.target.closest('#infopop,[data-info]')) closeInfo(); });
  let restored = false;
  try { const p = JSON.parse(localStorage.getItem(STORE) || 'null'); if (p) { loadProject(p); restored = true; } } catch (e) { /* ignore */ }
  if (!restored) { editor.setModel(null); refreshAll(); }
  if (restored && editor.model.constructs.length) setView('model');
  window.BabPls = { S, editor, run: openRun, info: openInfo, plugins: PLUGINS, tasks: TASKS, tableStyle: openTS, dv: DV, projectJSON, useData };
})();
