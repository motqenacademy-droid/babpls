/* BabPls model editor: SVG path-model canvas. */
(function (root) {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let uid = Date.now() % 100000;
  const newId = p => p + (++uid).toString(36);

  function Editor(svg, hooks) {
    this.svg = svg; this.hooks = hooks || {};
    this.model = { constructs: [], paths: [], interactions: [] };
    this.tool = 'select'; this.sel = null; this.pending = null;
    this.view = { x: 0, y: 0, k: 1 };
    this.overlay = null; this.history = []; this.future = [];
    this._bind();
  }
  const P = Editor.prototype;

  P.setModel = function (m) {
    this.model = m || { constructs: [], paths: [], interactions: [] };
    this.model.interactions = this.model.interactions || [];
    this.model.ecov = this.model.ecov || []; this.model.notes = this.model.notes || [];
    this.model.style = this.model.style || { global: {}, el: {} };
    this.model.paths.forEach(p => { if (!p.id) p.id = newId('p'); });
    this.model.constructs.forEach((c, i) => { if (c.x === undefined) { c.x = 160 + (i % 4) * 230; c.y = 120 + Math.floor(i / 4) * 180; } c.side = c.side || 'left'; });
    this.sel = null; this.render();
  };
  P.snapshot = function () { this.history.push(JSON.stringify(this.model)); if (this.history.length > 80) this.history.shift(); this.future = []; };
  P.undo = function () { if (!this.history.length) return; this.future.push(JSON.stringify(this.model)); this.model = JSON.parse(this.history.pop()); this.sel = null; this.changed(); };
  P.redo = function () { if (!this.future.length) return; this.history.push(JSON.stringify(this.model)); this.model = JSON.parse(this.future.pop()); this.sel = null; this.changed(); };
  P.changed = function () { this.overlay = null; this._lastOverlay = null; this.render(); if (this.hooks.change) this.hooks.change(); };
  P.setTool = function (t) { this.tool = t; this.pending = null; this.pendingInd = null; this.svg.dataset.tool = t; this.render(); if (this.hooks.tool) this.hooks.tool(t); };
  P.select = function (s) { this.sel = s; this.render(); if (this.hooks.select) this.hooks.select(s); };
  P.byId = function (id) { return this.model.constructs.find(c => c.id === id) || this.model.interactions.find(i => i.id === id); };

  P.addConstruct = function (x, y, name, indicators) {
    this.snapshot();
    const n = this.model.constructs.length + 1;
    const c = { id: newId('c'), name: name || ('Construct ' + n), mode: 'A', indicators: indicators || [], x, y, side: 'left' };
    let base = c.name, k = 2; while (this.model.constructs.some(o => o !== c && o.name === c.name)) c.name = base + ' ' + k++;
    this.model.constructs.push(c); this.sel = { type: 'construct', id: c.id }; this.changed();
    if (this.hooks.select) this.hooks.select(this.sel);
    return c;
  };
  P.addPath = function (from, to) {
    if (from === to || this.model.paths.some(p => (p.from === from && p.to === to))) return false;
    if (this.model.paths.some(p => p.from === to && p.to === from)) return false;
    this.snapshot(); this.model.paths.push({ id: newId('p'), from, to }); this.changed(); return true;
  };
  P.addModerator = function (pathId, modId, noSnapshot) {
    const p = this.model.paths.find(q => q.id === pathId); if (!p || modId === p.from || modId === p.to) return;
    if (!noSnapshot) this.snapshot();
    if (!this.model.paths.some(q => q.from === modId && q.to === p.to)) this.model.paths.push({ id: newId('p'), from: modId, to: p.to });
    const a = this.byId(p.from), b = this.byId(p.to), m = this.byId(modId);
    this.model.interactions.push({ id: newId('i'), name: m.name + ' x ' + a.name, x: p.from, m: modId, y: p.to, px: (a.x + b.x) / 2, py: Math.min(a.y, b.y) - 90 });
    this.changed();
  };
  // SmartPLS-style "Add moderating effect": dependent Y, independent X and moderator W in one step. Adds X → Y when it is
  // missing, W → Y (inside addModerator) and the interaction term. Returns '' or an i18n error key.
  P.addModeration = function (y, x, w) {
    const m = this.model;
    if (!y || !x || !w || x === y || w === y || w === x) return 'mod_err_same';
    if (m.paths.some(p => p.from === y && p.to === x)) return 'mod_err_reverse';
    if (m.interactions.some(i => i.x === x && i.m === w && i.y === y)) return 'mod_exists';
    this.snapshot(); // one undo step for the whole effect
    let p = m.paths.find(q => q.from === x && q.to === y);
    if (!p) { p = { id: newId('p'), from: x, to: y }; m.paths.push(p); }
    this.addModerator(p.id, w, true);
    return '';
  };
  // Path tool target: a construct gets a path; an existing path gets a moderating effect (SmartPLS 4: draw an arrow from the
  // moderator onto the arrow it moderates).
  P.link = function (from, g) {
    this.pending = null;
    if (g.classList.contains('lv')) {
      if (g.dataset.id !== from) { const ok = this.addPath(from, g.dataset.id); if (!ok && this.hooks.warn) this.hooks.warn('path_exists'); }
    } else if (g.classList.contains('path')) {
      const p = this.model.paths.find(q => q.id === g.dataset.pid);
      if (p) { const err = this.addModeration(p.to, p.from, from); if (err) { if (this.hooks.warn) this.hooks.warn(err === 'mod_err_same' ? 'mod_err_onpath' : err); } else if (this.hooks.moderated) this.hooks.moderated(); }
    }
    this.render();
  };
  // Error covariance between two indicators (CB-SEM; drawn as a curved double-headed arrow).
  P.addEcov = function (a, b) {
    const m = this.model; m.ecov = m.ecov || [];
    if (!a || !b || a === b || m.ecov.some(e => (e.a === a && e.b === b) || (e.a === b && e.b === a))) return false;
    this.snapshot(); m.ecov.push({ id: newId('e'), a, b }); this.changed(); return true;
  };
  P.cleanEcov = function () { const m = this.model, has = n => m.constructs.some(c => c.indicators.includes(n)); m.ecov = (m.ecov || []).filter(e => has(e.a) && has(e.b)); };
  P.addNote = function (x, y, text) { this.snapshot(); const n = { id: newId('n'), x, y, text: text || '' }; (this.model.notes = this.model.notes || []).push(n); this.sel = { type: 'note', id: n.id }; this.changed(); if (this.hooks.select) this.hooks.select(this.sel); return n; };
  // Indicator box of a variable as drawn (first construct that shows it).
  P.indBox = function (name) {
    for (const c of this.model.constructs) { if (c.hideInd) continue; const q = c.indicators.indexOf(name); if (q >= 0) return Object.assign({ c }, this.indPos(c)[q]); }
    return null;
  };
  P.assign = function (cid, names) {
    const c = this.byId(cid); if (!c || !c.indicators) return;
    const add = names.filter(n => !c.indicators.includes(n)); if (!add.length) return;
    this.snapshot(); c.indicators = c.indicators.concat(add); this.changed();
  };
  P.removeSelected = function () {
    const s = this.sel; if (!s) return; this.snapshot();
    const m = this.model;
    if (s.type === 'construct') {
      m.constructs = m.constructs.filter(c => c.id !== s.id);
      m.paths = m.paths.filter(p => p.from !== s.id && p.to !== s.id);
      m.interactions = m.interactions.filter(i => i.x !== s.id && i.m !== s.id && i.y !== s.id);
    } else if (s.type === 'path') {
      const p = m.paths.find(q => q.id === s.id);
      m.paths = m.paths.filter(q => q.id !== s.id);
      if (p) m.interactions = m.interactions.filter(i => !(i.x === p.from && i.y === p.to));
    } else if (s.type === 'inter') m.interactions = m.interactions.filter(i => i.id !== s.id);
    else if (s.type === 'indicator') { const c = this.byId(s.cid); if (c) c.indicators = c.indicators.filter(n => n !== s.name); }
    else if (s.type === 'ecov') m.ecov = (m.ecov || []).filter(e => e.id !== s.id);
    else if (s.type === 'note') m.notes = (m.notes || []).filter(n => n.id !== s.id);
    this.cleanEcov();
    if (m.style && m.style.el && s.id) delete m.style.el[s.id];
    this.sel = null; this.changed(); if (this.hooks.select) this.hooks.select(null);
  };
  P.autoLayout = function () {
    if (!this.model.constructs.length) return;
    this.snapshot();
    const cs = this.model.constructs, depth = {};
    const pred = id => this.model.paths.filter(p => p.to === id).map(p => p.from);
    const d = (id, seen) => { if (depth[id] !== undefined) return depth[id]; if (seen.has(id)) return 0; seen.add(id); const ps = pred(id); depth[id] = ps.length ? 1 + Math.max(...ps.map(x => d(x, seen))) : 0; return depth[id]; };
    cs.forEach(c => d(c.id, new Set()));
    const layers = {}; cs.forEach(c => { (layers[depth[c.id]] = layers[depth[c.id]] || []).push(c); });
    const maxD = Math.max(...Object.keys(layers).map(Number));
    // order each layer by the mean position of its neighbours (barycentre sweeps), which removes most crossings
    const pos = {}, P = this.model.paths, idx = () => Object.values(layers).forEach(arr => arr.forEach((c, i) => { pos[c.id] = i - (arr.length - 1) / 2; }));
    const bary = (c, nb) => { const v = nb.filter(id => pos[id] !== undefined).map(id => pos[id]); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : pos[c.id]; };
    const sweep = (cols, nbOf) => cols.forEach(k => { const arr = layers[k]; if (!arr || arr.length < 2) return; const b = new Map(arr.map(c => [c, bary(c, nbOf(c))])); arr.sort((x, y) => b.get(x) - b.get(y)); idx(); });
    const preds = c => P.filter(p => p.to === c.id).map(p => p.from), succs = c => P.filter(p => p.from === c.id).map(p => p.to);
    const fwd = Array.from({ length: maxD }, (_, i) => i + 1), back = Array.from({ length: maxD }, (_, i) => maxD - 1 - i);
    idx(); for (let it = 0; it < 3; it++) { sweep(fwd, preds); sweep(back, succs); }
    Object.entries(layers).forEach(([k, arr]) => {
      const col = Number(k);
      arr.forEach((c, i) => {
        // single-node layers zig-zag over three rows so paths that skip a layer do not run through other constructs
        const zig = arr.length === 1 ? [0, -1, 1][col % 3] * 170 : 0;
        c.x = 230 + col * 280;
        c.y = 360 + (i - (arr.length - 1) / 2) * 200 + zig;
        const hasSucc = this.model.paths.some(p => p.from === c.id);
        c.side = col === 0 ? 'left' : (!hasSucc && col === maxD ? 'right' : (i % 2 ? 'bottom' : 'top'));
      });
    });
    this.model.interactions.forEach(it => { const a = this.byId(it.x), b = this.byId(it.y); if (a && b) { it.px = (a.x + b.x) / 2; it.py = Math.min(a.y, b.y) - 110; } });
    this.changed(); this.fit();
  };

  // ------------------------------------------------------------ appearance
  // Empty colour = follow the app theme (CSS variables), so light/dark mode keeps working.
  const STYLE_DEFAULTS = {
    font: 'system', lvShape: 'circle', lvW: 66, lvH: 66, lvFill: '#2f8cf0', lvStroke: '#2f8cf0', lvText: '#ffffff', lvFont: 14, lvBold: true, lvStrokeW: 1.6,
    indShape: 'rect', indW: 70, indH: 22, indFill: '#fff36b', indStroke: '#e3d43c', indText: '#1f1f1f', indFont: 12,
    pathColor: '', pathW: 1.8, pathStyle: 'solid', outerColor: '', outerW: 1.1,
    interFill: '', interStroke: '', labelFont: 12, showOuter: true, showR2: true, modStyle: 'line'
  };
  // The look before 0.11.1 (theme colours, ellipses, interaction terms drawn as nodes).
  const THEME_LOOK = { lvShape: 'ellipse', lvW: 108, lvH: 60, lvFill: '', lvStroke: '', lvText: '', indFill: '', indStroke: '', indText: '', modStyle: 'node' };
  const FONTS = {
    system: 'system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif', sans: 'Arial,Helvetica,"Liberation Sans",sans-serif',
    serif: '"Times New Roman",Times,"Liberation Serif",serif', georgia: 'Georgia,"DejaVu Serif",serif',
    tahoma: 'Tahoma,Verdana,sans-serif', mono: 'Consolas,"Courier New",monospace',
    naskh: '"Noto Naskh Arabic","Traditional Arabic","Times New Roman",serif'
  };
  const PRESETS = {
    smartpls: {},
    theme: THEME_LOOK,
    classic: { lvShape: 'ellipse', lvW: 108, lvH: 60, modStyle: 'node', lvFill: '#4f81bd', lvStroke: '#2c5d8f', lvText: '#ffffff', indFill: '#fff2a8', indStroke: '#a8962e', indText: '#1f1f1f', pathColor: '#333333', outerColor: '#555555', interFill: '#c6efce', interStroke: '#2e7d32' },
    journal: { lvShape: 'ellipse', lvW: 108, lvH: 60, modStyle: 'node', font: 'serif', lvFill: '#ffffff', lvStroke: '#000000', lvText: '#000000', lvBold: false, indFill: '#ffffff', indStroke: '#000000', indText: '#000000', pathColor: '#000000', outerColor: '#000000', interFill: '#ffffff', interStroke: '#000000', lvStrokeW: 1.2, pathW: 1.4 },
    pastel: { lvShape: 'ellipse', lvW: 108, lvH: 60, modStyle: 'node', lvFill: '#e0f2fe', lvStroke: '#0284c7', lvText: '#0c4a6e', indFill: '#fce7f3', indStroke: '#db2777', indText: '#831843', pathColor: '#475569', outerColor: '#94a3b8', interFill: '#dcfce7', interStroke: '#16a34a' },
    forest: { lvShape: 'ellipse', lvW: 108, lvH: 60, modStyle: 'node', lvFill: '#dcfce7', lvStroke: '#15803d', lvText: '#14532d', indFill: '#fef3c7', indStroke: '#a16207', indText: '#422006', pathColor: '#3f3f46', outerColor: '#78716c', interFill: '#e0e7ff', interStroke: '#4338ca' },
    contrast: { lvShape: 'ellipse', lvW: 108, lvH: 60, modStyle: 'node', lvFill: '#000000', lvStroke: '#000000', lvText: '#ffffff', indFill: '#ffd400', indStroke: '#000000', indText: '#000000', pathColor: '#000000', outerColor: '#000000', pathW: 2.6, outerW: 1.6, lvStrokeW: 2, interFill: '#ffffff', interStroke: '#000000' },
    boxes: { modStyle: 'node', indFill: '', indStroke: '', indText: '', lvText: '', lvShape: 'rounded', indShape: 'rounded', lvW: 120, lvH: 52, lvFill: '#eef2ff', lvStroke: '#4338ca', lvText: '#1e1b4b', indFill: '#f8fafc', indStroke: '#64748b', pathColor: '#334155' }
  };
  P.style = function () {
    const m = this.model; m.style = m.style || { global: {}, el: {} };
    m.style.global = m.style.global || {}; m.style.el = m.style.el || {};
    return Object.assign({}, STYLE_DEFAULTS, m.style.global);
  };
  P.elStyle = function (id) { const m = this.model; return (m.style && m.style.el && m.style.el[id]) || {}; };
  P.dims = function (c) {
    const g = this.style(), e = c ? this.elStyle(c.id) : {}, shape = e.lvShape || g.lvShape;
    let rx = (e.lvW || g.lvW) / 2, ry = (e.lvH || g.lvH) / 2;
    if (shape === 'circle') rx = ry = Math.min(rx, ry);
    return { rx, ry, shape: shape === 'circle' ? 'ellipse' : shape, circle: shape === 'circle' };
  };

  // ------------------------------------------------------------- geometry
  function ellipseEdge(cx, cy, tx, ty, rx, ry) {
    const dx = tx - cx, dy = ty - cy; if (!dx && !dy) return [cx, cy];
    const t = 1 / Math.sqrt((dx / rx) * (dx / rx) + (dy / ry) * (dy / ry)); return [cx + dx * t, cy + dy * t];
  }
  function rectEdge(cx, cy, tx, ty, w, h) {
    const dx = tx - cx, dy = ty - cy; if (!dx && !dy) return [cx, cy];
    const t = Math.min(Math.abs((w / 2) / (dx || 1e-9)), Math.abs((h / 2) / (dy || 1e-9))); return [cx + dx * t, cy + dy * t];
  }
  function shapeEdge(shape, cx, cy, tx, ty, rx, ry) { return shape === 'ellipse' ? ellipseEdge(cx, cy, tx, ty, rx, ry) : rectEdge(cx, cy, tx, ty, 2 * rx, 2 * ry); }
  function shapeSVG(shape, cx, cy, rx, ry, attr) {
    if (shape === 'ellipse') return `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"${attr}/>`;
    return `<rect x="${cx - rx}" y="${cy - ry}" width="${2 * rx}" height="${2 * ry}" rx="${shape === 'rounded' ? Math.min(14, ry) : 2}"${attr}/>`;
  }
  const styleAttr = o => { const s = Object.entries(o).filter(([, v]) => v !== '' && v !== undefined && v !== null).map(([k, v]) => `${k}:${v}`).join(';'); return s ? ` style="${esc(s)}"` : ''; };
  const dash = (st, w) => st === 'dashed' ? `${4 * w},${2.5 * w}` : st === 'dotted' ? `${w},${1.8 * w}` : '';
  const fit = (s, px, font) => { const max = Math.max(3, Math.floor(px / (font * 0.58))); return s.length > max ? s.slice(0, max - 1) + '…' : s; };

  P.indPos = function (c) {
    const g = this.style(), e = this.elStyle(c.id), d = this.dims(c);
    const iw = e.indW || g.indW, ih = g.indH, k = c.indicators.length, out = [];
    const gap = ih + 6, dist = Math.max(d.rx, d.ry) + 58;
    c.indicators.forEach((n, i) => {
      const off = (i - (k - 1) / 2);
      let x = c.x, y = c.y;
      if (c.side === 'left') { x -= d.rx + 40 + iw / 2; y += off * gap; }
      else if (c.side === 'right') { x += d.rx + 40 + iw / 2; y += off * gap; }
      else if (c.side === 'top') { x += off * (iw + 8); y -= d.ry + 44 + ih / 2; }
      else { x += off * (iw + 8); y += d.ry + 44 + ih / 2; }
      out.push({ name: n, x, y, w: iw, h: ih });
    });
    return out;
  };

  // Highlighted paths (overlay.look[key] = { b, sig }): width grows with |β| and non-significant paths are dashed and faded.
  P.pathLook = function (key) {
    const o = this.overlay, L = o && o.look && o.look[key];
    if (!L) return { k: 1, ns: false };
    return { k: o.highlight ? 1 + Math.min(1, Math.abs(L.b)) * 2.2 : 1, ns: o.highlight && L.sig === false };
  };

  // --------------------------------------------------------------- render
  P.render = function () {
    const m = this.model, o = this.overlay, sel = this.sel, g = this.style();
    const markers = {}; let mk = 0;
    const marker = color => { const c = color || 'var(--edge)'; if (!markers[c]) markers[c] = 'ah' + (mk++); return markers[c]; };
    let body = '';
    // outer model
    m.constructs.forEach(c => {
      const e = this.elStyle(c.id), d = this.dims(c);
      const oc = e.outerColor || g.outerColor, ow = g.outerW;
      const iFill = e.indFill || g.indFill, iStroke = e.indStroke || g.indStroke, iText = e.indText || g.indText, iFont = g.indFont, ishape = g.indShape;
      if (c.hideInd) return;
      this.indPos(c).forEach((p, q) => {
        const isSel = sel && sel.type === 'indicator' && sel.cid === c.id && sel.name === p.name;
        const a = shapeEdge(d.shape, c.x, c.y, p.x, p.y, d.rx, d.ry), b = rectEdge(p.x, p.y, c.x, c.y, p.w, p.h);
        const [x1, y1, x2, y2] = c.mode === 'B' ? [b[0], b[1], a[0], a[1]] : [a[0], a[1], b[0], b[1]];
        body += `<line class="outer" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" marker-end="url(#${marker(oc)})"${styleAttr({ stroke: oc, 'stroke-width': ow })}/>`;
        if (g.showOuter && o && o.outer && o.outer[c.id] && o.outer[c.id][q] !== undefined) {
          const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
          body += `<text class="olab" x="${mx}" y="${my - 3}" text-anchor="middle" style="font-size:${g.labelFont - 0.5}px">${esc(o.outer[c.id][q])}</text>`;
        }
        const ev = o && o.err && o.err[c.id] && o.err[c.id][q];
        if (ev != null && ev !== '') {
          const ux = c.side === 'left' ? -1 : c.side === 'right' ? 1 : 0, uy = ux ? 0 : (c.side === 'top' ? -1 : 1), er = 13;
          const ex = p.x + ux * (p.w / 2 + er + 10), ey = p.y + uy * (p.h / 2 + er + 10);
          body += `<line class="errline" x1="${ex - ux * er}" y1="${ey - uy * er}" x2="${p.x + ux * p.w / 2}" y2="${p.y + uy * p.h / 2}" marker-end="url(#${marker(oc)})"${styleAttr({ stroke: oc })}/><g class="err"><circle cx="${ex}" cy="${ey}" r="${er}"/><text x="${ex}" y="${ey + 3}" text-anchor="middle">${esc(ev)}</text></g>`;
        }
        const pendI = this.pendingInd === p.name;
        body += `<g class="ind${isSel ? ' sel' : ''}${pendI ? ' pend' : ''}" data-cid="${c.id}" data-name="${esc(p.name)}">${shapeSVG(ishape === 'rounded' ? 'rounded' : 'rect', p.x, p.y, p.w / 2, p.h / 2, styleAttr({ fill: iFill, stroke: isSel ? '' : iStroke }))}<text x="${p.x}" y="${p.y + iFont / 3}" text-anchor="middle"${styleAttr({ fill: iText, 'font-size': iFont + 'px' })}>${esc(fit(p.name, p.w - 4, iFont))}</text><title>${esc(p.name)}</title></g>`;
      });
    });
    // inner paths
    const label = (mx, my, txt, cls) => { const w = txt.length * g.labelFont * 0.6 + 8; return `<g class="plab${cls ? ' ' + cls : ''}"><rect x="${mx - w / 2}" y="${my - g.labelFont * 0.9}" width="${w}" height="${g.labelFont * 1.65}" rx="4"/><text x="${mx}" y="${my + g.labelFont * 0.3}" text-anchor="middle" style="font-size:${g.labelFont}px">${esc(txt)}</text></g>`; };
    m.paths.forEach(p => {
      const a = this.byId(p.from), b = this.byId(p.to); if (!a || !b) return;
      const da = this.dims(a), db = this.dims(b), e = this.elStyle(p.id);
      const s1 = shapeEdge(da.shape, a.x, a.y, b.x, b.y, da.rx, da.ry), s2 = shapeEdge(db.shape, b.x, b.y, a.x, a.y, db.rx + 2, db.ry + 2);
      const isSel = sel && sel.type === 'path' && sel.id === p.id;
      const hl = this.pathLook(p.from + '>' + p.to);
      const col = isSel ? 'var(--accent)' : (e.color || g.pathColor), w = (e.width || g.pathW) * (isSel ? 1.5 : 1) * hl.k;
      body += `<g class="path${isSel ? ' sel' : ''}${hl.ns ? ' ns' : ''}" data-pid="${p.id}"><line class="hit" x1="${s1[0]}" y1="${s1[1]}" x2="${s2[0]}" y2="${s2[1]}"/><line class="inner" x1="${s1[0]}" y1="${s1[1]}" x2="${s2[0]}" y2="${s2[1]}" marker-end="url(#${marker(col)})"${styleAttr({ stroke: col, 'stroke-width': w, 'stroke-dasharray': hl.ns ? dash('dashed', w / hl.k) : dash(e.style || g.pathStyle, w) })}/>${o && o.paths && o.paths[p.from + '>' + p.to] !== undefined ? label((s1[0] + s2[0]) / 2, (s1[1] + s2[1]) / 2, o.paths[p.from + '>' + p.to]) : ''}</g>`;
    });
    // interactions
    m.interactions.forEach(it => {
      const b = this.byId(it.y); if (!b) return;
      const xa = this.byId(it.x), wc = this.byId(it.m), pp = m.paths.find(q => q.from === it.x && q.to === it.y);
      if (g.modStyle !== 'node' && it.x !== it.m && xa && wc && pp) {
        const da = this.dims(xa), db2 = this.dims(b), dw = this.dims(wc);
        const s1 = shapeEdge(da.shape, xa.x, xa.y, b.x, b.y, da.rx, da.ry), s2 = shapeEdge(db2.shape, b.x, b.y, xa.x, xa.y, db2.rx + 2, db2.ry + 2);
        const mx = (s1[0] + s2[0]) / 2, my = (s1[1] + s2[1]) / 2, w1 = shapeEdge(dw.shape, wc.x, wc.y, mx, my, dw.rx + 2, dw.ry + 2);
        const isSel = sel && sel.type === 'inter' && sel.id === it.id, hl = this.pathLook(it.id + '>' + it.y), col = isSel ? 'var(--accent)' : (g.interStroke || 'var(--c3)');
        // stop short of the path so its own label stays readable
        const L = Math.hypot(mx - w1[0], my - w1[1]) || 1, ex = mx - (mx - w1[0]) / L * 8, ey = my - (my - w1[1]) / L * 8;
        body += `<g class="inter modl${isSel ? ' sel' : ''}${hl.ns ? ' ns' : ''}" data-iid="${it.id}"><line class="hit" x1="${w1[0]}" y1="${w1[1]}" x2="${ex}" y2="${ey}"/><line class="modline${hl.ns ? ' ns' : ''}" x1="${w1[0]}" y1="${w1[1]}" x2="${ex}" y2="${ey}" marker-end="url(#${marker(col)})"${styleAttr({ stroke: col, 'stroke-width': hl.k !== 1 ? 1.6 * hl.k : '' })}/><title>${esc(it.name)}</title>${o && o.paths && o.paths[it.id + '>' + it.y] !== undefined ? label((w1[0] + ex) / 2, (w1[1] + ey) / 2, o.paths[it.id + '>' + it.y], 'mod') : ''}</g>`;
        return;
      }
      const db = this.dims(b), irx = db.rx * 0.88, iry = db.ry * 0.72;
      if (it.px === undefined) { it.px = b.x - 120; it.py = b.y - 120; }
      const e1 = ellipseEdge(it.px, it.py, b.x, b.y, irx, iry), e2 = shapeEdge(db.shape, b.x, b.y, it.px, it.py, db.rx + 2, db.ry + 2);
      const isSel = sel && sel.type === 'inter' && sel.id === it.id;
      const ist = g.interStroke;
      const hl = this.pathLook(it.id + '>' + it.y);
      body += `<line class="modline${hl.ns ? ' ns' : ''}" x1="${e1[0]}" y1="${e1[1]}" x2="${e2[0]}" y2="${e2[1]}" marker-end="url(#${marker(ist || 'var(--c3)')})"${styleAttr({ stroke: ist, 'stroke-width': hl.k !== 1 ? 1.6 * hl.k : '' })}/>`;
      if (o && o.paths && o.paths[it.id + '>' + it.y] !== undefined) body += label((e1[0] + e2[0]) / 2, (e1[1] + e2[1]) / 2, o.paths[it.id + '>' + it.y]);
      body += `<g class="inter${isSel ? ' sel' : ''}" data-iid="${it.id}"><ellipse cx="${it.px}" cy="${it.py}" rx="${irx}" ry="${iry}"${styleAttr({ fill: g.interFill, stroke: isSel ? '' : ist })}/><text x="${it.px}" y="${it.py + 4}" text-anchor="middle"${styleAttr({ fill: g.lvText, 'font-size': (g.lvFont - 1) + 'px' })}>${esc(fit(it.name, 2 * irx - 8, g.lvFont - 1))}</text><title>${esc(it.name)}</title></g>`;
    });
    // error covariances: curved double-headed arrows on the outer side of the indicators
    const curve = (x1, y1, x2, y2, ox, oy) => { const mx = (x1 + x2) / 2 + ox, my = (y1 + y2) / 2 + oy; return { d: `M${x1},${y1} Q${mx},${my} ${x2},${y2}`, lx: (x1 + 2 * mx + x2) / 4, ly: (y1 + 2 * my + y2) / 4 }; };
    (m.ecov || []).forEach(e => {
      const A = this.indBox(e.a), B = this.indBox(e.b); if (!A || !B) return;
      const side = A.c.side || 'left', ux = side === 'left' ? -1 : side === 'right' ? 1 : 0, uy = ux ? 0 : (side === 'top' ? -1 : 1);
      const gap = o && o.err ? 2 * 13 + 12 : 0;
      const x1 = A.x + ux * (A.w / 2 + gap), y1 = A.y + uy * (A.h / 2 + gap), x2 = B.x + ux * (B.w / 2 + gap), y2 = B.y + uy * (B.h / 2 + gap);
      const bend = 22 + Math.hypot(x2 - x1, y2 - y1) * 0.22, cv = curve(x1, y1, x2, y2, ux * bend, uy * bend);
      const isSel = sel && sel.type === 'ecov' && sel.id === e.id, col = isSel ? 'var(--accent)' : 'var(--c2)', mk2 = marker(col);
      const lab = o && o.ecov && o.ecov[e.id];
      body += `<g class="ecov${isSel ? ' sel' : ''}" data-eid="${e.id}"><path class="hit" d="${cv.d}"/><path class="ecurve" d="${cv.d}" marker-start="url(#${mk2})" marker-end="url(#${mk2})" style="stroke:${col}"/><title>${esc(e.a)} ↔ ${esc(e.b)}</title>${lab ? label(cv.lx, cv.ly, lab) : ''}</g>`;
    });
    // CB-SEM factor correlations (exogenous constructs)
    if (o && o.fcorr) o.fcorr.forEach(fc => {
      const a = this.byId(fc.a), b = this.byId(fc.b); if (!a || !b) return;
      const da = this.dims(a), db3 = this.dims(b), dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, bend = 40 + L * 0.18;
      const s1 = shapeEdge(da.shape, a.x, a.y, a.x + nx * bend + dx * 0.3, a.y + ny * bend + dy * 0.3, da.rx + 2, da.ry + 2), s2 = shapeEdge(db3.shape, b.x, b.y, b.x + nx * bend - dx * 0.3, b.y + ny * bend - dy * 0.3, db3.rx + 2, db3.ry + 2);
      const cv = curve(s1[0], s1[1], s2[0], s2[1], nx * bend, ny * bend), mk2 = marker('var(--c4)');
      body += `<g class="fcorr"><path class="ecurve" d="${cv.d}" marker-start="url(#${mk2})" marker-end="url(#${mk2})" style="stroke:var(--c4)"/>${fc.txt ? label(cv.lx, cv.ly, fc.txt) : ''}</g>`;
    });
    // CB-SEM disturbances (structural error terms of endogenous constructs)
    if (o && o.dist) m.constructs.forEach(c => {
      const v = o.dist[c.id]; if (v === undefined || v === '') return;
      const d = this.dims(c), up = c.side === 'bottom' && !c.hideInd, er = 14, ey = up ? c.y - d.ry - 70 : c.y + d.ry + 70;
      body += `<line class="errline" x1="${c.x}" y1="${up ? ey + er : ey - er}" x2="${c.x}" y2="${up ? c.y - d.ry - 2 : c.y + d.ry + 2}" marker-end="url(#${marker(g.outerColor)})"${styleAttr({ stroke: g.outerColor })}/><g class="err dist"><circle cx="${c.x}" cy="${ey}" r="${er}"/><text x="${c.x}" y="${ey + 3}" text-anchor="middle">${esc(v)}</text></g>`;
    });
    // notes
    (m.notes || []).forEach(nt => {
      const lines = []; String(nt.text || '…').split('\n').forEach(ln => { let r = ln; while (r.length > 34) { let k = r.lastIndexOf(' ', 34); if (k < 10) k = 34; lines.push(r.slice(0, k)); r = r.slice(k).trimStart(); } lines.push(r); });
      const w = Math.max(60, Math.min(260, Math.max(...lines.map(l => l.length)) * 6.4 + 16)), h = lines.length * 15 + 12, isSel = sel && sel.type === 'note' && sel.id === nt.id;
      body += `<g class="note${isSel ? ' sel' : ''}" data-nid="${nt.id}"><rect x="${nt.x - w / 2}" y="${nt.y - h / 2}" width="${w}" height="${h}" rx="4"/>${lines.map((l, i) => `<text x="${nt.x - w / 2 + 8}" y="${nt.y - h / 2 + 18 + i * 15}">${esc(l)}</text>`).join('')}</g>`;
    });
    // constructs
    m.constructs.forEach(c => {
      const e = this.elStyle(c.id), d = this.dims(c);
      const isSel = sel && sel.type === 'construct' && sel.id === c.id, pend = this.pending === c.id;
      const r2 = g.showR2 && o && o.r2 && o.r2[c.id], font = e.lvFont || g.lvFont, bold = e.lvBold !== undefined ? e.lvBold : g.lvBold;
      const txt = e.lvText || g.lvText;
      body += `<g class="lv${isSel ? ' sel' : ''}${pend ? ' pend' : ''}${c.indicators.length ? '' : ' empty'}" data-id="${c.id}">` +
        shapeSVG(d.shape, c.x, c.y, d.rx, d.ry, styleAttr({ fill: e.lvFill || g.lvFill, stroke: isSel || pend ? '' : (e.lvStroke || g.lvStroke), 'stroke-width': isSel || pend ? '' : g.lvStrokeW }));
      if (d.circle) {
        const below = c.side !== 'bottom' || !c.indicators.length || c.hideInd;
        body += `<text class="lvname out" x="${c.x}" y="${below ? c.y + d.ry + font + 4 : c.y - d.ry - 7}" text-anchor="middle"${styleAttr({ 'font-size': font + 'px', 'font-weight': bold ? 600 : 400 })}>${esc(fit(c.name, 2 * d.rx + 70, font))}</text>`;
        if (r2) body += `<text class="r2" x="${c.x}" y="${c.y + font * 0.38}" text-anchor="middle"${styleAttr({ fill: txt, 'font-size': (g.labelFont + 1) + 'px', 'font-weight': 600 })}>${esc(String(r2).replace(/^[^0-9−-]+/, ''))}</text>`;
      } else {
        body += `<text class="lvname" x="${c.x}" y="${c.y + (r2 ? -font * 0.15 : font * 0.35)}" text-anchor="middle"${styleAttr({ fill: txt, 'font-size': font + 'px', 'font-weight': bold ? 600 : 400 })}>${esc(fit(c.name, 2 * d.rx - 10, font))}</text>`;
        if (r2) body += `<text class="r2" x="${c.x}" y="${c.y + font * 1.15}" text-anchor="middle"${styleAttr({ fill: txt, 'font-size': (g.labelFont) + 'px' })}>${esc(r2)}</text>`;
      }
      if (c.hideInd && c.indicators.length) body += `<text class="hidecount" x="${c.x - d.rx * 0.85}" y="${c.y - d.ry * 0.62}" text-anchor="middle"${styleAttr({ fill: d.circle ? "var(--ink)" : txt })}>+${c.indicators.length}</text>`;
      if (c.mode === 'B') body += `<text class="modeb" x="${c.x + d.rx * 0.85}" y="${c.y - d.ry * 0.62}" text-anchor="middle">B</text>`;
      body += `<title>${esc(c.name)}</title></g>`;
    });
    if (this.ghost) { const q = this.ghost; body += `<line class="ghost${q.mod ? ' mod' : ''}" x1="${q.x1}" y1="${q.y1}" x2="${q.x2}" y2="${q.y2}" marker-end="url(#${marker(q.mod ? 'var(--c3)' : 'var(--accent)')})"/>`; }
    let defs = '<defs>';
    Object.entries(markers).forEach(([col, id]) => { defs += `<marker id="${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0L10,5L0,10z" style="fill:${esc(col)}"/></marker>`; });
    defs += '</defs>';
    this.svg.style.fontFamily = FONTS[g.font] || FONTS.system;
    this.svg.innerHTML = defs + `<g transform="translate(${this.view.x},${this.view.y}) scale(${this.view.k})"><rect class="bgcatch" x="-5000" y="-5000" width="10000" height="10000" fill="transparent"/>${body}</g>`;
    if (this.hooks.render) this.hooks.render();
  };

  P.fit = function () {
    const r = this.svg.getBoundingClientRect(); if (!r.width || !this.model.constructs.length) return;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const take = (x, y) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
    const gs = this.style();
    this.model.constructs.forEach(c => { const d = this.dims(c); take(c.x - d.rx, c.y - d.ry); take(c.x + d.rx, c.y + d.ry + (d.circle ? 22 : 0)); if (this.overlay && this.overlay.err && !c.hideInd) this.indPos(c).forEach(p => { take(p.x - p.w / 2 - 40, p.y - p.h / 2 - 40); take(p.x + p.w / 2 + 40, p.y + p.h / 2 + 40); }); if (!c.hideInd) this.indPos(c).forEach(p => { take(p.x - p.w / 2, p.y - p.h / 2); take(p.x + p.w / 2, p.y + p.h / 2); }); });
    (this.model.notes || []).forEach(n => { take(n.x - 110, n.y - 30); take(n.x + 110, n.y + 30); });
    this.model.interactions.forEach(i => { if (gs.modStyle === 'node' || i.x === i.m) { take(i.px - 60, i.py - 30); take(i.px + 60, i.py + 30); } });
    const pad = 30, k = Math.min(1.4, Math.min((r.width - 2 * pad) / (x1 - x0), (r.height - 2 * pad) / (y1 - y0)));
    this.view = { k, x: (r.width - (x1 - x0) * k) / 2 - x0 * k, y: (r.height - (y1 - y0) * k) / 2 - y0 * k };
    this.render();
  };
  P.zoom = function (f) {
    const r = this.svg.getBoundingClientRect(), cx = r.width / 2, cy = r.height / 2, v = this.view;
    const k = Math.max(0.2, Math.min(3, v.k * f));
    v.x = cx - (cx - v.x) * k / v.k; v.y = cy - (cy - v.y) * k / v.k; v.k = k; this.render();
  };
  P.toModel = function (ev) {
    const r = this.svg.getBoundingClientRect();
    return { x: (ev.clientX - r.left - this.view.x) / this.view.k, y: (ev.clientY - r.top - this.view.y) / this.view.k };
  };
  P.hitConstruct = function (pt) {
    return this.model.constructs.find(c => { const d = this.dims(c); return Math.pow((pt.x - c.x) / (d.rx + 8), 2) + Math.pow((pt.y - c.y) / (d.ry + 8), 2) <= 1; });
  };

  // --------------------------------------------------------------- events
  P._bind = function () {
    const svg = this.svg; let drag = null;
    svg.addEventListener('pointerdown', ev => {
      if (ev.button !== 0) return;
      const pt = this.toModel(ev), g = ev.target.closest('g.lv, g.path, g.inter, g.ind, g.ecov, g.note');
      const lv = g && g.classList.contains('lv') ? g.dataset.id : null;
      const pid = g && g.classList.contains('path') ? g.dataset.pid : null;
      const iid = g && g.classList.contains('inter') ? g.dataset.iid : null;
      const ind = g && g.classList.contains('ind') ? g : null;
      const eid = g && g.classList.contains('ecov') ? g.dataset.eid : null, nid = g && g.classList.contains('note') ? g.dataset.nid : null;
      if (this.tool === 'construct' && !lv) { const c = this.addConstruct(pt.x, pt.y); this.setTool('select'); if (this.hooks.created) this.hooks.created(c); return; }
      if (this.tool === 'path') {
        if (this.pendingInd) { if (ind && ind.dataset.name !== this.pendingInd) { if (!this.addEcov(this.pendingInd, ind.dataset.name) && this.hooks.warn) this.hooks.warn('ecov_exists'); } this.pendingInd = null; this.render(); return; }
        if (ind && !this.pending) { this.pendingInd = ind.dataset.name; drag = { kind: 'link', fromInd: ind.dataset.name, sx: ev.clientX, sy: ev.clientY, moved: false }; svg.setPointerCapture(ev.pointerId); this.render(); return; }
        if (this.pending && (lv || pid)) { this.link(this.pending, g); return; }
        if (!lv) { this.pending = null; this.render(); return; }
        this.pending = lv; drag = { kind: 'link', from: lv, sx: ev.clientX, sy: ev.clientY, moved: false };
        svg.setPointerCapture(ev.pointerId); this.render(); return;
      }
      if (lv) { this.select({ type: 'construct', id: lv }); const c = this.byId(lv); drag = { kind: 'node', c, dx: pt.x - c.x, dy: pt.y - c.y, moved: false }; }
      else if (iid) { this.select({ type: 'inter', id: iid }); const it = this.byId(iid); if (!g.classList.contains('modl')) drag = { kind: 'inter', it, dx: pt.x - it.px, dy: pt.y - it.py, moved: false }; }
      else if (pid) this.select({ type: 'path', id: pid });
      else if (eid) this.select({ type: 'ecov', id: eid });
      else if (nid) { this.select({ type: 'note', id: nid }); const n = this.model.notes.find(x => x.id === nid); drag = { kind: 'note', n, dx: pt.x - n.x, dy: pt.y - n.y, moved: false }; }
      else if (ind) this.select({ type: 'indicator', cid: ind.dataset.cid, name: ind.dataset.name });
      else { this.select(null); drag = { kind: 'pan', sx: ev.clientX, sy: ev.clientY, vx: this.view.x, vy: this.view.y }; }
      if (drag) svg.setPointerCapture(ev.pointerId);
    });
    svg.addEventListener('pointermove', ev => {
      if (!drag) return;
      if (drag.kind === 'link') {
        if (!drag.moved && Math.hypot(ev.clientX - drag.sx, ev.clientY - drag.sy) < 6) return;
        drag.moved = true; const pt = this.toModel(ev), c = drag.fromInd ? this.indBox(drag.fromInd) : this.byId(drag.from);
        const over = document.elementFromPoint(ev.clientX, ev.clientY), tg = over && svg.contains(over) && over.closest(drag.fromInd ? 'g.ind' : 'g.lv, g.path');
        this.ghost = { x1: c.x, y1: c.y, x2: pt.x, y2: pt.y, mod: !!(tg && (tg.classList.contains('path') || drag.fromInd)) };
        this.render(); return;
      }
      if (drag.kind === 'pan') { this.view.x = drag.vx + ev.clientX - drag.sx; this.view.y = drag.vy + ev.clientY - drag.sy; this.render(); return; }
      const pt = this.toModel(ev);
      if (!drag.moved) { this.snapshot(); drag.moved = true; }
      if (drag.kind === 'node') { drag.c.x = Math.round(pt.x - drag.dx); drag.c.y = Math.round(pt.y - drag.dy); }
      else if (drag.kind === 'note') { drag.n.x = Math.round(pt.x - drag.dx); drag.n.y = Math.round(pt.y - drag.dy); }
      else { drag.it.px = Math.round(pt.x - drag.dx); drag.it.py = Math.round(pt.y - drag.dy); }
      this.render();
    });
    const end = ev => {
      if (drag && drag.kind === 'link') {
        const d = drag; drag = null; this.ghost = null;
        if (!d.moved) { this.render(); return; } // a click: wait for the second click on the target
        const over = ev && ev.clientX !== undefined ? document.elementFromPoint(ev.clientX, ev.clientY) : null;
        if (d.fromInd) { const ti = over && svg.contains(over) && over.closest('g.ind'); this.pendingInd = null; if (ti && ti.dataset.name !== d.fromInd) { if (!this.addEcov(d.fromInd, ti.dataset.name) && this.hooks.warn) this.hooks.warn('ecov_exists'); } else this.render(); return; }
        const tg = over && svg.contains(over) && over.closest('g.lv, g.path');
        if (tg) this.link(d.from, tg); else { this.pending = null; this.render(); }
        return;
      }
      if (drag && drag.moved && this.hooks.change) this.hooks.change(true); drag = null;
    };
    svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
    svg.addEventListener('contextmenu', ev => {
      ev.preventDefault();
      const g = ev.target.closest('g.lv, g.path, g.inter, g.ind, g.ecov, g.note'), pt = this.toModel(ev);
      let s = null;
      if (g && g.classList.contains('lv')) s = { type: 'construct', id: g.dataset.id };
      else if (g && g.classList.contains('path')) s = { type: 'path', id: g.dataset.pid };
      else if (g && g.classList.contains('inter')) s = { type: 'inter', id: g.dataset.iid };
      else if (g && g.classList.contains('ind')) s = { type: 'indicator', cid: g.dataset.cid, name: g.dataset.name };
      else if (g && g.classList.contains('ecov')) s = { type: 'ecov', id: g.dataset.eid };
      else if (g && g.classList.contains('note')) s = { type: 'note', id: g.dataset.nid };
      this.pending = null; this.pendingInd = null; this.select(s);
      if (this.hooks.context) this.hooks.context(s, ev.clientX, ev.clientY, pt);
    });
    svg.addEventListener('dblclick', ev => {
      const g = ev.target.closest('g.lv'); if (g && this.hooks.rename) this.hooks.rename(g.dataset.id);
      const gn = ev.target.closest('g.note'); if (gn && this.hooks.editNote) this.hooks.editNote(gn.dataset.nid);
    });
    svg.addEventListener('wheel', ev => {
      if (!ev.ctrlKey && !ev.metaKey) return; ev.preventDefault();
      this.zoom(ev.deltaY < 0 ? 1.1 : 1 / 1.1);
    }, { passive: false });
    svg.addEventListener('dragover', ev => { ev.preventDefault(); ev.dataTransfer.dropEffect = 'copy'; });
    svg.addEventListener('drop', ev => {
      ev.preventDefault();
      let names; try { names = JSON.parse(ev.dataTransfer.getData('text/plain')); } catch (e) { return; }
      if (!Array.isArray(names) || !names.length) return;
      const pt = this.toModel(ev), c = this.hitConstruct(pt);
      if (c) this.assign(c.id, names);
      else {
        const pre = commonPrefix(names);
        const nc = this.addConstruct(Math.round(pt.x), Math.round(pt.y), pre || null, names.slice());
        if (this.hooks.created) this.hooks.created(nc);
      }
    });
  };
  function commonPrefix(names) {
    let p = names[0] || ''; names.forEach(n => { while (!n.startsWith(p)) p = p.slice(0, -1); });
    p = p.replace(/[\s_\-.0-9]+$/, '');
    return p.length >= 2 ? p.charAt(0).toUpperCase() + p.slice(1) : '';
  }

  Editor.commonPrefix = commonPrefix;
  Editor.STYLE_DEFAULTS = STYLE_DEFAULTS; Editor.PRESETS = PRESETS; Editor.FONTS = FONTS;
  Editor.newId = newId;
  root.YPEditor = Editor;
})(typeof self !== 'undefined' ? self : this);
