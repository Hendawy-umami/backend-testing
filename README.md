# backend-testing guide

**English** · [العربية](#دليل-backend-testing)

This skill makes Claude test the back end of any project: the APIs, business rules, database, permissions and background jobs. At the end it writes a Markdown file that explains the problems it found. It writes a problem down only after reproducing it and looking for its cause in the code.

It is for back ends only and doesn't test screens. You don't need to know the types of tests before you use it.

## Quick start

1. Open a terminal in the project's folder and run this. If it asks to install `skills`, type y.

   ```bash
   npx skills add Hendawy-umami/backend-testing -a claude-code -a cursor --copy -y
   ```

2. Commit the new files, so that everyone who pulls the project gets the skill.
3. Open a new Claude Code session in the project and type:

   ```text
   /backend-testing Certificate
   ```

## How to use it

Type `/` and the first letters of its name, then pick it from the list:

<img src="assets/slash-command.png" alt="Claude Code shows /backend-testing in the list of slash commands while you type" width="560">

After the name, write what you want tested:

| You type | What it tests |
|---|---|
| `/backend-testing the whole project` | Every feature, starting with the riskiest |
| `/backend-testing Certificate` | That one feature |
| `/backend-testing my current changes` | What you changed, and what depends on it |
| `/backend-testing` | Asks you first: the whole project, a feature, or your changes? |

A large project doesn't finish in one run. It tells you which features it takes this time, and the report shows what was checked and what wasn't, so the next run can continue from there.

You can also ask for:

| Request | What it does |
|---|---|
| What isn't covered by tests? | Gives you the most important gaps, five at most, ordered by risk |
| Write tests for the fee calculation | Writes the normal cases, the limits and the refusals, and shows that each test catches the mistake |
| Are the problems in the last report fixed? | Runs each problem's command again, and writes which are fixed and which are still there |
| Can we deploy? | Answers ready, not ready and why, or can't tell yet |
| Run the tests on every pull request | Suggests a CI step, and waits for your yes before adding it |

## What happens, step by step

1. **It gets to know the project.** It reads the project's notes and finds the stack, the features and the existing tests. This step only reads.
2. **It sets the scope.** The whole project, a feature or a change. Then it picks the types of tests by risk.
3. **It checks where things point.** Before any request that reaches a server or a database, it finds out where the data will really go.
4. **It runs and writes.** It runs the existing tests, then writes the missing ones in the project's own style.
5. **It confirms every problem.** See the next section.
6. **It writes the report and checks it.** A new Markdown file, then a short summary in the chat.

## How do we know the problems are real?

A failing test, or code that looks wrong, is only a suspicion. It goes in the report as a problem only after these questions:

| Question | If the answer is no |
|---|---|
| Does it happen again? It is repeated at least twice | It isn't written as a problem |
| Is the rule written in a document, in the code or in your request? | It becomes a question for the team |
| Is the test itself right, and not out of date? | It goes under "Failed, but not a product problem" |
| Is the environment right? Settings, migrations, running services | The same section |
| Can a user really reach it? | It is left out |
| Is the cause known in the code? | It is written, with a note that the cause isn't known yet |

Then a small tool compares the report with the real code: does every file and line exist, does the quoted code match, does every problem have its evidence? Last, Claude runs each problem's command once more before handing over.

Nothing can guarantee 100%. That is why every problem comes with the command that repeats it, so you can check it yourself.

## What is in the report?

The file is saved inside the project, in the `test-reports` folder, with a name like `2026-12-23-refunds.md`. It is written in the language you use with Claude, and it isn't committed for you. It has:

- The summary: scope, environment, number of problems, and how many tests passed and failed.
- The confirmed problems, the most serious first.
- Questions for the team, where a rule isn't written anywhere.
- What failed without being a product problem, and what wasn't tested and why.
- The new tests, and the commands that ran.

This is what one problem looks like, from a demo project:

> **Problem 1: A candidate gets a refund after the exam has started**
>
> **Seriousness:** High, because money goes back to someone who isn't entitled to it.
>
> **What happens:** The exam started at 10:00. The candidate asked for a refund at 11:00 on the same day, and it was accepted.
>
> **Expected:** The request is refused with 409.
>
> **Where the rule is written:** `docs/rules.md:6`
>
> **Cause:** In `app/refunds/policy.py:5`, the condition compares only the day and ignores the time.
>
> **Suggested fix:** Compare the full time instead of the date.
>
> **Repeated:** 3 of 3

Right after it come the code that causes it, the command that repeats it, and the output.

## What it won't do without your yes

- Commit or push.
- Change data in a shared environment such as staging. In production it does no more than read, and only if you asked for it.
- Add a library, a config file or a CI step.
- Fix product code when you only asked for a test.

And some things it never does:

- Run a load test on an environment other people use.
- Delete or loosen a failing test to make the result green.
- Say "passed" about something it didn't run.

**Note:** these are instructions that Claude follows, not a technical lock. The real protection is access, so don't leave production sign-in details where it can reach them.

## All tests passing isn't enough

Many test projects switch parts of the system off. In the ABP template, for example, permission checks are off, transactions don't roll back, background jobs don't run, and the database is SQLite instead of SQL Server. So every test can pass while the permissions are broken. The skill finds what is switched off, and tests it another way or lists it under "Not tested".

## Types of tests

| Type | The question it answers | When we need it |
|---|---|---|
| Static checks | Is the code sound before it even runs? | With every change |
| Unit | Does one rule or function give the right result on its own? | For every rule or calculation |
| Integration | Does the code work with a real database? | When a query or a table changes |
| API | Does the endpoint answer correctly, and refuse what it should refuse? | When an endpoint changes |
| Contract | Is the shape of the data still what the web and mobile apps expect? | When the shape of the API changes |
| API scenario | Does the whole operation finish across several requests? | Only for the most important operations |
| Smoke | Do the basics work after a deploy? | After every deploy |
| Regression | Did the new change break something that worked? | Before every merge |
| Access rules | Can someone see or change what isn't theirs? | When sign-in or permissions change, and before a release |
| Security scans | Are there libraries with known holes, or exposed secrets? | Every night, and before a release |
| Concurrency | What if two requests arrive together, or the same one twice? | For payments, seats and balances |
| Jobs, messages, webhooks | Does background work happen once and correctly, even after a failure? | When a job or webhook changes |
| Other services | What if a service we depend on is slow or down? | When connecting to an outside service |
| Migration | Does the database upgrade without losing data? | With every migration |
| Performance | Is it still fast with the expected users and data? | For large lists and reports, and before a launch |
| Languages and time | Is every message in every language, and every time right in every zone? | When a message or a date is added |
| AI features | Are the AI's answers acceptable every time? | When the prompt or the model changes |

## Updating, and other ways to install

**To update,** run the same command from the quick start again, then commit.

**Just for you, in all your projects,** add `-g`:

```bash
npx skills add Hendawy-umami/backend-testing -g -a claude-code -a cursor --copy -y
```

**In the Claude app:** turn the `backend-testing` folder into a ZIP file, then on the Plugins page choose Add, then Upload plugin. If you don't see that option, ask your organization's admin. ([About this page](https://support.claude.com/en/articles/17740565-manage-plugins-skills-and-connectors-from-one-plugins-page))

The two tools in `scripts` need Node.js 18 or later. The skill works without it too, but then Claude does the scanning and checking itself.

## Each project has its own file

The skill is the same for every project. What is special about one project, such as its commands, environments and test accounts, goes in a `TESTING.md` file inside that project. Claude reads it first, and offers to create it if there isn't one. Don't put passwords in it.

## What is in this folder?

| File | What it holds |
|---|---|
| `SKILL.md` | The main instructions that Claude follows |
| `scripts/scan.mjs` | The scanner: lists the features, the existing tests and what they switch off. It changes nothing |
| `scripts/check-report.mjs` | The checker: compares the report with the real code. It changes nothing |
| `references/report.md` | The report's template, and how to write it |
| `references/false-alarms.md` | What looks like a problem and isn't, and how to make sure |
| `references/test-types.md` | Every type in detail: when to use it, and its common mistakes |
| `references/stacks.md` | Commands for each stack: .NET, ABP, Node, Python, Java, PHP and more |
| `references/setup-and-ci.md` | Adding tests to a new project, and running them in CI |
| `references/project-profile.md` | The template for `TESTING.md` |
| `assets/` | The picture in this guide |

You can run the scanner on its own, for the whole project or for one feature:

```bash
node scripts/scan.mjs path/to/project
node scripts/scan.mjs path/to/project --feature Certificate
```

## Improving it

If the skill makes a mistake, or writes a problem that isn't real, add the reason to `references/false-alarms.md` and open a pull request, so it doesn't happen to anyone else. General rules belong here; what concerns one project belongs in that project's `TESTING.md`. After the merge, update each project with the same install command.

---

<div dir="rtl">

# دليل backend-testing

**العربية** · [English](#backend-testing-guide)

هذا الـ skill يجعل Claude يختبر الباك إند لأي مشروع: الـ APIs، وقواعد العمل، وقاعدة البيانات، والصلاحيات، ومهام الخلفية. في النهاية يكتب ملف md يشرح المشاكل التي وجدها، ولا يكتب مشكلة إلا بعد أن يعيد إنتاجها ويبحث عن سببها في الكود.

هو للباك إند فقط، ولا يختبر الشاشات. ولا تحتاج أن تعرف أنواع الاختبارات قبل أن تستخدمه.

## ابدأ من هنا

1. افتح الـ cmd داخل فولدر المشروع ونفّذ هذا الأمر. إذا سألك عن تثبيت `skills`، فاكتب y.

</div>

```bash
npx skills add Hendawy-umami/backend-testing -a claude-code -a cursor --copy -y
```

<div dir="rtl">

2. اعمل commit للملفات الجديدة، فيجدها كل من يسحب المشروع.
3. افتح جلسة جديدة في Claude Code داخل المشروع واكتب:

</div>

```text
/backend-testing Certificate
```

<div dir="rtl">

## كيف تستخدمه؟

اكتب <code dir="ltr">/</code> وأول حروف الاسم، ثم اختره من القائمة:

<img src="assets/slash-command.png" alt="قائمة الأوامر في Claude Code يظهر فيها backend-testing أثناء الكتابة" width="560">

وبعد الاسم اكتب ما تريد اختباره:

| اكتب | ماذا يختبر |
|---|---|
| <code dir="ltr">/backend-testing المشروع كله</code> | كل الـ features، ويبدأ بالأخطر |
| <code dir="ltr">/backend-testing Certificate</code> | الـ feature هذه فقط، ويمكنك كتابة اسمها بالعربي |
| <code dir="ltr">/backend-testing التعديلات الحالية</code> | ما غيّرته أنت، وما يعتمد عليه |
| <code dir="ltr">/backend-testing</code> | يسألك أولًا: المشروع كله، أم feature، أم تعديلاتك؟ |

المشروع الكبير لا ينتهي في مرة واحدة. سيقول لك أي features سيفحصها هذه المرة، والتقرير يوضح ما فُحص وما لم يُفحص، فتكمل منه المرة التالية.

ويمكنك أن تطلب منه أيضًا:

| الطلب | ماذا يفعل |
|---|---|
| إيه اللي مش متغطي باختبارات؟ | يعطيك أهم الفجوات، خمسًا على الأكثر، مرتبة حسب الخطورة |
| اكتب اختبارات لحساب الرسوم | يكتب الحالات العادية وحالات الحدود والرفض، ويثبت أن كل اختبار يكشف الخطأ |
| المشاكل اللي في التقرير القديم اتحلت؟ | يعيد تشغيل أمر كل مشكلة، ويكتب ما حُل وما لم يُحل |
| ينفع نعمل deploy؟ | يقول: جاهز، أو غير جاهز مع السبب، أو لا يمكن الحكم بعد |
| شغّل الاختبارات تلقائي مع كل pull request | يقترح خطوة CI مناسبة، وينتظر موافقتك قبل إضافتها |

## ماذا يحدث خطوة بخطوة؟

1. **يتعرّف على المشروع.** يقرأ ملاحظاته، ويعرف التقنيات والـ features والاختبارات الموجودة. هذه الخطوة قراءة فقط.
2. **يحدد النطاق.** المشروع كله، أو feature، أو تعديل. ثم يختار أنواع الاختبار حسب الخطورة.
3. **يتأكد من المكان.** قبل أي طلب يصل إلى سيرفر أو قاعدة بيانات، يعرف أين ستذهب البيانات فعلًا.
4. **يشغّل ويكتب.** يشغّل الاختبارات الموجودة، ثم يكتب الناقص بنفس أسلوب المشروع.
5. **يؤكد كل مشكلة.** الشرح في القسم التالي.
6. **يكتب التقرير ويراجعه.** ملف md جديد، ثم ملخص قصير في المحادثة.

## كيف نتأكد أن المشاكل حقيقية؟

أي اختبار فاشل، أو كود شكله خطأ، هو مجرد شك. لا يدخل التقرير كمشكلة إلا بعد هذه الأسئلة:

| السؤال | إذا كانت الإجابة لا |
|---|---|
| هل تتكرر؟ يعيدها مرتين على الأقل | لا تُكتب كمشكلة |
| هل القاعدة مكتوبة في مستند أو في الكود أو في كلامك؟ | تصبح سؤالًا للفريق |
| هل الاختبار نفسه سليم، وليس قديمًا؟ | تُكتب في قسم "فشلت وليست مشاكل في المنتج" |
| هل البيئة سليمة؟ إعدادات، migrations، خدمات تعمل | نفس القسم |
| هل يستطيع مستخدم أن يصل إليها فعلًا؟ | تُستبعد |
| هل عُرف السبب في الكود؟ | تُكتب، مع توضيح أن السبب غير معروف بعد |

بعد ذلك تقارن أداة صغيرة التقرير بالكود الفعلي: هل كل ملف وسطر موجود؟ هل الكود المنقول مطابق؟ هل كل مشكلة معها دليلها؟ ثم يعيد Claude تشغيل أمر كل مشكلة مرة أخيرة قبل التسليم.

لا توجد طريقة تضمن 100%. لذلك كل مشكلة معها الأمر الذي يعيدها، لتتأكد بنفسك.

## ماذا تجد في التقرير؟

الملف يُحفظ داخل المشروع في فولدر `test-reports`، باسم مثل <code dir="ltr">2026-12-23-refunds.md</code>. يُكتب باللغة التي تكلم بها Claude، ولا يُعمل له commit تلقائيًا. وفيه:

- الملخص: النطاق، والبيئة، وعدد المشاكل، وكم اختبار نجح وفشل.
- المشاكل المؤكدة، الأخطر أولًا.
- أسئلة للفريق، عندما تكون القاعدة غير مكتوبة.
- ما فشل وليس مشكلة في المنتج، وما لم يُختبر ولماذا.
- الاختبارات الجديدة، والأوامر التي شُغّلت.

وهذا شكل المشكلة الواحدة، من مشروع تجريبي:

> **مشكلة 1: المرشح يسترد المبلغ بعد أن يبدأ الامتحان**
>
> **الخطورة:** عالية، لأن المبلغ يُرد لمن لا يستحقه.
>
> **ماذا يحدث:** الامتحان بدأ الساعة 10، والمرشح طلب الاسترداد الساعة 11 من نفس اليوم، فقُبل الطلب.
>
> **المتوقع:** رفض الطلب بالرد 409.
>
> **مصدر القاعدة:** `docs/rules.md:6`
>
> **السبب:** في `app/refunds/policy.py:5`، الشرط يقارن اليوم فقط ويتجاهل الساعة.
>
> **الإصلاح المقترح:** مقارنة الوقت كاملًا بدل التاريخ.
>
> **تكرر:** 3 من 3

وبعدها مباشرة: الكود المسبب، والأمر الذي يعيد المشكلة، والناتج.

## ماذا لا يفعل من غير موافقتك؟

- لا يعمل commit أو push.
- لا يغيّر بيانات على بيئة مشتركة مثل staging. وعلى production لا يفعل أكثر من القراءة، وفقط إذا طلبت أنت ذلك.
- لا يضيف مكتبة أو ملف إعدادات أو خطوة CI.
- لا يصلح كود المنتج إذا طلبت اختبارًا فقط.

وهناك أشياء لا يفعلها أبدًا:

- لا يشغّل اختبار ضغط (load test) على بيئة يستخدمها غيرك.
- لا يحذف اختبارًا فاشلًا أو يخففه حتى تظهر النتيجة خضراء.
- لا يقول "نجح" عن شيء لم يشغّله.

**انتبه:** هذه تعليمات يتبعها Claude، وليست قفلًا تقنيًا. الحماية الحقيقية هي الصلاحيات، فلا تترك بيانات دخول production في مكان يصل إليه.

## نجاح كل الاختبارات لا يكفي

كثير من مشاريع الاختبار توقف أجزاء من النظام. في قالب ABP مثلًا: فحص الصلاحيات متوقف، والـ transactions لا ترجع، ومهام الخلفية لا تعمل، وقاعدة البيانات SQLite وليست SQL Server. لذلك قد تنجح كل الاختبارات وتبقى الصلاحيات مكسورة. الـ skill يكتشف ما هو متوقف، ويختبره بطريقة أخرى أو يكتبه في "لم يُختبر".

## أنواع الاختبارات

| النوع | السؤال الذي يجيب عنه | متى نحتاجه |
|---|---|---|
| Static checks | هل الكود سليم قبل تشغيله؟ | مع كل تعديل |
| Unit | هل القاعدة أو الدالة الواحدة تعطي النتيجة الصحيحة وحدها؟ | مع كل قاعدة أو حساب |
| Integration | هل الكود يعمل مع قاعدة بيانات حقيقية؟ | عند تغيير query أو جدول |
| API | هل الـ endpoint يرد الرد الصحيح، ويرفض ما يجب رفضه؟ | عند تغيير endpoint |
| Contract | هل شكل البيانات ما زال كما يتوقعه الويب والموبايل؟ | عند تغيير شكل الـ API |
| API scenario | هل تكتمل العملية كلها عبر عدة طلبات متتالية؟ | للعمليات الأهم فقط |
| Smoke | هل الأساسيات تعمل بعد الـ deploy؟ | بعد كل deploy |
| Regression | هل كسر التعديل الجديد شيئًا كان يعمل؟ | قبل كل merge |
| Access rules | هل يستطيع شخص أن يرى أو يغيّر ما ليس من حقه؟ | عند تغيير الدخول أو الصلاحيات، وقبل الإصدار |
| Security scans | هل توجد مكتبات بها ثغرات معروفة أو كلمات سر مكشوفة؟ | كل ليلة، وقبل الإصدار |
| Concurrency | ماذا يحدث لو وصل طلبان معًا، أو تكرر نفس الطلب؟ | للدفع والمقاعد والأرصدة |
| Jobs, messages, webhooks | هل تتم مهام الخلفية مرة واحدة وبشكل صحيح، حتى بعد فشل؟ | عند تغيير job أو webhook |
| Other services | ماذا يحدث لو تأخرت خدمة نعتمد عليها أو توقفت؟ | عند الربط مع خدمة خارجية |
| Migration | هل تتحدّث قاعدة البيانات من غير فقد بيانات؟ | مع كل migration |
| Performance | هل يبقى سريعًا مع العدد المتوقع من المستخدمين والبيانات؟ | للقوائم والتقارير الكبيرة، وقبل الإطلاق |
| Languages and time | هل كل رسالة موجودة بكل لغة، وكل وقت صحيح في كل منطقة زمنية؟ | عند إضافة رسالة أو تاريخ |
| AI features | هل إجابات الذكاء الاصطناعي مقبولة في كل مرة؟ | عند تغيير الـ prompt أو الـ model |

## التحديث، وطرق تثبيت أخرى

**للتحديث** نفّذ أمر التثبيت نفسه مرة أخرى، ثم اعمل commit.

**لك وحدك، في كل مشاريعك،** أضف <code dir="ltr">-g</code>:

</div>

```bash
npx skills add Hendawy-umami/backend-testing -g -a claude-code -a cursor --copy -y
```

<div dir="rtl">

**في تطبيق Claude:** حوّل فولدر `backend-testing` إلى ملف ZIP، ثم من صفحة Plugins اختر Add ثم Upload plugin. إذا لم يظهر لك الاختيار، فاطلبه من مسؤول حساب الشركة. ([شرح الصفحة](https://support.claude.com/en/articles/17740565-manage-plugins-skills-and-connectors-from-one-plugins-page))

الأداتان في فولدر `scripts` تحتاجان Node.js 18 أو أحدث. من غيره يعمل الـ skill أيضًا، لكن Claude يفحص ويراجع بنفسه.

## لكل مشروع ملفه

الـ skill واحد لكل المشاريع. أما ما يخص مشروعًا بعينه، مثل الأوامر والبيئات وحسابات التجربة، فمكانه ملف `TESTING.md` داخل المشروع نفسه. يقرأه Claude أولًا، ويعرض عليك إنشاءه إذا لم يجده. لا تكتب فيه كلمات سر.

## ماذا يوجد في هذا الفولدر؟

| الملف | ما فيه |
|---|---|
| `SKILL.md` | التعليمات الأساسية التي يتبعها Claude |
| `scripts/scan.mjs` | أداة الفحص: تعرض الـ features والاختبارات الموجودة وما هو متوقف فيها، ولا تغيّر شيئًا |
| `scripts/check-report.mjs` | أداة المراجعة: تقارن التقرير بالكود الفعلي، ولا تغيّر شيئًا |
| `references/report.md` | قالب التقرير وطريقة كتابته |
| `references/false-alarms.md` | أشياء تشبه المشاكل وليست مشاكل، وكيف نتأكد منها |
| `references/test-types.md` | تفاصيل كل نوع: متى نستخدمه، والأخطاء الشائعة فيه |
| `references/stacks.md` | أوامر التشغيل لكل تقنية: <span dir="ltr">.NET</span> وABP وNode وPython وJava وPHP وغيرها |
| `references/setup-and-ci.md` | إضافة الاختبارات لمشروع جديد، وتشغيلها في CI |
| `references/project-profile.md` | قالب ملف `TESTING.md` |
| `assets/` | الصورة الموجودة في هذا الدليل |

يمكنك تشغيل أداة الفحص وحدها، للمشروع كله أو لـ feature واحدة:

</div>

```bash
node scripts/scan.mjs path/to/project
node scripts/scan.mjs path/to/project --feature Certificate
```

<div dir="rtl">

## تحسينه

إذا أخطأ الـ skill أو كتب مشكلة غير حقيقية، فأضف السبب إلى `references/false-alarms.md` وافتح pull request، حتى لا يتكرر الخطأ مع أحد. القاعدة العامة مكانها هنا، وما يخص مشروعًا واحدًا مكانه `TESTING.md` في ذلك المشروع. بعد الـ merge، حدّث كل مشروع بنفس أمر التثبيت.

</div>
