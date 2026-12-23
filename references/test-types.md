# Back-end test types

What each type answers, when it earns its place, and the traps that make it useless. Use the English or Arabic wording
from the first table when you explain a type to the user, so the whole team hears the same words.

- [At a glance](#at-a-glance)
- [Static checks](#static-checks) · [Unit](#unit) · [Integration](#integration) · [API](#api) · [Contract](#contract) ·
  [API scenario](#api-scenario) · [Smoke](#smoke) · [Regression](#regression)
- [Access rules](#access-rules) · [Security scans](#security-scans) · [Concurrency](#concurrency) ·
  [Jobs, messages and webhooks](#jobs-messages-and-webhooks) · [Other services](#other-services)
- [Migration](#migration) · [Performance](#performance) · [Languages and time](#languages-and-time) ·
  [AI features](#ai-features)

## At a glance

| Type | The question it answers | بالعربي |
|---|---|---|
| Static checks | Is the code sound before it even runs? | هل الكود سليم قبل تشغيله؟ |
| Unit | Does one rule or function give the right result on its own? | هل القاعدة أو الدالة الواحدة تعطي النتيجة الصحيحة وحدها؟ |
| Integration | Does the code work with a real database? | هل الكود يعمل مع قاعدة بيانات حقيقية؟ |
| API | Does the endpoint answer correctly, and refuse what it should refuse? | هل الـ endpoint يرد الرد الصحيح، ويرفض ما يجب رفضه؟ |
| Contract | Is the shape of the data still what the web and mobile apps expect? | هل شكل البيانات ما زال كما يتوقعه الويب والموبايل؟ |
| API scenario | Does the whole operation finish across several requests? | هل تكتمل العملية كلها عبر عدة طلبات متتالية؟ |
| Smoke | Do the basics work after a deploy? | هل الأساسيات تعمل بعد الـ deploy؟ |
| Regression | Did the new change break something that worked? | هل كسر التعديل الجديد شيئًا كان يعمل؟ |
| Access rules | Can someone see or change what isn't theirs? | هل يستطيع شخص أن يرى أو يغيّر ما ليس من حقه؟ |
| Security scans | Are there libraries with known holes, or exposed secrets? | هل توجد مكتبات بها ثغرات معروفة أو كلمات سر مكشوفة؟ |
| Concurrency | What if two requests arrive together, or the same one twice? | ماذا يحدث لو وصل طلبان معًا، أو تكرر نفس الطلب؟ |
| Jobs, messages, webhooks | Does background work happen once and correctly, even after a failure? | هل تتم مهام الخلفية مرة واحدة وبشكل صحيح، حتى بعد فشل؟ |
| Other services | What if a service we depend on is slow or down? | ماذا يحدث لو تأخرت خدمة نعتمد عليها أو توقفت؟ |
| Migration | Does the database upgrade without losing data? | هل تتحدّث قاعدة البيانات من غير فقد بيانات؟ |
| Performance | Is it still fast with the expected users and data? | هل يبقى سريعًا مع العدد المتوقع من المستخدمين والبيانات؟ |
| Languages and time | Is every message in every language, and every time right in every zone? | هل كل رسالة موجودة بكل لغة، وكل وقت صحيح في كل منطقة زمنية؟ |
| AI features | Are the AI's answers acceptable every time? | هل إجابات الذكاء الاصطناعي مقبولة في كل مرة؟ |

The cheap types run often and point straight at the fault. The expensive ones run rarely and prove that the pieces work
together. Test each rule at the cheapest level that can catch its failure.

## Static checks

Compiler, analyzers, formatting, architecture rules. Run them first on every change: they take seconds and need no data.
A clean build says nothing about behaviour, so never report it as "tested".

## Unit

**Use for** rules, calculations, validation, status changes, mappers.

- Use real objects where they are cheap. Fake only the edges: network, clock, randomness, file system.
- Control time. A test that reads the real clock fails at midnight, at month end, or in another time zone.
- For money, test rounding, currency and totals. The rounded parts must add up to the rounded total.
- For a status, test the moves that are not allowed as well as the ones that are.

**Traps:** checking that a mock returned what the mock was told to return; a test that repeats the implementation line by
line.

## Integration

**Use for** queries, transactions, constraints, mappings, caches.

- Use the production database engine when the query matters. SQLite and in-memory providers differ in case sensitivity,
  dates, constraints and transactions, so a query can pass there and fail in production, and the other way round.
- Each test creates its own data and leaves none behind (a rollback, or a fresh database).
- For a write to several tables, make the second write fail and check that the first one was rolled back.

**Traps:** tests that pass only in one order; a shared database that someone else is changing; transactions that the test
set-up has switched off.

## API

Send a real HTTP request through the whole pipeline: routing, sign-in, permissions, validation, handler, serialization.

For each endpoint that matters: success, bad input, not found, not signed in, not allowed, conflict. Check the status,
the body, the error body, and what was really saved. For a list, also the paging limits, sorting, an unknown filter, and
an empty result.

**Traps:** asserting only "status 200"; calling the service class directly and calling it an API test, because that skips
permissions and validation.

## Contract

**Use when** the web or mobile app lives in another repository or is released at a different time, and whenever a DTO,
enum or route changes.

1. Compare the OpenAPI document before and after the change. These break callers: a field removed or renamed, a new
   required input, a changed type, a removed enum value, a changed status code.
2. Consumer-driven contracts (Pact) when several teams depend on one API.

**Traps:** enums sent as numbers on one side and names on the other; dates without a time zone; a field that can be null
and nobody said so; a missing enum value silently read as 0. A mobile app that is already installed keeps sending the old
shape.

## API scenario

A few business operations from start to end over HTTP: register, pay, confirm, issue. Pick the ones that would stop the
business. Create the data through the API, use own accounts, and check the final state from another endpoint. Everything
else belongs at a cheaper level.

## Smoke

Five to ten requests right after a deploy: the health endpoint answers, sign-in gives a token, the main list loads, the
version is the one just deployed. Under five minutes. If they only read, they can run on production.

## Regression

Not a separate tool: it is running the existing tests again after a change. It grows by one test for every bug that was
fixed, so the same bug can't come back quietly. That only works if the tests run automatically; see
[setup-and-ci.md](setup-and-ci.md).

## Access rules

The most common serious hole in a back end, and the one ordinary tests miss, because many test projects switch permission
checks off.

For each important endpoint, with permission checks on:

| Caller | Expected |
|---|---|
| Not signed in | 401 |
| Signed in, wrong role | 403 |
| Right role, another person's record | 403 or 404, and nothing changed |
| Right role, another tenant's record | 404 or 403, and nothing changed |
| Right role, own record | Works |

Try each on reading, changing and deleting, and on lists, exports and file downloads: a list that leaks one row is a leak.
Also send a field the caller may not set (`role`, `price`, `tenantId`, `status`) and check that it is ignored or refused.

Only on the team's own system, in a test environment. Report what is exposed, how serious it is and how to fix it, and
share the details privately, not in a public issue.

## Security scans

1. **Dependencies:** the package manager's own audit (commands in [stacks.md](stacks.md)).
2. **Secrets in the repository:** a scanner such as Gitleaks. A secret that was found has to be changed; deleting the line
   is not enough, because it stays in the history. Never print the secret in the report.
3. **Code scanning:** CodeQL or Semgrep in CI.
4. **The running API:** upload limits, rate limits, and error answers that don't show stack traces or queries.

A scanner's finding is a suspicion like any other. Check that the project really uses the affected part.

## Concurrency

**Use for** anything limited or that must happen once: seats, stock, balances, codes, certificates, payments.

- Send two requests at the same moment for the last one. Exactly one may win.
- Send the same request twice, as a phone does on a weak connection. The result must be the same as sending it once.
- Change one record from two sessions. The second must not silently overwrite the first.
- Check the rows in the database, not only the answers.

Run it many times (50 pairs, for example): a race that happens one time in twenty passes a single try. Use the real
database engine, because SQLite and in-memory providers lock differently.

## Jobs, messages and webhooks

- Run the same job or message twice. Nothing is charged, sent or created twice.
- Make it fail halfway, then run it again. It finishes, and doesn't repeat what was done.
- Deliver messages late and out of order.
- For a webhook: a wrong signature is refused, and the same event twice counts once.
- In a multi-tenant system, the job works in the right tenant.

Jobs often run in a separate process. If that process isn't running, "the e-mail was never sent" is not a bug.

## Other services

Use the provider's test mode or a local stand-in, never the live account. Check a timeout, an error answer, a slow answer
and an answer in an unexpected shape. The user gets a clear message, nothing stays half done, and a retry is safe.

## Migration

Run it on a copy of realistic data with personal details removed, and also on an empty database.

- Forward: it finishes, the app starts, and the row counts and a few known records match what they were.
- Time it. A migration that locks a big table for ten minutes is an outage.
- Back: try the rollback, or write down the plan if there is no way back.
- Two versions at once: during a deploy the old app may run on the new schema for a while.

## Performance

1. Write the target first: "95% of requests under 500 ms with 50 users". Without one, no result means anything.
2. Use realistic amounts of data. An empty database is always fast.
3. Count the queries of one request before any load test. One query per row is the most common cause.
4. Throw away the first requests: the first call includes start-up.
5. Report p50, p95 and p99, the error rate, and the environment. An average hides the slow users.

Never load a shared or production environment: it slows everyone else, can cost money, and can look like an attack.

## Languages and time

- Every message and error code exists in every language, with the same placeholders (`{0}`, `{name}`).
- Times are stored and returned in UTC with their zone. Test a user in another zone, a day that changes in between, month
  ends and 29 February.
- Searching and sorting work with Arabic text.

## AI features

The same question can get a different answer each time, so don't assert exact words. Keep a fixed set of inputs with what
a good answer must and must not contain, run each several times, and set a pass rate. Include inputs it should refuse, and
watch cost and response time. Rerun the set when the prompt or the model changes.
