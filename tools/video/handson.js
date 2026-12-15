// BabPls hands-on video (Arabic): the practical part of a lecture on mediation and moderation, recorded from the real app.
// Demo 1: PLS-SEM moderation (interaction term, simple slopes) and mediation (specific indirect effects) on the
// "Workload, support and wellbeing" example. Demo 2: PROCESS (Hayes) models 4 and 7 on the "Training and performance" example.
// Usage (with the app served on PORT):  node tools/video/handson.js [PORT]      (--list prints the narration lines)
// Output: media/BabPls-handson-ar.mp4 and .srt; then: python3 tools/video/audio.py media/BabPls-handson-ar.mp4 ar tutorial
// HANDSON_NOVOICE=1 records without narration (a quick layout check); HANDSON_LOG=<file> saves the result texts shown.
'use strict';
const path = require('path'), fs = require('fs'), { execFileSync } = require('child_process');
const rec = require('./rec.js');

const lang = 'ar';
const PORT = process.argv.find(a => /^\d+$/.test(a)) || '8791';
const ROOT = path.resolve(__dirname, '..', '..');
const OUT = path.join(ROOT, 'media', 'BabPls-handson-ar.mp4');
const LOG = process.env.HANDSON_LOG || '';

// narration lines (each is also the on-screen caption); short, at most two lines on screen
const C = {
  title: 'التطبيق العملي: الوساطة والتعديل في BabPls.',
  plan: 'مثالان: نموذج PLS-SEM، ثم نماذج PROCESS لهايز.',
  // demo 1
  guide: 'نبدأ بمثال جاهز: افتح «الدليل والمصادر» ثم «الأمثلة».',
  pick1: 'اختر «ضغط العمل والدعم والرفاه»، ثم «حمّل البيانات والنماذج».',
  model: 'عبء العمل يرفع الإجهاد، والإجهاد يخفض الرفاه.',
  inter: 'وهذا حدّ التفاعل: حاصل ضرب عبء العمل في الدعم.',
  addMod: 'لإضافته بنفسك: انقر المسار، واختر المعدِّل، ثم «أضف أثراً معدِّلاً».',
  twoStage: 'فيُبنى حدّ التفاعل بطريقة المرحلتين.',
  runPls: 'من «احسب» اختر «خوارزمية PLS-SEM».',
  coefs: 'عبء العمل في الإجهاد 0.47، والدعم −0.22، والتفاعل −0.26.',
  slopes: 'وفي «تحليل الميول البسيطة» خطوط غير متوازية: هذا هو التعديل.',
  slopeHi: 'عند الدعم المرتفع (+1 انحراف معياري) ينخفض الأثر إلى 0.21.',
  slopeLo: 'وعند الدعم المنخفض (−1 انحراف معياري) يرتفع إلى 0.73.',
  boot: 'لاختبار الدلالة: «الإقلاع الذاتي» بخمسة آلاف عينة.',
  bootSig: 'التفاعل دالّ: p < .001.',
  indirect: 'الأثر غير المباشر لعبء العمل في الرفاه عبر الإجهاد −0.17، ودالّ.',
  direct: 'أما الأثر المباشر فـ−0.03، وغير دالّ (p = .62).',
  full: 'إذن وساطة كلية: عبء العمل يضرّ الرفاه عبر الإجهاد.',
  // demo 2
  pick2: 'المثال الثاني: «التدريب والأداء». حمّل بياناته.',
  menu1: 'في قائمة «احسب»: مجموعة PROCESS (هايز).',
  menu2: 'ثم «نماذج PROCESS من 1 إلى 92».',
  m4: 'النموذج 4، الوساطة البسيطة.',
  roles: 'X ساعات التدريب، وY الأداء، وM الدافعية.',
  preview: '«معادلات النموذج المختار» تعرض المعادلتين والمخطط قبل التشغيل.',
  bootP: '5000 عينة إقلاع ذاتي، والبذرة 1.',
  decimals: 'ومن «الجداول والأشكال» نعرض ثلاث منازل عشرية.',
  apa: 'التنسيق الافتراضي APA 7، ويمكنك تغيير الخطوط والألوان.',
  paths4: 'المسار a يساوي 0.050، والمسار b يساوي 4.12، وكلاهما دالّ.',
  ind4: 'الأثر غير المباشر a×b يساوي 0.206، وفترته [0.140، 0.276] لا تتضمن الصفر.',
  dir4: 'والأثر المباشر c′ يساوي 0.121 (p = .008): وساطة جزئية مكمِّلة.',
  share4: 'فالأثر غير المباشر نحو 63% من الأثر الكلي 0.327.',
  m7: 'الآن النموذج 7: المعدِّل W يعدّل المسار a.',
  w7: 'W هو دعم المشرف.',
  probe: 'غيّر «قيم فحص المعدِّلات» من المئينات إلى المتوسط و±1 انحراف معياري.',
  int7: 'التفاعل دالّ: b يساوي 0.038، و p < .001.',
  dr2: 'ويضيف التفاعل نحو .15 إلى R².',
  low7: 'عند الدعم المنخفض الأثر غير المباشر −0.005 [−0.069، 0.056]: غير دالّ.',
  midHi7: 'وعند المتوسط 0.206، وعند المرتفع 0.416، وكلاهما دالّ.',
  imm: 'ومؤشر الوساطة المعدَّلة 0.159 [0.111، 0.208]: دالّ.',
  concl: 'التدريب لا يرفع الأداء عبر الدافعية إلا حين يدعمه المشرف.',
  // close
  info: 'وزر «!» يشرح أصل كل اختبار، ومعادلته، ومراجعه.',
  copy: 'وزر «نسخ» ينقل الجدول بتنسيق APA 7 إلى Word مباشرة.',
  end: 'جرّبه الآن على بياناتك: مجاني ومفتوح المصدر.'
};
// on-screen caption: numbers, intervals, p values and Latin terms are LTR isolates inside the RTL line (voice.py drops the marks)
const ISO = /\[[^\]]*\]|p\s*[<=]\s*\d*\.\d+|[−+±]?(?:\d+(?:\.\d+)?|\.\d+)%?|[A-Za-z][A-Za-z0-9′×²\- ]*[A-Za-z0-9′²]|[A-Za-z]′?/g;
const iso = s => s.replace(ISO, m => '\u2066' + m + '\u2069');
if (process.argv.includes('--list')) { for (const k of Object.keys(C)) console.log(C[k]); process.exit(0); }

(async () => {
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  const R = await rec.start({ lang, url: `http://127.0.0.1:${PORT}/index.html`, out: OUT, voice: !process.env.HANDSON_NOVOICE, frames: fs.mkdtempSync(path.join(require('os').tmpdir(), 'babpls-handson-')) });
  const P = R.page;
  await P.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: `http://127.0.0.1:${PORT}` }); // «نسخ» shows its success toast
  const logs = [];
  const logSec = async label => { if (!LOG) return; logs.push('=== ' + label + '\n' + await P.evaluate(() => document.querySelector('#secout').innerText)); };

  // overlay above modal dialogs (as in tutorial.js): the overlay is a manual popover, re-raised whenever a dialog opens
  await P.evaluate(() => {
    const st = document.createElement('style');
    st.textContent = '#vo-root[popover]{position:fixed;inset:0;width:100vw;height:100vh;max-width:none;max-height:none;margin:0;padding:0;border:0;background:transparent;overflow:visible;color:inherit}' +
      '.vo-hl{transition:opacity .35s ease !important} #vo-step{inset-inline-end:auto !important;left:588px !important;transform:translateX(-50%);top:7px !important;font-size:18px !important;padding:5px 18px !important;line-height:1.5;white-space:nowrap}' +
      '#vo-cap { direction: rtl; }';
    document.head.appendChild(st);
    const root = document.getElementById('vo-root'); root.setAttribute('popover', 'manual'); root.showPopover();
    const raise = () => { try { root.hidePopover(); root.showPopover(); } catch (e) { /* ignore */ } };
    new MutationObserver(() => setTimeout(raise, 0)).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });
    // cut marker (promo.js): frames that show it are dropped after encoding
    const m = document.createElement('div'); m.id = 'vo-cut'; m.style.cssText = 'position:absolute;left:0;bottom:0;width:8px;height:8px;background:#f0f;z-index:9;pointer-events:none;display:none'; root.appendChild(m);
  });
  const t0 = Date.now(), now = () => (Date.now() - t0) / 1000;
  const cuts = [];
  const cutOn = async () => { await R.waitSpeech(); await P.evaluate(() => { document.getElementById('vo-cut').style.display = 'block'; }); cuts.push([now(), null]); };
  const cutOff = async () => { cuts[cuts.length - 1][1] = now(); await P.evaluate(() => { document.getElementById('vo-cut').style.display = 'none'; }); };

  // captions: each stays at least long enough to read; the next action also waits for the narration (it may start on
  // the last words of the line)
  let due = 0;
  const words = s => s.split(/\s+/).filter(Boolean).length;
  const hold = async () => { const w = due - Date.now(); if (w > 0) await R.wait(w); await R.waitSpeech(700); };
  // the caption's isolates become <span dir=ltr> (unicode-bidi: isolate), which Chromium lays out reliably
  const ltrSpans = () => P.evaluate(() => { const c = document.getElementById('vo-cap'), n = c.firstChild; if (!n || n.nodeType !== 3) return; const t = n.textContent; if (!/\u2066/.test(t)) return; const frag = document.createDocumentFragment(); t.split(/(\u2066[^\u2069]*\u2069)/).forEach(part => { if (/^\u2066/.test(part)) { const sp = document.createElement('span'); sp.dir = 'ltr'; sp.style.unicodeBidi = 'isolate'; sp.textContent = part.slice(1, -1); frag.appendChild(sp); } else if (part) frag.appendChild(document.createTextNode(part)); }); c.replaceChild(frag, n); });
  const say = async key => { await hold(); const s = iso(C[key]); await R.caption(s); await ltrSpans(); due = Date.now() + Math.min(4800, Math.max(2400, 900 + 240 * words(s))); };
  const hl = async (sel, pad) => { await hold(); await R.highlight(sel, pad); };
  const hlNow = (sel, pad) => R.highlight(sel, pad);
  const quiet = async () => { await hold(); await R.unhighlight(); await R.hideCaption(250); };
  // caption position: bottom (default), top, or a narrow box at the right edge (next to the Calculate menu)
  const capAt = where => P.evaluate(w => {
    const c = document.getElementById('vo-cap'), s = c.style;
    s.top = w === 'top' ? '112px' : ''; s.bottom = w === 'top' ? 'auto' : '';
    if (w === 'side') { s.left = 'auto'; s.right = '18px'; s.transform = 'none'; s.maxWidth = '470px'; s.fontSize = '27px'; } else { s.left = ''; s.right = ''; s.transform = ''; s.maxWidth = ''; s.fontSize = ''; }
  }, where);
  const into = async (sel, block, cont) => { await P.evaluate(([q, b]) => { const el = document.querySelector(q); if (el) el.scrollIntoView({ block: b || 'center', behavior: 'smooth' }); }, [sel, block]); await R.wait(750); };
  // the n-th table body row of #secout whose text contains `text`
  const rowSel = async (text, nth) => P.evaluate(([t, k]) => {
    document.querySelectorAll('[data-vorow]').forEach(e => e.removeAttribute('data-vorow'));
    const rows = [...document.querySelectorAll('#secout table tbody tr')].filter(r => r.innerText.replace(/\s+/g, ' ').includes(t));
    const r = rows[k || 0]; if (!r) return null; r.setAttribute('data-vorow', '1'); return '[data-vorow="1"]';
  }, [text, nth]);
  const focusRow = async (text, nth) => { const r = await markRow(text, nth); await into(r, 'center'); await hlNow(r, 3); return r; };
  const markRow = async (text, nth) => { const s = await rowSel(text, nth); if (!s) console.error('row not found:', text); return s || '#secout table'; };
  // choose a value in a <select> of the run dialog: the pointer goes to it, a short flash, then the value changes
  const choose = async (name, value) => {
    const sel = `#rundlg select[name=${name}]`;
    await P.evaluate(s => document.querySelector(s).scrollIntoView({ block: 'center', behavior: 'smooth' }), sel); await R.wait(450);
    await R.moveTo(sel, { fx: 0.5, steps: 18 });
    await P.selectOption(sel, value); await R.wait(450);
  };
  const runMenu = async kind => { await R.click('#calcbtn', { after: 350 }); await R.moveTo(`#calcmenu [data-run="${kind}"]`); };
  const section = async sec => { await R.click(`.secnav [data-sec=${sec}]`, { after: 550, steps: 18 }); };
  const card = async (html, ms, line) => { await R.card(html, 400); const s = now(); if (line) await R.narrate(line); await R.wait(Math.max(0, ms - 400)); await R.waitSpeech(); cardSubs.push({ start: s, end: now(), text: line + '' }); };
  const cardSubs = [];
  const step = text => R.step(text);

  // ------------------------------------------------------------------ title
  await card(`<img class="anim" src="assets/logo.svg"><span class="tag anim">التطبيق العملي</span><h2 class="anim">الوساطة والتعديل في BabPls</h2><div class="pills anim"><span>1 · PLS-SEM: حدّ التفاعل والآثار غير المباشرة</span><span>2 · PROCESS: النموذجان 4 و7</span></div>`, 2600, C.title);
  cardSubs[cardSubs.length - 1].text = C.title;
  await R.narrate(C.plan); { const s = now(); await R.waitSpeech(); cardSubs.push({ start: s, end: now(), text: C.plan }); }
  await R.hideCard(600);

  // ------------------------------------------------------------------ demo 1: PLS-SEM
  await step('1/2 · PLS-SEM');
  await R.moveXY(900, 300);
  await say('guide');
  await R.click('.tabs [data-view=help]', { after: 500 });
  await R.click('.secnav [data-help=examples]', { after: 600 });
  await hold();
  await R.moveTo('#helpout [data-help="ex:wellbeing"]'); // the example's card in the list
  await say('pick1');
  await R.click('#helpout [data-help="ex:wellbeing"]', { after: 600 });
  await into('#helpout [data-exload=wellbeing]', 'center');
  await hlNow('#helpout [data-exload=wellbeing]', 6);
  await hold(); await R.unhighlight();
  await R.click('#helpout [data-exload=wellbeing]', { after: 900 });
  await R.hideCaption(200);
  // the model: Workload, Support, Stress, Wellbeing and the interaction node
  const lv = name => P.locator('#canvas g.lv', { hasText: name }).first();
  await R.moveTo(lv('Workload'), { steps: 20 });
  await say('model');
  await R.wait(1200); await R.moveTo(lv('Stress'), { steps: 22 }); await R.wait(1400); await R.moveTo(lv('Wellbeing'), { steps: 22 });
  await hold();
  await P.evaluate(() => { const g = document.querySelector('#canvas g.inter'); if (g) g.setAttribute('data-vointer', '1'); });
  await hlNow('#canvas g.inter', 10);
  await R.moveTo('#canvas g.inter', { steps: 20 });
  await say('inter');
  await hold();
  await R.unhighlight();
  await R.moveTo('#canvas g.inter', { fx: 0.8, fy: 0.2, steps: 8 });
  // the dashed line from the interaction node to Stress
  { const b = await P.locator('#canvas g.inter').boundingBox(), s = await lv('Stress').boundingBox(); await R.moveXY((b.x + b.width * 0.7 + s.x + s.width * 0.3) / 2, (b.y + s.y + s.height) / 2, 30); }
  await hold();
  // how to add one: click the path Workload → Stress, the properties panel offers «أضف أثراً معدِّلاً»
  const wsPath = P.locator('#canvas g.path').filter({ has: P.locator('line.hit') }).first();
  await R.click(wsPath, { after: 500 });
  await hlNow('#props', 4);
  await say('addMod');
  await R.wait(1600); await R.moveTo('#p_mod', { steps: 18 }); await R.wait(1400); await R.moveTo('#props [data-act=addmod]', { steps: 14 });
  await hold();
  await hlNow('#props [data-act=addmod]', 6);
  await say('twoStage');
  await hold(); await R.unhighlight();
  await R.hideCaption(200);
  // run PLS-SEM
  await runMenu('pls');
  await say('runPls');
  await hold();
  await R.click('#calcmenu [data-run=pls]', { after: 600 });
  await R.hideCaption(150);
  await R.moveTo('#rundlg button[type=submit]', { steps: 16 });
  await R.click('#rundlg button[type=submit]', { after: 300 });
  await P.waitForSelector('#busy', { state: 'hidden', timeout: 120000 }); await R.wait(700);
  await section('paths');
  await logSec('pls paths');
  await into('#secout .chartbox svg', 'center');
  await hlNow('#secout .chartbox svg', 6);
  await say('coefs');
  await R.moveTo('#secout .chartbox svg', { fx: 0.4, fy: 0.3, steps: 16 });
  await hold(); await R.unhighlight(); await R.hideCaption(150);
  await section('slopes');
  await logSec('pls slopes');
  await hlNow('#secout .chartbox svg', 6);
  await say('slopes');
  await R.moveTo('#secout .chartbox svg', { fx: 0.55, fy: 0.45, steps: 20 });
  await hold();
  // the three lines: the flattest is +1 SD (high support), the steepest −1 SD (low support)
  const svgBox = await P.locator('#secout .chartbox svg').boundingBox();
  await say('slopeHi');
  await R.moveXY(svgBox.x + svgBox.width * 0.88, svgBox.y + svgBox.height * 0.47, 24);
  await hold();
  await say('slopeLo');
  await R.moveXY(svgBox.x + svgBox.width * 0.88, svgBox.y + svgBox.height * 0.16, 24);
  await hold(); await R.unhighlight(); await R.hideCaption(200);
  // bootstrapping 5000 (the wait is cut)
  await runMenu('bootstrap');
  await R.click('#calcmenu [data-run=bootstrap]', { after: 500 });
  await hlNow('#rundlg input[name=samples]', 6);
  await say('boot');
  await R.moveTo('#rundlg input[name=samples]', { fx: 0.7, steps: 16 });
  await hold(); await R.unhighlight(); await R.hideCaption(150);
  await R.moveTo('#rundlg button[type=submit]', { steps: 14 });
  await R.click('#rundlg button[type=submit]', { after: 600 });
  await cutOn();
  await P.waitForSelector('#busy', { state: 'hidden', timeout: 600000 }); await R.wait(600);
  await section('b_path');
  await cutOff();
  await logSec('boot paths');
  { const r = await focusRow('Workload x Support -> Stress'); await say('bootSig'); await R.moveTo(r + ' td:nth-child(6)', { steps: 18 }); }
  await hold(); await R.unhighlight(); await R.hideCaption(150);
  await section('b_specific');
  await logSec('boot specific');
  { const r = await focusRow('Workload -> Stress -> Wellbeing'); await say('indirect'); await R.moveTo(r + ' td:nth-child(2)', { steps: 18 }); }
  await hold(); await R.unhighlight(); await R.hideCaption(150);
  await section('b_path');
  { const r = await focusRow('Workload -> Wellbeing'); await say('direct'); await R.moveTo(r + ' td:nth-child(6)', { steps: 18 }); }
  await hold();
  await say('full');
  await hold(); await R.unhighlight();
  await quiet();

  // ------------------------------------------------------------------ demo 2: PROCESS
  await step('2/2 · PROCESS');
  await say('pick2');
  await R.click('.tabs [data-view=help]', { after: 500 });
  await R.click('.secnav [data-help=examples]', { after: 500 });
  await R.click('#helpout [data-help="ex:training"]', { after: 600 });
  await into('#helpout [data-exload=training]', 'center');
  await hlNow('#helpout [data-exload=training]', 6);
  await hold(); await R.unhighlight();
  await R.click('#helpout [data-exload=training]', { after: 900 });
  await R.hideCaption(150);
  // Calculate ▸ PROCESS (Hayes) ▸ models 1–92: the menu fills the left of the screen, the caption sits at the right
  await capAt('side');
  await R.click('#calcbtn', { after: 400 });
  await P.evaluate(() => { const b = document.querySelector('#calcmenu [data-run=hayes]'); let s = b.previousElementSibling; while (s && s.tagName !== 'H5') s = s.previousElementSibling; if (s) s.setAttribute('data-vogrp', '1'); });
  await hlNow('#calcmenu [data-vogrp]', 4);
  await say('menu1');
  await R.moveTo('#calcmenu [data-vogrp]', { steps: 22 });
  await hold();
  await hlNow('#calcmenu [data-run=hayes]', 4);
  await say('menu2');
  await R.moveTo('#calcmenu [data-run=hayes]', { steps: 14 });
  await hold(); await R.unhighlight();
  await R.click('#calcmenu [data-run=hayes]', { after: 700 });
  await R.hideCaption(150); await capAt('bottom');
  // model 4
  await hlNow('#rundlg select[name=hModel]', 6);
  await say('m4');
  await choose('hModel', '4');
  await hold(); await R.unhighlight();
  await say('roles');
  await choose('hX', 'training_hours');
  await choose('hY', 'performance');
  await choose('hM', ['motivation']);
  await hold();
  await P.evaluate(() => document.querySelector('#rundlg .hy-preview').scrollIntoView({ block: 'start', behavior: 'smooth' })); await R.wait(700);
  await hlNow('#rundlg .hy-preview', 6);
  await say('preview');
  await R.moveTo('#hayesPreview .formula', { steps: 18 });
  await hold(); await R.unhighlight();
  await P.evaluate(() => document.querySelector('#rundlg input[name=hBoot]').scrollIntoView({ block: 'center', behavior: 'smooth' })); await R.wait(700);
  await hlNow('#rundlg input[name=hBoot]', 6);
  await say('bootP');
  await R.moveTo('#rundlg input[name=hBoot]', { fx: 0.7, steps: 16 }); await R.wait(1000);
  await R.moveTo('#rundlg input[name=seed]', { fx: 0.7, steps: 12 });
  await hold(); await R.unhighlight(); await R.hideCaption(150);
  await P.evaluate(() => document.querySelector('#rundlg button[type=submit]').scrollIntoView({ block: 'end', behavior: 'smooth' })); await R.wait(500);
  await R.click('#rundlg button[type=submit]', { after: 300 });
  await P.waitForSelector('#busy', { state: 'hidden', timeout: 300000 }); await R.wait(700);
  // three decimals for the PROCESS tables (Tables & figures; APA 7 is the default style)
  await hlNow('#secout [data-act=tstyle]', 6);
  await say('decimals');
  await R.click('#secout [data-act=tstyle]', { after: 700 });
  await R.unhighlight();
  await P.evaluate(() => document.querySelector('#tsdlg select[data-ts=dec]').scrollIntoView({ block: 'center', behavior: 'smooth' })); await R.wait(600);
  await R.moveTo('#tsdlg select[data-ts=dec]', { steps: 18 });
  await P.selectOption('#tsdlg select[data-ts=dec]', '3'); await R.wait(500);
  await hold();
  await P.evaluate(() => document.querySelector('#tsdlg .presets').scrollIntoView({ block: 'center', behavior: 'smooth' })); await R.wait(500);
  await hlNow('#tsdlg .presets', 6);
  await say('apa');
  await R.moveTo('#tsdlg [data-tspreset=apa]', { steps: 16 });
  await hold(); await R.unhighlight(); await R.hideCaption(150);
  await R.click('#tsdlg button[type=submit]', { after: 600 });
  await section('hy_eqs');
  await logSec('model 4 equations');
  { const ra = await focusRow('training_hours', 0); await say('paths4'); await R.moveTo(ra + ' td:nth-child(2)', { steps: 16 }); }
  await R.wait(R.voiced ? 3200 : 1200);
  { const rb = await focusRow('motivation', 0); await R.moveTo(rb + ' td:nth-child(2)', { steps: 16 }); }
  await hold(); await R.unhighlight(); await R.hideCaption(150);
  await section('hy_effects');
  await logSec('model 4 effects');
  { const r = await focusRow('training_hours → motivation → performance'); await say('ind4'); await R.moveTo(r + ' td:nth-child(2)', { steps: 16 }); await R.wait(R.voiced ? 3500 : 1200); await R.moveTo(r + ' td:nth-child(4)', { steps: 14 }); }
  await hold();
  { const r = await focusRow('training_hours → performance', 0); await say('dir4'); await R.moveTo(r + ' td:nth-child(2)', { steps: 16 }); }
  await hold();
  { const r = await focusRow('training_hours → performance', 1); await say('share4'); await R.moveTo(r + ' td:nth-child(2)', { steps: 16 }); }
  await hold(); await R.unhighlight(); await R.hideCaption(150);
  // model 7: W = supervisor support, probe at the mean and ±1 SD
  await runMenu('hayes');
  await R.click('#calcmenu [data-run=hayes]', { after: 700 });
  await hlNow('#rundlg select[name=hModel]', 6);
  await say('m7');
  await choose('hModel', '7');
  for (const [n, v] of [['hX', 'training_hours'], ['hY', 'performance']]) if (await P.inputValue(`#rundlg select[name=${n}]`) !== v) await P.selectOption(`#rundlg select[name=${n}]`, v);
  if (!(await P.evaluate(() => [...document.querySelector('#rundlg select[name=hM]').selectedOptions].map(o => o.value).join() === 'motivation'))) await P.selectOption('#rundlg select[name=hM]', ['motivation']);
  await P.evaluate(() => document.querySelector('#rundlg .hy-preview').scrollIntoView({ block: 'start', behavior: 'smooth' })); await R.wait(700);
  await hlNow('#rundlg .hy-preview', 6);
  await R.moveTo('#hayesPreview .formula', { steps: 18 });
  await hold(); await R.unhighlight();
  await P.evaluate(() => document.querySelector('#rundlg select[name=hW]').scrollIntoView({ block: 'center', behavior: 'smooth' })); await R.wait(600);
  await hlNow('#rundlg select[name=hW]', 6);
  await say('w7');
  await choose('hW', 'supervisor_support');
  await hold(); await R.unhighlight();
  await P.evaluate(() => document.querySelector('#rundlg select[name=hProbe]').scrollIntoView({ block: 'center', behavior: 'smooth' })); await R.wait(600);
  await hlNow('#rundlg select[name=hProbe]', 6);
  await say('probe');
  await R.moveTo('#rundlg select[name=hProbe]', { steps: 16 });
  await R.wait(R.voiced ? 2500 : 800);
  await P.selectOption('#rundlg select[name=hProbe]', 'moments'); await R.wait(400);
  await hold(); await R.unhighlight(); await R.hideCaption(150);
  await P.evaluate(() => document.querySelector('#rundlg button[type=submit]').scrollIntoView({ block: 'end', behavior: 'smooth' })); await R.wait(500);
  await R.click('#rundlg button[type=submit]', { after: 300 });
  await P.waitForSelector('#busy', { state: 'hidden', timeout: 300000 }); await R.wait(700);
  await section('hy_eqs');
  await logSec('model 7 equations');
  { const r = await focusRow('training_hours × supervisor_support', 0); await say('int7'); await R.moveTo(r + ' td:nth-child(2)', { steps: 16 }); }
  await hold();
  { const r = await focusRow('training_hours × supervisor_support', 1); await say('dr2'); await R.moveTo(r + ' td:nth-child(2)', { steps: 16 }); }
  await hold(); await R.unhighlight(); await R.hideCaption(150);
  await section('hy_effects');
  await logSec('model 7 effects');
  { const r = await focusRow('training_hours → motivation → performance', 0); await say('low7'); await R.moveTo(r + ' td:nth-child(3)', { steps: 16 }); }
  await hold();
  { const r1 = await markRow('training_hours → motivation → performance', 1); await hlNow(r1, 3); await say('midHi7'); await R.moveTo(r1 + ' td:nth-child(3)', { steps: 14 }); await R.wait(R.voiced ? 2200 : 900); const r2 = await markRow('training_hours → motivation → performance', 2); await hlNow(r2, 3); await R.moveTo(r2 + ' td:nth-child(3)', { steps: 14 }); }
  await hold();
  { const r = await focusRow('مؤشر الوساطة المعدَّلة', 0); await say('imm'); await R.moveTo(r + ' td:nth-child(4)', { steps: 16 }); }
  await hold(); await R.unhighlight();
  await say('concl');
  await hold();
  await quiet();

  // ------------------------------------------------------------------ close: the «!» popover and «نسخ»
  await step('');
  await P.evaluate(() => document.getElementById('secout').scrollTo({ top: 0, behavior: 'smooth' })); await R.wait(600);
  await section('hy_model');
  const ib = '#secout .infobtn';
  await hlNow(ib, 8);
  await capAt('side');
  await say('info');
  await R.click(ib, { after: 700 });
  await R.unhighlight();
  await R.moveTo('#infopop .origin', { steps: 18 }); await R.wait(1200);
  await R.moveTo('#infopop .formula', { steps: 16 });
  await hold();
  await R.click('#infopop [data-act=infoclose]', { after: 400 });
  await R.hideCaption(150); await capAt('bottom');
  // «نسخ» of the first table: its toast (hidden by rec.js during recording) is shown for this shot
  await P.addStyleTag({ content: 'body #toasts { display: flex !important; }' });
  await P.evaluate(() => { const t = document.getElementById('toasts'); if (t) t.innerHTML = ''; });
  await section('hy_effects');
  await P.evaluate(() => { const tabs = [...document.querySelectorAll('#secout table')], k = tabs.findIndex(t => t.innerText.includes('supervisor_support')); const b = document.querySelectorAll('#secout [data-copy]')[Math.max(0, k)]; if (b) b.setAttribute('data-vocopy', '1'); });
  await capAt('top');
  const cp = '#secout [data-vocopy]';
  await hlNow(cp, 6);
  await say('copy');
  await R.click(cp, { after: 400 });
  await hold(); await R.unhighlight();
  await quiet(); await capAt('bottom');

  // ------------------------------------------------------------------ end card
  await card(`<img class="anim" src="assets/logo.svg"><h1 class="anim">BabPls</h1><h2 class="anim">جرّبه الآن على بياناتك</h2><div class="pills anim"><span>مجاني ومفتوح المصدر (MIT)</span><span>يعمل في المتصفح</span><span>ويندوز وماك ولينكس</span></div><div class="url anim">https://motqenacademy-droid.github.io/babpls/</div>`, 4200, C.end);
  cardSubs[cardSubs.length - 1].text = C.end + '\nhttps://motqenacademy-droid.github.io/babpls/';

  const res = await R.finish();
  if (LOG) fs.writeFileSync(LOG, logs.join('\n\n'));

  // post: drop the cut frames (magenta marker) and re-anchor the subtitles; the title cards' lines join the .srt
  const raw = execFileSync('ffmpeg', ['-loglevel', 'error', '-i', OUT, '-vf', `crop=4:4:2:${rec.H - 6},format=rgb24`, '-f', 'rawvideo', '-'], { maxBuffer: 1 << 28 });
  const NF = raw.length / 48, marked = [];
  for (let n = 0; n < NF; n++) { let r = 0, g = 0, b = 0; for (let k = 0; k < 16; k++) { r += raw[n * 48 + k * 3]; g += raw[n * 48 + k * 3 + 1]; b += raw[n * 48 + k * 3 + 2]; } marked.push(r / 16 > 180 && g / 16 < 90 && b / 16 > 180); }
  const runs = [];
  marked.forEach((m, n) => { if (m && (n === 0 || !marked[n - 1])) runs.push([n, n]); else if (m) runs[runs.length - 1][1] = n; });
  for (let i = runs.length - 1; i > 0; i--) if (runs[i][0] - runs[i - 1][1] < 20) { runs[i - 1][1] = runs[i][1]; runs.splice(i, 1); }
  if (runs.length !== cuts.length) console.error(`warning: ${runs.length} marked runs for ${cuts.length} cuts`);
  const srtFile = OUT.replace(/\.mp4$/, '.srt');
  const parseT = s => { const m = s.match(/(\d+):(\d+):(\d+),(\d+)/); return +m[1] * 3600 + +m[2] * 60 + +m[3] + +m[4] / 1000; };
  const subs = fs.readFileSync(srtFile, 'utf8').trim().split(/\n\s*\n/).filter(Boolean).map(b => { const L = b.split('\n'); const [a, z] = L[1].split(' --> '); return { start: parseT(a), end: parseT(z), text: L.slice(2).join('\n') }; });
  const all = subs.concat(cardSubs).sort((a, b) => a.start - b.start);
  const map = t => { let out = t, removed = 0; cuts.forEach(([a, b], i) => { const r = runs[i]; if (!r) return; const fa = r[0] / 30, fb = (r[1] + 1) / 30; removed += fb - fa; if (t >= a) out = Math.max(fb, fb + (t - b)) - removed; }); return Math.max(0, out); };
  const ts = v => { const ms = Math.max(0, Math.round(v * 1000)); return new Date(ms).toISOString().slice(11, 23).replace('.', ','); };
  const shifted = all.map(s => ({ start: map(s.start), end: map(s.end), text: s.text })).filter(s => s.end - s.start > 0.3);
  const rlm = v => v.split('\n').map(l => '‏' + l).join('\n');
  fs.writeFileSync(srtFile, shifted.map((c, i) => `${i + 1}\n${ts(c.start)} --> ${ts(c.end)}\n${rlm(c.text)}\n`).join('\n'));
  if (runs.length) {
    const tmp = OUT.replace(/\.mp4$/, '.cut.mp4'), sel = runs.map(([a, b]) => `between(n,${a},${b})`).join('+');
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', OUT, '-vf', `select='not(${sel})',setpts=N/FRAME_RATE/TB`, '-r', '30', '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', tmp]);
    fs.renameSync(tmp, OUT);
  }
  const dur = +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', OUT]).toString().trim();
  console.log(JSON.stringify({ out: OUT, seconds: dur, recorded: res.seconds, cuts, runs, errors: res.errors }));
})().catch(e => { console.error(e); process.exit(1); });
