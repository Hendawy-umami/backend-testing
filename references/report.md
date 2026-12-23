# The report

One Markdown file for each run, written so that someone who wasn't there understands every problem and can repeat it.

- [Rules for writing it](#rules-for-writing-it)
- [How serious is it](#how-serious-is-it)
- [Labels](#labels)
- [Template](#template)

## Rules for writing it

- **The title says what happens to a user or to data**, not what the code does: "A candidate gets a refund after the exam
  has started", not "Wrong comparison in RefundPolicy".
- **Quote the lines that cause it**, copied from the file as it is now. The first line of the code block names the file and
  the number of the first quoted line. GitHub doesn't show that line to the reader, so name the file and line in "Cause"
  too. A line with only `...` stands for lines you left out.
- **Give one command or request that repeats it**, ready to paste, and only the part of the output that shows the problem.
  In a request, write the token as `<token of user B>`.
- **Say where the rule is written.** "It should obviously..." is not a source. Without a source it is a question.
- **Suggest a fix in one or two sentences.** Don't apply it unless the user asked.
- Most serious first. One cause, one problem.
- Numbers come from the output of the commands listed at the end.

## How serious is it

| Level | بالعربي | Meaning |
|---|---|---|
| Critical | حرجة | Data is lost or wrong, money is wrong, someone reaches what isn't theirs, or the service is down |
| High | عالية | A main operation fails, and there is no way around it |
| Medium | متوسطة | An operation fails in a less common case, or there is a way around it |
| Low | منخفضة | A wrong message or status code, or a small annoyance |

## Labels

The checker looks for these labels, so keep the wording. In an English report use the same parts in the same order, without
the `<div>` lines.

| English | بالعربي |
|---|---|
| Confirmed problems | المشاكل المؤكدة |
| Problem 1: ... | مشكلة 1: ... |
| Seriousness | الخطورة |
| What happens | ماذا يحدث |
| Expected | المتوقع |
| Where the rule is written | مصدر القاعدة |
| Cause (if you don't know it: "not known yet") | السبب (إذا لم تعرفه: "غير معروف بعد") |
| Suggested fix | الإصلاح المقترح |
| Repeated: 3 of 3 | تكرر: 3 من 3 |
| Questions for the team | أسئلة للفريق |
| Failed, but not a product problem | فشلت وليست مشاكل في المنتج |
| Not tested | لم يُختبر |
| New tests | الاختبارات الجديدة |
| Commands that ran | الأوامر التي شُغّلت |
| Scope | النطاق |
| Features | الـ features |

## Template

The `<div dir="rtl">` lines make Arabic read from right to left. Code blocks stay outside them, with an empty line around
each `<div>`. Inside them:

- Start every line and list item with an Arabic word, or it turns to the left.
- Write code that starts with a sign or a number (a route, a flag, a dated file name) as
  `<code dir="ltr">/api/orders</code>`, or its beginning jumps to the wrong end.

Leave out a section that has nothing in it, except "Confirmed problems" and "Not tested".

````markdown
<div dir="rtl">

# تقرير اختبار الباك إند: <الموضوع>

<جملة أو جملتان: هل يعمل؟ وما أهم شيء يجب أن يعرفه القارئ؟>

| الملخص | |
|---|---|
| النطاق | <المشروع كله، أو اسم الـ feature وما الذي يدخل فيها، أو التعديل> |
| التاريخ | <اليوم والساعة> |
| الكود | <الفرع والـ commit، وهل توجد تعديلات غير محفوظة> |
| البيئة | <أين يعمل الـ API، وأي قاعدة بيانات خلفه> |
| المشاكل المؤكدة | <العدد> |
| الاختبارات | <كم نجح، وكم فشل، وكم لم يعمل> |

## المشاكل المؤكدة

### مشكلة 1: <ماذا يحدث للمستخدم أو للبيانات>

**الخطورة:** <حرجة أو عالية أو متوسطة أو منخفضة، ولماذا>

**ماذا يحدث:** <شرح يفهمه من لم يحضر الاختبار>

**المتوقع:** <ما كان يجب أن يحدث>

**مصدر القاعدة:** <الملف والسطر، أو المطلب، أو كلام صاحب الطلب>

**السبب:** في `src/Shop/Refunds/RefundPolicy.cs:48`، <لماذا يحدث، بكلام بسيط>

**الإصلاح المقترح:** <ماذا يتغير، وأين>

**تكرر:** <3 من 3>

الدليل بالترتيب: الكود المسبب، ثم الأمر الذي يعيد المشكلة، ثم الناتج.

</div>

```csharp src/Shop/Refunds/RefundPolicy.cs:48
if (exam.StartsAt.Date < clock.Now.Date)
```

```bash run
dotnet test --filter "FullyQualifiedName~refund_is_refused_after_the_exam_started"
```

```text output
Expected: refused
Actual:   accepted
```

<div dir="rtl">

## الـ features

<في تقرير المشروع كله فقط: كل الـ features، حتى التي لم يصل إليها الدور>

| الـ feature | الاختبارات الموجودة | فُحصت بعمق؟ | مشاكل مؤكدة |
|---|---|---|---|
| <Refunds> | <نجح 41، فشل 1> | <نعم> | <1> |

## أسئلة للفريق

1. <ما الذي رأيته، وما القاعدة التي لم أجدها مكتوبة، وماذا يترتب على كل إجابة>

## فشلت وليست مشاكل في المنتج

| الاختبار | لماذا فشل | المطلوب |
|---|---|---|
| <اسم الاختبار> | <الاختبار قديم، أو البيئة ناقصة> | <تحديث الاختبار، أو إعداد ناقص> |

## لم يُختبر

- <ماذا، ولماذا، وما الخطر>

## الاختبارات الجديدة

- الملف <المسار>: <ماذا يفحص، وهل هو ناجح أم سيبقى فاشلًا حتى تُحل المشكلة>

## الأوامر التي شُغّلت

</div>

```bash
<الأوامر بالترتيب>
```
````
