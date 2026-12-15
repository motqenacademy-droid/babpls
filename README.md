# BabPls

<img src="assets/logo.svg" alt="BabPls" width="96" align="right">

**برنامج مجاني مفتوح المصدر (MIT) لنمذجة المعادلات الهيكلية بالمربعات الصغرى الجزئية (PLS-SEM)، يعمل في المتصفح بلا تثبيت ولا خادم، وبياناتك لا تغادر جهازك.**
واجهته بالعربية والإنجليزية، وفيه تحليلات PLS-SEM الشائعة ورسوماتها.

> BabPls مشروع مستقل، لا صلة له بشركة SmartPLS GmbH ولا ببرنامجها. الاسم «SmartPLS» يُذكر هنا للمقارنة فقط.

[English below ↓](#english)

## التشغيل

- **على الإنترنت مباشرة:** https://motqenacademy-droid.github.io/babpls/

- **أبسط طريقة:** افتح `index.html` في المتصفح مباشرة. كل شيء يعمل، لكن بعض المتصفحات تمنع «العامل الخلفي» (Web Worker) لملفات `file://`، فتُحسب التحليلات في الصفحة نفسها وقد تتجمّد الواجهة لحظات في الإقلاع الذاتي الطويل.
- **الطريقة الموصى بها:** خادم محلي، فتُحسب التحليلات الثقيلة في الخلفية مع شريط تقدّم وزرّ إلغاء:
  ```bash
  python3 -m http.server 8765
  ```
  ثم افتح <http://127.0.0.1:8765>.
- للنشر على استضافة أخرى: ارفع المستودع كما هو إلى أي استضافة ملفات ثابتة (GitHub Pages أو Netlify أو Cloudflare Pages…). لا يحتاج بناءً ولا مكتبات.

**تصميم: د. أحمد يوسف** · [تنزيل تطبيق سطح المكتب (Windows / macOS / Linux)](https://github.com/motqenacademy-droid/babpls/releases/latest)

<a id="download"></a>
## Download · التنزيل

- **Install from the website (recommended, no security warnings):** open <https://motqenacademy-droid.github.io/babpls/> in Edge or Chrome and click *Install app*.
- **Desktop programs:** [latest release](https://github.com/motqenacademy-droid/babpls/releases/latest). Windows installer and portable EXE, macOS DMG (Apple silicon and Intel), Linux AppImage.
- **Code signing:** the downloadable Windows programs are currently **not code-signed**, so Windows may show a SmartScreen notice (*More info → Run anyway*). macOS builds are ad-hoc signed. The installable web app above needs no signing and shows no warning. See the **[Code signing policy](CODE_SIGNING_POLICY.md)** and the **[Privacy policy](PRIVACY.md)**.

## التثبيت دون تحذيرات أمنية

افتح الموقع في Edge أو Chrome واضغط **⤓ ثبّت التطبيق**: يصبح BabPls تطبيقاً على سطح المكتب يعمل دون إنترنت، بلا ملفات تنفيذية ولا تحذيرات SmartScreen أو Gatekeeper. أما البرامج القابلة للتنزيل فتُوقَّع تلقائياً بمجرد إضافة حساب توقيع إلى المستودع؛ الخطوات في [`SIGNING.md`](SIGNING.md).

## الجديد في 0.5: تغطية كل مزايا SmartPLS 4 Enterprise البرمجية

- **CB-SEM متعدد المجموعات** مع بنية المتوسطات وثبات القياس (التكويني والتشبعات والتقاطعات) وفروق المتوسطات الكامنة واختبار Δχ² لكل مسار؛ و**التعديل في CB-SEM**؛ و**المقارنة بين نماذج CB-SEM**.
- **التحليل التوكيدي للمركّبات (CCA)** مع اختبار المطابقة التامة بالإقلاع (HI95 وHI99)، و**GoF**، و**العلاقات غير الخطية** (الأثر التربيعي)، و**المقارنة بين النماذج واختيار النموذج الموجَّه بالتنبؤ** (أوزان BIC)، و**MGA والتباديل المتّسقان** (PLSc).
- **عدة نماذج في المشروع**، و**مقارنة التقارير جنباً إلى جنب**، و**حفظ التقارير في ملف المشروع**، و**إنشاء بيانات جديدة من النتائج** (الدرجات الكامنة والقطاعات).
- **استيراد مصفوفة تغاير/ارتباط** (تقديرات مطابقة تماماً للبيانات الأصلية)، و**تعريف مجموعات البيانات**، و**الإقلاع الذاتي في الانحدار**.
- جدول مقارنة كامل بمزايا SmartPLS 4 Enterprise في «الدليل والمصادر».

## الجديد في 0.4

- **GSCA** مع FIT وAFIT وGFI وSRMR والإقلاع الذاتي، و**الانحدار اللوجستي** (مطابق لـ statsmodels حتى 10⁻⁶) مع نسب الأرجحية وROC وHosmer-Lemeshow، و**CVPAT** لاختبار القدرة التنبؤية.
- **MGA** باختبارات PLS-MGA (Henseler) والمعلمي وWelch-Satterthwaite إلى جانب التباديل وMICOM.
- **CB-SEM** بالإقلاع الذاتي و**مؤشرات التعديل** (MI وEPC).
- استيراد **Excel (.xlsx)** و**SPSS (.sav)**، وتصدير **كل النتائج إلى Excel** دفعة واحدة.
- **كتابة النتائج بأسلوب APA** بالعربية والإنجليزية آلياً، و**قائمة تقييم** وفق Hair وآخرين (2019)، و**تخطيط حجم العينة** (Kock وHadaya، 2018).
- صفحة مقارنة بأساليب SmartPLS 4 في دليل البرنامج.

## الجديد في 0.3

- **CB-SEM** بالإمكان الأعظم (تحليل عاملي توكيدي ونموذج هيكلي) مع χ² وCFI وTLI وRMSEA وفترتها وSRMR وGFI وAIC/BIC والحل المعياري؛ مطابق لحزمة semopy (التقديرات حتى 10⁻³، والأخطاء المعيارية حتى 1%).
- **FIMIX-PLS** و**POS** للتجزئة وكشف التباين غير المشاهد، و**CTA-PLS** لاختبار القياس الانعكاسي، و**الكوبولا الغاوسية** لاختبار الداخلية، و**PROCESS** (النماذج 1 و4 و6 و7 و14)، و**PLS الموزونة**.
- **تطبيق سطح مكتب** يعمل دون إنترنت: مثبِّت Windows وملف EXE محمول، وDMG لـ macOS، وAppImage لـ Linux، يُبنى ويُختبر آلياً على أنظمة GitHub مع كل إصدار.
- شعار جديد (باب بقوس عربي يُفتح على نموذج مسارات، منذ 0.8.0)، وصفحة «عن البرنامج» بنبذة عن المصمم والاستشهاد باسمه.

## الجديد في 0.2

- **المظهر:** قوالب جاهزة (كلاسيكي، أسود وأبيض للمجلات، باستيل، غابة، تباين عالٍ، صناديق)، وتحكّم كامل في الخطوط والألوان والأشكال (بيضاوي/مستطيل/مدوّر) والأحجام وأنماط الأسهم، لكل الرسم أو لعنصر واحد، ولوحات ألوان للرسوم البيانية منها لوحة ملائمة لعمى الألوان وأخرى رمادية، وتصدير النموذج SVG أو PNG بدقة عالية.
- **الدليل والمصادر:** دليل مستخدم كامل بالعربية والإنجليزية، وصفحة «المنهجيات» فيها صيغة كل إحصاءة ومصادرها (45 مرجعاً بصيغة APA)، وزرّ 📖 بجانب كل جدول نتائج يفتح صيغته ومصدره، وصفحة «عن البرنامج» مع طريقة الاستشهاد به.

## خطوات العمل

1. **البيانات:** حرّر البيانات في «عرض البيانات» و«عرض المتغيرات» (الأنواع ومستويات القياس وتسميات القيم والقيم المفقودة) وحوّلها من قائمة «تحويل» (حساب متغير، إعادة الترميز، عكس البنود، الدرجات المعيارية، الرتب، التقسيم إلى فئات، المتغيرات الوهمية، إحلال المفقود، Box–Cox، المتطرف، الدمج)، أو استورد ملف CSV (الصف الأول أسماء المتغيرات؛ الفاصل `,` أو `;` أو Tab؛ الفاصلة العشرية `,` مقبولة؛ الخلايا الفارغة و`NA` و`-99` تُعدّ مفقودة؛ الأعمدة النصية تُعدّ فئوية للمقارنة بين المجموعات). تظهر الإحصاءات الوصفية ومصفوفة الارتباط وتوزيع كل متغير.
2. **النموذج:** أداة «متغير كامن» ثم انقر على اللوحة، واسحب المؤشرات من القائمة إليه (أو إلى مساحة فارغة فيُنشأ متغير باسم بادئتها)، أو زرّ «أنشئ المتغيرات الكامنة من بادئات الأسماء» لأسماء مثل `sat_1, sat_2`. أداة «مسار»: انقر المصدر ثم الهدف. اختر لكل متغير: انعكاسي (Mode A) أو تكويني (Mode B). للتعديل (Moderation) حدّد مساراً ثم «أضف أثراً معدِّلاً». تراجع/إعادة (Ctrl+Z / Ctrl+Y)، ترتيب تلقائي، تكبير، تصدير صورة SVG.
3. **احسب:** من قائمة «احسب». تظهر القيم على النموذج نفسه (معاملات المسار و p في الإقلاع الذاتي، وR² داخل المتغيرات، والتشبعات على الأسهم).
4. **النتائج:** كل جدول يُنزَّل CSV أو يُنسخ للصقه في Excel، وكل رسم يُنزَّل SVG أو PNG، والتقرير كاملاً HTML (يُطبع PDF من المتصفح).
5. **الحفظ:** يُحفظ المشروع تلقائياً في المتصفح، و«حفظ» ينزّل ملف `.babpls.json` فيه البيانات والنموذج معاً.

## التحليلات المتاحة

| التحليل | ما يُحسب |
|---|---|
| **خوارزمية PLS-SEM** (مخطط المسار/العامل/المركزي) | الأوزان والتشبعات الخارجية، معاملات المسار، الآثار الكلية وغير المباشرة (الكلية والمحددة)، R² وR² المعدَّل، f²، ارتباطات المتغيرات الكامنة ودرجاتها |
| **معايير الجودة** | ألفا كرونباخ، ρA (Dijkstra-Henseler)، ρc (الثبات المركب)، AVE، فورنل-لاركر، HTMT، التشبعات المتقاطعة، VIF للقياس وللنموذج الهيكلي، SRMR وd_ULS وd_G وChi² وNFI (المشبَع والمقدَّر)، AIC وBIC وHQ |
| **PLS المتّسقة (PLSc)** | تصحيح المتغيرات الانعكاسية من خطأ القياس |
| **الإقلاع الذاتي** | الانحراف المعياري وT وp (طرف أو طرفان) وفترات الثقة المئينية أو BCa لكل المعلمات أعلاه، مع مدرّج توزيع كل معلمة ومخطط فترات الثقة |
| **الطيّ الأعمى** | Q² (الإطناب المتحقق منه تقاطعياً) وQ² الاشتراكيات |
| **PLSpredict** | Q²predict وRMSE وMAE لكل مؤشر مقارنةً بمعيار الانحدار الخطي (LM)، وتوزيعات الأخطاء |
| **IPMA** | خريطة الأهمية والأداء للمتغيرات والمؤشرات |
| **MGA + MICOM** | اختبار التباديل للفروق بين مجموعتين، وثبات التركيب والمتوسطات والتباينات |
| **التعديل (Moderation)** | طريقة المرحلتين، مع تحليل الميول البسيطة |
| **NCA** | حجم أثر الضرورة d بخط السقف CE-FDH، واختبار التباديل، وجداول الاختناق |
| **الانحدار (OLS)** | المعاملات المعيارية وغير المعيارية والأخطاء المعيارية وt وp وVIF وR² وF ومخطط البواقي |
| **النماذج الهرمية** | بطريقة «المؤشرات المكرّرة»: أسند المؤشرات نفسها إلى المتغير الأعلى رتبة |

### متاح أيضاً منذ 0.3

| التحليل | ما يُحسب |
|---|---|
| **CB-SEM** | الإمكان الأعظم، الأخطاء المعيارية من مصفوفة المعلومات المتوقعة، χ² وCFI وTLI وRMSEA (فترة 90%) وSRMR وGFI وAGFI وNFI وAIC وBIC، الحل المعياري الكامل، الثبات المركب وAVE، ارتباطات البواقي |
| **FIMIX-PLS** | خوارزمية EM على درجات المتغيرات، معايير AIC وAIC3 وAIC4 وBIC وCAIC وHQ وMDL5 وEN، معاملات كل قطاع وانتماء الحالات |
| **POS** | تجزئة موجَّهة بالتنبؤ تعظّم التباين المفسَّر (صيغة مبسّطة قائمة على المسافة) |
| **CTA-PLS** | الرباعيات غير المكرّرة وفترات الإقلاع المصحَّحة للتحيّز بتصحيح Bonferroni |
| **الكوبولا الغاوسية** | حدود الكوبولا لكل متغير مستقل منفرداً ومجتمعاً مع الإقلاع الذاتي واختبار عدم الطبيعية |
| **PROCESS** | النماذج 1 و4 و6 و7 و14 على متغيرات مشاهدة أو درجات كامنة، مع الآثار المشروطة ومؤشر الوساطة المعدَّلة |
| **PLS الموزونة** | أوزان المعاينة في PLS-SEM وPLSc والإقلاع الذاتي |

### خارطة الطريق

CB-SEM للبيانات الترتيبية (WLSMV)، وPOS بإجراء Becker وآخرين الكامل، والإقلاع الذاتي في الانحدار اللوجستي، وREBUS-PLS، وتوقيع تطبيقات سطح المكتب رقمياً. المساهمات مرحّب بها.

## الدقة والتحقق

- خوارزمية PLS-SEM تطابق تنفيذاً مستقلاً بـNumPy (`tools/reference_pls.py`) حتى 10⁻⁶ في الأوزان والتشبعات والمسارات وR²، بمخططات المسار والعامل والمركزي وبـMode B (`tests/fixtures/reference.json`).
- الاختبارات تتحقق كذلك من صيغ الثبات وHTMT وتحليل الآثار ودوال التوزيع وتكرار الإقلاع الذاتي ببذرة ثابتة وPLSc والتعديل وسائر التحليلات.
- معايير الإيقاف: 10⁻⁷ على تغيّر الأوزان، و3000 تكرار على الأكثر، والأوزان الابتدائية 1 (كالمعتاد في برامج PLS-SEM).
- قد تختلف أرقام قليلة اختلافاً طفيفاً عن برامج أخرى حيث تتعدد التعاريف: HTMT يستعمل القيم المطلقة للارتباطات، وp في الإقلاع الذاتي من توزيع t بدرجات حرية (عدد العينات − 1)، وQ² في الطيّ الأعمى بإحلال المتوسط.

## للمطوّرين

```bash
npm test                      # اختبارات المحرّك والتحليلات المتقدمة والترجمة والدليل (Node 18+، بلا تبعيات)
cd desktop && npm ci && npm run smoke   # اختبار تطبيق سطح المكتب
cd desktop && npm run dist    # بناء المثبِّت لنظامك
node tests/browser_smoke.js   # اختياري: يحتاج Playwright وخادماً على 8765
node tools/make_example.js    # يعيد توليد بيانات المثال
node tools/make_examples.js   # يعيد توليد بيانات معرض الأمثلة
python3 tools/reference_pls.py > tests/fixtures/reference.json   # يحتاج numpy
python3 tools/reference_cbsem.py > tests/fixtures/semopy.json     # يحتاج semopy
python3 tools/reference_logit.py > tests/fixtures/logit.json      # يحتاج statsmodels
python3 tools/make_io_fixtures.py                                 # ملفات Excel وSPSS للاختبار
```

| الملف | المسؤولية |
|---|---|
| `js/advanced.js` | CB-SEM (مع الإقلاع ومؤشرات التعديل) وFIMIX-PLS وPOS وCTA-PLS والكوبولا وPROCESS |
| `js/advanced2.js` | GSCA والانحدار اللوجستي وCVPAT واختبارات MGA بالإقلاع وتخطيط حجم العينة |
| `js/io.js` | قراءة Excel وSPSS وكتابة Excel دون مكتبات |
| `js/advanced3.js` | CB-SEM متعدد المجموعات وثبات القياس، والتعديل في CB-SEM، والمقارنة بين النماذج، ومدخلات مصفوفة التغاير |
| `js/docs.js` | الدليل والمنهجيات والمراجع وصفحة «عن البرنامج» |
| `desktop/` | تطبيق سطح المكتب (Electron)؛ يُبنى بـ `.github/workflows/desktop.yml` عند وسم `v*` |
| `js/engine.js` | كل الحسابات (يعمل في المتصفح وفي Node): قراءة CSV، PLS/PLSc، معايير الجودة، الإقلاع الذاتي، الطيّ الأعمى، PLSpredict، IPMA، MGA/MICOM، NCA، الانحدار |
| `js/worker.js` | يشغّل المحرّك في الخلفية |
| `js/editor.js` | لوحة رسم النموذج (SVG) |
| `js/charts.js` | الرسوم البيانية (SVG بلا مكتبات) |
| `js/app.js` | الواجهة: البيانات والنموذج والنتائج والتصدير |
| `js/data.js` | محرّك تحرير البيانات (يعمل في Node): خصائص المتغيرات، لغة التعبيرات الآمنة، إعادة الترميز والرتب والتقسيم إلى فئات والمتغيرات الوهمية وإحلال المفقود وكشف المتطرف والدمج |
| `js/dataview.js` | محرّر البيانات: عرض البيانات (جدول افتراضي سريع مع التراجع والنسخ واللصق)، وعرض المتغيرات، وقوائم التحرير والتحويل والتصدير |
| `js/examples.js` | معرض الأمثلة: دليل ثنائي اللغة لكل تحليل (البيانات في `js/example-data.js`) |
| `js/i18n.js` | نصوص الواجهة بالعربية والإنجليزية (كل مفتاح في اللغتين؛ يحرسه `tests/i18n.test.js`) |
| `examples/` | عشر مجموعات بيانات أمثلة ونماذجها: تسع مصطنعة تغطي كل التحليلات (رضا العملاء، التعديل والوساطة، PROCESS، البنى التكوينية وCTA والمرتبة العليا، FIMIX/POS، الكوبولا، اللوجستي، PLS الموزون وMGA، مصفوفة ارتباطات)، وواحدة حقيقية تربوية (`hsb2_students.csv`: 200 طالب من مسح High School and Beyond، للوساطة والتعديل بـPROCESS) |

بيانات الأمثلة **مولَّدة** من نماذج معروفة (`tools/make_example.js` و`tools/make_examples.js`)، ولكل منها دليل في «المساعدة ← الأمثلة» يشرح التشغيل والتفسير وما ينبغي أن يظهر (يتحقق منه `tests/examples.test.js`)، فلا قيود ترخيص عليها، وفيها متغير `gender` بفرق مقصود بين المجموعتين لتجربة MGA.

---

<a id="english"></a>
## English

**BabPls** is a free, open-source (MIT) PLS-SEM application that runs entirely in the browser — no installation, no server, your data never leave your machine. Arabic and English UI.

> BabPls is an independent project and is not affiliated with SmartPLS GmbH. "SmartPLS" is mentioned for comparison only.

**Online:** https://motqenacademy-droid.github.io/babpls/ · **Run it locally:** open `index.html`, or (recommended, enables background computation with progress/cancel) `python3 -m http.server 8765` and browse to <http://127.0.0.1:8765>. Every push to `main` runs the tests and redeploys GitHub Pages; any other static host works too.

**Designed by Dr. Ahmed Youssef.** **Desktop apps** (Windows installer and portable EXE, macOS DMG, Linux AppImage): [latest release](https://github.com/motqenacademy-droid/babpls/releases/latest).

**Install without security warnings:** open the website in Edge or Chrome and click *Install app* (offline-capable PWA). Downloadable programs are signed automatically once a signing account is configured; see [`SIGNING.md`](SIGNING.md).

**New in 0.5 — every software feature of SmartPLS 4 Enterprise:** multigroup CB-SEM with mean structure and measurement invariance (configural/metric/scalar), CB-SEM moderation and model comparison; confirmatory composite analysis with bootstrap exact-fit tests, GoF, nonlinear (quadratic) effects, model comparison and prediction-oriented model selection (BIC weights), consistent MGA/permutation; several models per project, side-by-side report comparison, reports saved in the project, new datasets from results; covariance-matrix input, data groups, regression bootstrapping. A row-by-row comparison with the Enterprise feature table is in the in-app guide.

**New in 0.4:** GSCA, logistic regression (matches statsmodels), CVPAT, PLS-MGA / parametric / Welch-Satterthwaite MGA tests, CB-SEM bootstrapping and modification indices, Excel/SPSS import, export of all results to Excel, automatic APA write-up and assessment checklist, sample-size planning, and a SmartPLS 4 coverage page.

**New in 0.3:** CB-SEM by maximum likelihood (validated against semopy), FIMIX-PLS, POS, CTA-PLS, Gaussian-copula endogeneity tests, PROCESS models 1/4/6/7/14, weighted PLS, offline desktop apps built and smoke-tested by CI, new logo, designer profile.

**New in 0.2:** appearance presets and full control of fonts, colours, shapes, sizes and arrow styles (whole diagram or single elements), chart palettes (incl. colour-blind safe and greyscale), high-resolution PNG/SVG model export; a bilingual user guide, a methods page with the formula and APA references for every statistic (45 sources), 📖 links from every results table, and an About page with citation info.

**Workflow:** import a CSV, Excel or SPSS file (or edit the data in the Data view / Variable view and transform it from the Transform menu) → draw constructs, drag indicators onto them (or auto-create constructs from name prefixes) → connect paths, choose reflective/formative, add moderating effects → *Calculate* → results are overlaid on the model and listed in report sections; every table exports to CSV/clipboard, every chart to SVG/PNG, and the whole report to HTML. Projects autosave in the browser and save/open as `.babpls.json` (data + model).

**Analyses:** PLS-SEM (path/factor/centroid weighting; loadings, weights, path coefficients, total/indirect/specific indirect effects, R², adjusted R², f², LV scores) · quality criteria (Cronbach's α, ρA, ρc, AVE, Fornell-Larcker, HTMT, cross-loadings, outer/inner VIF, SRMR, d_ULS, d_G, χ², NFI for saturated and estimated model, AIC/BIC/HQ) · consistent PLS (PLSc) · bootstrapping (percentile or BCa CIs, one/two-tailed, distribution histograms, CI plots) · blindfolding Q² · PLSpredict (Q²predict, RMSE, MAE vs LM benchmark) · IPMA (constructs and indicators) · MGA permutation test with MICOM steps 2–3 · two-stage moderation with simple-slope plots · NCA (CE-FDH, permutation test, bottleneck tables) · OLS regression · higher-order constructs via repeated indicators.

**Roadmap:** ordinal CB-SEM (WLSMV), the full Becker et al. POS procedure, logistic-regression bootstrapping, REBUS-PLS, code-signed desktop apps. Contributions welcome.

**Validation:** the PLS-SEM algorithm matches an independent NumPy implementation (`tools/reference_pls.py`) to 1e-6 for weights, loadings, paths and R² under path, factor and centroid schemes and Mode B. Tests (`npm test`) also cover reliability/HTMT formulas, effect decomposition, distribution functions, seeded bootstrap reproducibility, PLSc, moderation and every other analysis. HTMT uses absolute correlations; bootstrap p-values use the t-distribution with B−1 degrees of freedom.
