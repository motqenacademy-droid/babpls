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
  await p.click('[data-act=undo]'); if (await nInter() !== before) throw new Error('undo did not remove the moderating effect');
  await p.click('#calcbtn'); await p.click('#calcmenu [data-run=cbsem]'); await p.fill('#runfields [name=cbBoot]', '0');
  await p.click('#rundlg button[type=submit]'); await p.waitForSelector('.restabs [data-kind=cbsem].on', { timeout: 120000 });
  await p.click('[data-view=model]');
  if (await p.$eval('#ov_errw', e => e.hidden)) throw new Error('error-term option hidden for CB-SEM');
  if (!(await p.locator('#canvas .err').count())) throw new Error('CB-SEM error terms not drawn');
  await p.selectOption('#ov_err', 'none'); if (await p.locator('#canvas .err').count()) throw new Error('error terms not hidden');
  await p.selectOption('#ov_err', 'var');
  console.log('ok diagram results bar and moderation dialog');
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
