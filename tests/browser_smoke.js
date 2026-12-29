// Optional end-to-end check in a real browser (needs Playwright + Chromium):
//   python3 -m http.server 8765 &   then   node tests/browser_smoke.js
// Loads the example, runs every analysis, visits every result section and fails on any JS error.
'use strict';
const { chromium } = require('playwright');
const URL = process.env.BABPLS_URL || 'http://127.0.0.1:8765/index.html';
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.click('.welcome [data-act=example]');
  const runs = [['pls', {}], ['plsc', {}], ['bootstrap', { samples: '200' }], ['blindfolding', {}], ['predict', { reps: '2' }], ['ipma', {}], ['mga', { permutations: '100', bootSamples: '100' }], ['nca', { permutations: '20' }], ['cbsem', { cbBoot: '30' }], ['fimix', { maxK: '3', starts: '3' }], ['pos', { starts: '2' }], ['cta', { samples: '200' }], ['copula', { samples: '100' }], ['process', { samples: '200' }], ['regression', {}], ['gsca', { samples: '50' }], ['cvpat', { reps: '2' }], ['logistic', {}], ['samplesize', {}], ['cca', { samples: '50' }], ['cbsemmg', {}]];
  for (const [k, fields] of runs) {
    if (k === 'process') await p.evaluate(() => window.BabPls.run('process')); // the original PROCESS dialog (used by the example guides; the menu shows the full Hayes module)
    else { await p.click('#calcbtn'); await p.click(`#calcmenu [data-run=${k}]`); }
    for (const [n, v] of Object.entries(fields)) await p.fill(`#runfields [name=${n}]`, v);
    if (k === 'process') { await p.selectOption('#runfields [name=procX]', 'LV: Image'); await p.selectOption('#runfields [name=procM]', ['LV: Satisfaction']); await p.selectOption('#runfields [name=procY]', 'LV: Loyalty'); }
    if (k === 'logistic') { await p.selectOption('#runfields [name=logY]', 'gender'); await p.selectOption('#runfields [name=logX]', ['sat_1', 'loy_1']); }
    if (k === 'regression') { await p.selectOption('#runfields [name=regY]', 'sat_1'); await p.selectOption('#runfields [name=regX]', ['val_1', 'qual_1']); }
    await p.click('#rundlg button[type=submit]');
    await p.waitForSelector(`.restabs [data-kind=${k}].on`, { timeout: 120000 });
    const secs = await p.$$eval('.secnav button', bs => bs.map(x => x.dataset.sec));
    for (const s of secs) await p.click(`.secnav button[data-sec="${s}"]`);
    console.log('ok', k, secs.length, 'sections');
  }
  // diagram: results bar (what the paths, constructs and indicators show) and SmartPLS-style moderation from the context menu
  await p.click('#calcbtn'); await p.click('#calcmenu [data-run=bootstrap]'); await p.fill('#runfields [name=samples]', '100');
  await p.click('#rundlg button[type=submit]'); await p.waitForSelector('.restabs [data-kind=bootstrap].on', { timeout: 120000 });
  await p.click('[data-view=model]');
  if (await p.$eval('#resbar', e => e.hidden)) throw new Error('results bar hidden after bootstrapping');
  const plab = () => p.$$eval('#canvas .plab text', ts => ts.map(x => x.textContent));
  if (!(await plab()).every(x => /\(\d\.\d+\)$/.test(x))) throw new Error('path labels lack p values: ' + (await plab()).join(' '));
  for (const v of await p.$$eval('#ov_inner option', os => os.map(o => o.value))) { await p.selectOption('#ov_inner', v); }
  for (const v of await p.$$eval('#ov_outer option', os => os.map(o => o.value))) { await p.selectOption('#ov_outer', v); }
  for (const v of await p.$$eval('#ov_lv option', os => os.map(o => o.value))) { await p.selectOption('#ov_lv', v); }
  await p.selectOption('#ov_inner', 't'); if (!(await plab()).every(x => /^t \d/.test(x))) throw new Error('t values not shown');
  await p.check('#ov_hl'); await p.uncheck('#ov_hl'); await p.selectOption('#ov_inner', 'coef_p'); await p.selectOption('#ov_lv', 'r2');
  const box = await p.locator('#canvas g.lv', { hasText: 'Loyalty' }).first().boundingBox();
  await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { button: 'right' });
  await p.click('#ctxmenu [data-ctx=addmodto]');
  await p.selectOption('#md_x', { label: 'Satisfaction' }); await p.selectOption('#md_w', { label: 'Value' });
  const nInter = () => p.locator('#canvas g.inter').count(), before = await nInter();
  await p.click('#mdok'); if (await nInter() !== before + 1) throw new Error('moderating effect not added');
  // drawn as a dashed line from the moderator to the middle of the moderated path; right-clicking it (or its value) selects it
  const ml = await p.locator('#canvas g.inter.modl line.modline').last().boundingBox();
  if (!ml) throw new Error('moderating effect not drawn as a line to the path');
  await p.mouse.click(ml.x + ml.width / 2, ml.y + ml.height / 2, { button: 'right' });
  if (!(await p.$$eval('#ctxmenu button', bs => bs.map(x => x.dataset.ctx))).includes('delete')) throw new Error('context menu of the moderating line has no delete');
  await p.keyboard.press('Escape');
  await p.click('#gundo'); if (await nInter() !== before) throw new Error('undo did not remove the moderating effect');
  // path tool: drag from a construct and drop it on an arrow = moderating effect (SmartPLS 4); drop on a construct = path
  const pt = (name) => p.evaluate(n => { const c = window.BabPls.editor.model.constructs.find(x => x.name === n); const g = document.querySelector(`#canvas g.lv[data-id="${c.id}"]`).getBoundingClientRect(); return [g.x + g.width / 2, g.y + g.height / 2]; }, name);
  const onPath = (a, b) => p.evaluate(([a, b]) => { const m = window.BabPls.editor.model, id = n => m.constructs.find(x => x.name === n).id, q = m.paths.find(x => x.from === id(a) && x.to === id(b)); const l = document.querySelector(`#canvas g.path[data-pid="${q.id}"] line.inner`); const x1 = +l.getAttribute('x1'), y1 = +l.getAttribute('y1'), x2 = +l.getAttribute('x2'), y2 = +l.getAttribute('y2'); const M = l.getScreenCTM(), P = new DOMPoint(x1 + (x2 - x1) * 0.3, y1 + (y2 - y1) * 0.3).matrixTransform(M); return [P.x, P.y]; }, [a, b]);
  const dragTo = async (from, to) => { await p.mouse.move(...from); await p.mouse.down(); await p.mouse.move((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, { steps: 4 }); await p.mouse.move(...to, { steps: 4 }); await p.mouse.up(); };
  await p.click('[data-tool=path]');
  await dragTo(await pt('Value'), await onPath('Satisfaction', 'Loyalty'));
  const added = await p.evaluate(() => { const m = window.BabPls.editor.model, n = id => m.constructs.find(c => c.id === id).name; return m.interactions.map(i => [n(i.m), n(i.x), n(i.y)].join(',')); });
  if (await nInter() !== before + 1 || !added.includes('Value,Satisfaction,Loyalty')) throw new Error('dropping an arrow on a path did not add the moderating effect: ' + added.join(' | '));
  await p.click('#gundo'); if (await nInter() !== before) throw new Error('undo after drop failed');
  await p.click('[data-tool=select]');
  await p.click('#calcbtn'); await p.click('#calcmenu [data-run=cbsem]'); await p.fill('#runfields [name=cbBoot]', '0');
  await p.click('#rundlg button[type=submit]'); await p.waitForSelector('.restabs [data-kind=cbsem].on', { timeout: 120000 });
  await p.click('[data-view=model]');
  if (await p.$eval('#ov_errw', e => e.hidden)) throw new Error('error-term option hidden for CB-SEM');
  if (!(await p.locator('#canvas .err').count())) throw new Error('CB-SEM error terms not drawn');
  await p.selectOption('#ov_err', 'none'); if (await p.locator('#canvas .err').count()) throw new Error('error terms not hidden');
  await p.selectOption('#ov_err', 'var');
  // error covariance drawn with the path tool (indicator → indicator), shown with its correlation after CB-SEM; disturbances
  const ib = n => p.evaluate(n => { const g = [...document.querySelectorAll('#canvas g.ind')].find(x => x.dataset.name === n).getBoundingClientRect(); return [g.x + g.width / 2, g.y + g.height / 2]; }, n);
  await p.click('[data-tool=path]'); { const a = await ib('sat_1'), c = await ib('sat_3'); await p.mouse.move(...a); await p.mouse.down(); await p.mouse.move(...c, { steps: 6 }); await p.mouse.up(); }
  await p.click('[data-tool=select]');
  if (await p.locator('#canvas g.ecov').count() !== 1) throw new Error('error covariance not drawn');
  await p.click('#calcbtn'); await p.click('#calcmenu [data-run=cbsem]'); await p.fill('#runfields [name=cbBoot]', '0');
  await p.click('#rundlg button[type=submit]'); await p.waitForSelector('.restabs [data-kind=cbsem].on', { timeout: 120000 });
  await p.click('[data-view=model]');
  if (!(await p.locator('#canvas g.ecov .plab').count())) throw new Error('error correlation not labelled');
  if (!(await p.locator('#canvas .err.dist').count())) throw new Error('disturbance terms not drawn');
  for (const v of ['factors', 'errors', 'none', 'all']) await p.selectOption('#ov_corr', v);
  await p.selectOption('#ov_est', 'raw'); await p.selectOption('#ov_est', 'std');
  // higher-order construct and a note from the canvas menu; hide/show indicators
  const cvb = await p.locator('#canvas').boundingBox();
  await p.mouse.click(cvb.x + 20, cvb.y + 20, { button: 'right' }); await p.click('#ctxmenu [data-ctx=hoc]');
  await p.fill('#hoc_name', 'HOC test'); await p.$$eval('#hoc_list input', is => is.slice(0, 2).forEach(i => { i.checked = true; })); await p.click('#hocok');
  if (!(await p.evaluate(() => window.BabPls.editor.model.constructs.some(c => c.name === 'HOC test' && c.hideInd && c.indicators.length > 2)))) throw new Error('higher-order construct not created');
  await p.click('#gundo');
  await p.mouse.click(cvb.x + 20, cvb.y + 20, { button: 'right' }); await p.click('#ctxmenu [data-ctx=addnote]');
  await p.fill('#p_note', 'note'); await p.press('#p_note', 'Tab');
  if (await p.locator('#canvas g.note').count() !== 1) throw new Error('note not added');
  for (let k = 0; k < 3; k++) await p.click('#gundo'); // note text, note, error covariance
  if (await p.locator('#canvas g.ecov').count()) throw new Error('undo did not remove the error covariance');
  console.log('ok diagram results bar and moderation dialog');
  // keyboard: nudge, undo/redo by keys and header buttons, tools, views, shortcuts sheet
  const lvx = () => p.evaluate(() => window.BabPls.editor.model.constructs.find(c => c.name === 'Loyalty').x);
  const lb = await p.locator('#canvas g.lv', { hasText: 'Loyalty' }).first().boundingBox();
  await p.mouse.click(lb.x + lb.width / 2, lb.y + lb.height / 2);
  const x0 = await lvx(); await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowRight');
  if (await lvx() !== x0 + 20) throw new Error('arrow keys did not move the construct');
  if (await p.$eval('#gundo', b => b.disabled)) throw new Error('header undo disabled after an edit');
  await p.keyboard.press('Control+z'); if (await lvx() !== x0) throw new Error('Ctrl+Z did not undo the nudges in one step');
  await p.keyboard.press('Control+y'); if (await lvx() !== x0 + 20) throw new Error('Ctrl+Y did not redo');
  await p.click('#gundo'); if (await lvx() !== x0) throw new Error('header undo button did not undo');
  await p.keyboard.press('c'); if (await p.evaluate(() => window.BabPls.editor.tool) !== 'construct') throw new Error('C did not pick the construct tool');
  await p.keyboard.press('Escape'); if (await p.evaluate(() => window.BabPls.editor.tool) !== 'select') throw new Error('Escape did not return to select');
  await p.keyboard.press('F1'); if (!(await p.$eval('#kbdlg', d => d.open))) throw new Error('F1 did not open the shortcuts');
  if (await p.locator('#kblist kbd').count() < 30) throw new Error('shortcuts sheet incomplete');
  await p.keyboard.press('Escape');
  await p.keyboard.press('Alt+1'); if (await p.$eval('#dataview', e => e.hidden)) throw new Error('Alt+1 did not open Data');
  await p.keyboard.press('Alt+2'); if (await p.$eval('#modelview', e => e.hidden)) throw new Error('Alt+2 did not open Model');
  console.log('ok keyboard shortcuts and undo');
  // analysis finder: search filters the menu (Arabic or English words), Enter-ready, recent analyses listed
  await p.keyboard.press('Control+k'); if (await p.$eval('#calcmenu', m => m.hidden)) throw new Error('Ctrl+K did not open the analysis finder');
  const vis = () => p.$$eval('#calclist button[data-run]', bs => bs.filter(x => !x.hidden).map(x => x.dataset.run));
  const all = (await vis()).length; await p.fill('#calcq', 'bootstrap');
  const hit = await vis(); if (!hit.includes('bootstrap') || hit.length >= all) throw new Error('finder did not filter: ' + hit.join(','));
  await p.fill('#calcq', 'zzzz'); if (await p.$eval('#calcnone', e => e.hidden)) throw new Error('finder shows no empty state');
  if (!(await p.locator('#calcrecent button').count())) throw new Error('recent analyses missing');
  const box2 = await p.$eval('#calcmenu', m => { const r = m.getBoundingClientRect(); return [r.left, r.right, innerWidth]; });
  if (box2[0] < 0 || box2[1] > box2[2]) throw new Error('analysis finder runs off the screen: ' + box2.join(','));
  await p.keyboard.press('Escape');
  // hypotheses table and the analysis steps
  await p.click('[data-view=results]'); await p.click('.restabs [data-kind=bootstrap]');
  if (!(await p.$eval('#secout', e => /H1/.test(e.textContent)))) throw new Error('hypotheses table missing in bootstrap results');
  await p.click('[data-view=model]'); await p.mouse.click(cvb.x + 8, cvb.y + 8);
  if (await p.locator('#props .wf li.done').count() < 4) throw new Error('analysis steps do not show the finished steps');
  console.log('ok analysis finder, hypotheses and analysis steps');
  // SmartPLS 4 parity: HTMT2, RMS_theta and the indicator descriptives in the PLS-SEM report
  await p.click('[data-view=results]'); await p.click('.restabs [data-kind=pls]');
  await p.click('[data-sec=htmt]'); if (!(await p.$eval('#secout', e => /HTMT2/.test(e.textContent)))) throw new Error('HTMT2 missing');
  await p.click('[data-sec=fit]'); if (!(await p.$eval('#secout', e => /RMS_theta\s*\.\d/.test(e.textContent)))) throw new Error('RMS_theta missing');
  await p.click('[data-sec=desc]'); if (await p.locator('#secout tbody tr').count() < 10) throw new Error('indicator descriptives missing');
  console.log('ok HTMT2, RMS_theta and indicator descriptives');
  // multi-selection: rubber band, group drag, single indicator drag, Ctrl+A; value labels on the diagram do not overlap
  await p.click('[data-view=model]'); await p.keyboard.press('Escape');
  const cvr = await p.$eval('#canvas', e => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  await p.mouse.move(cvr.x + 4, cvr.y + 4); await p.mouse.down(); await p.mouse.move(cvr.x + cvr.w * 0.5, cvr.y + cvr.h - 4, { steps: 6 }); await p.mouse.up();
  const picked = await p.evaluate(() => window.BabPls.editor.selected().filter(o => o.type === 'construct').map(o => o.id));
  if (picked.length < 2) throw new Error('rubber band selected ' + picked.length + ' constructs');
  const pos0 = await p.evaluate(() => window.BabPls.editor.model.constructs.map(c => c.x));
  const hb = await p.$eval(`#canvas g.lv[data-id="${picked[0]}"]`, g => { const r = g.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  await p.mouse.move(hb.x, hb.y); await p.mouse.down(); await p.mouse.move(hb.x + 40, hb.y, { steps: 4 }); await p.mouse.up();
  const pos1 = await p.evaluate(() => window.BabPls.editor.model.constructs.map(c => c.x));
  const ids = await p.evaluate(() => window.BabPls.editor.model.constructs.map(c => c.id));
  if (!ids.every((id, i) => picked.includes(id) ? pos1[i] > pos0[i] : pos1[i] === pos0[i])) throw new Error('group drag did not move exactly the selected constructs');
  await p.keyboard.press('Control+z'); await p.keyboard.press('Escape');
  const ibx = await p.$eval('#canvas g.ind', g => { const r = g.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, n: g.dataset.name }; });
  await p.mouse.move(ibx.x, ibx.y); await p.mouse.down(); await p.mouse.move(ibx.x - 30, ibx.y - 30, { steps: 4 }); await p.mouse.up();
  if (!(await p.evaluate(n => { const c = window.BabPls.editor.model.constructs.find(k => k.indicators.includes(n)); return c.ipos && c.ipos[n]; }, ibx.n))) throw new Error('indicator could not be dragged on its own');
  await p.keyboard.press('Control+z');
  await p.keyboard.press('Control+a'); if (await p.evaluate(() => window.BabPls.editor.selected().length) < 6) throw new Error('Ctrl+A did not select the model');
  await p.keyboard.press('Escape');
  const overl = await p.evaluate(() => { const bs = [...document.querySelectorAll('#canvas .plab, #canvas .olab')].map(e => e.getBoundingClientRect()); let n = 0; for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) { const a = bs[i], c = bs[j]; if (Math.min(a.right, c.right) - Math.max(a.left, c.left) > 1 && Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top) > 1) n++; } return [n, bs.length]; });
  if (!overl[1] || overl[0]) throw new Error('diagram value labels overlap: ' + overl.join('/'));
  console.log('ok multi-selection, indicator dragging and non-overlapping labels');
  // example gallery: every guide's "Run this analysis" button opens the dialog with the described settings
  const small = { samples: '100', permutations: '50', bootSamples: '50', reps: '2', starts: '3', cbBoot: '0' };
  const guides = await p.evaluate(() => window.YP_EXAMPLES.map(e => [e.id, e.analyses.length]));
  for (const [id, n] of guides) {
    for (let q = 0; q < n; q++) {
      await p.click('[data-view=help]'); await p.click(`.secnav [data-help="ex:${id}"]`);
      await p.click(`[data-exrun="${id}|${q}"]`);
      const kind = await p.$eval('#rundlg', d => d.dataset.kind);
      for (const [nm, v] of Object.entries(small)) if (await p.$(`#runfields [name=${nm}]`)) await p.fill(`#runfields [name=${nm}]`, v);
      await p.click('#rundlg button[type=submit]');
      await p.waitForSelector(`.restabs [data-kind=${kind}].on`, { timeout: 120000 });
      console.log('ok example', id, q, kind);
    }
  }
  await b.close();
  if (errs.length) { console.error('JS errors:', errs); process.exit(1); }
  console.log('browser smoke test passed');
})().catch(e => { console.error(e); process.exit(1); });
