---
name: backend-testing
description: >-
  Test the back end of any project (APIs, business rules, database, permissions, background jobs, integrations) and
  write a Markdown report of the problems found, each one reproduced and traced to its cause before it is reported.
  Finds the existing tests, picks the types a change needs (unit, integration, API, contract, access rules,
  concurrency, migration, performance, smoke), and runs or writes them. Use whenever the user wants a back end, API,
  endpoint, service, query, migration or job tested, or checked before a merge, deploy or release, asks for back-end
  tests to be written or fixed, or asks what in the back end is broken or not tested. Also for Arabic requests such as
  "اختبر الباك إند", "اختبر الـ API ده", "شوف المشاكل اللي في الموديول ده", "اكتب اختبارات للـ service دي". Not for
  screens, components or browser tests.
---

# Back-end testing

The user wants to know what is broken on the server side, and to be able to trust the answer. So a run ends with a
Markdown report, and nothing is called a problem in it until it has been reproduced. One false problem costs someone an
hour, and after that nobody believes the next report.

This covers APIs, business rules, the database, permissions, background jobs and links to other services. Leave screens
and browser tests alone. If something can only be checked there, say so in the report.

Write in the user's language. Many readers don't know testing terms, so the first time you name a test type, say what it
answers ("integration test: does the code work with a real database?"). The wording for every type, in English and
Arabic, is in [references/test-types.md](references/test-types.md).

## Rules for every task

**1. Report only what ran.** Take the counts from the command's output. "Not run, because the SDK isn't installed
here" is a useful answer. A guess is not: someone will deploy on it.

**2. Know where a test points before running it.** Unit tests touch nothing. A test that reaches a server, database,
queue, payment or e-mail service can change real data, so find its real target first: base URL, connection string, env
file. Follow the chain to the end, because an API on localhost often uses a shared database.

| Target | What may run |
|---|---|
| Local, or a throwaway environment | Everything. Load tests run only here, or in an environment kept for them |
| Shared (dev, staging) | Requests that only read. Anything that creates or changes data needs the user's yes first |
| Production | Read-only smoke checks, and only when the user asked for production |
| Not known | Nothing until you know |

**3. A failing test is information.** Don't skip, delete or loosen a test to get a green result; that hides the problem
from everyone else. Change product code only if the user asked for a fix.

**4. Fit the project.** Use its framework, folders, names and helpers, and follow its own rules (CLAUDE.md, AGENTS.md,
testing docs) where they differ from this skill. Ask before adding a dependency, a config file or a CI step.

**5. Leave only the report and the tests you wrote.** Remove temporary files and test data you created, and stop only what
you started. When you change product code for a moment to prove something, undo your own edit and check that `git diff`
shows the same as before. Never undo with `git checkout`, `git restore` or `git stash`: the file may hold work the user
hasn't committed. Commit or push only when asked.

## Start here

1. **Read the project's own notes**: `TESTING.md` first if there is one, then CLAUDE.md, AGENTS.md and the README. A
   command written there beats anything guessed.
2. **Scan it**, from the project root:

   ```bash
   node "<this skill's folder>/scripts/scan.mjs" .
   ```

   It only reads files. It lists the stack, the features, the tests by type, what the tests switch off, the commands,
   whether CI runs them, the testing docs, and the config files that decide where tests point. Its findings are leads:
   open the file before telling the user that something is missing. Without Node, look for the same things by hand.
3. **Decide the scope**: one feature, the whole project, or a change (next section).
4. **Pick the task:**

| The user wants | Do |
|---|---|
| Something tested, or its problems found | [Choose the tests](#choose-the-tests), run them, and write what is missing |
| To know what isn't tested | [Map the coverage](#map-the-coverage) |
| Tests written for a feature or a bug | [Write tests](#write-tests) |
| To know if the problems of an earlier report are fixed | Run each problem's command from that report again, and write a new report: fixed, or still there |
| To know if it can be deployed or released | [Check a release](#check-a-release) |
| Tests set up, or run in CI | [references/setup-and-ci.md](references/setup-and-ci.md) |
| An explanation, or "which type do I need?" | Answer from [references/test-types.md](references/test-types.md). Nothing runs, so there is no report file |

Whenever tests ran, finish with [Confirm every problem](#confirm-every-problem) and
[Write the report](#write-the-report).

## Decide the scope

| Scope | The user says | Report name |
|---|---|---|
| One feature | A feature, module, endpoint or class: "refunds", "اختبر الشهادات" | `<date>-<feature>.md` |
| The whole project | "the whole project", "everything", "المشروع كله" | `<date>-project.md` |
| A change | "this change", "before I merge", "التعديل ده" | `<date>-<topic>.md` |

If only the skill's name was typed, ask which of the three, in one question, with real choices: the files changed now, and
the main features from the scan. If nobody can answer, test the change if there is one, otherwise run the whole project's
existing tests. Say in the report which one it was.

**One feature**

1. Find the name the code uses. The scan lists the features. If the user wrote it in Arabic or in other words, match it to
   that list, and ask only when two fit.
2. Scan the feature: `node "<this skill's folder>/scripts/scan.mjs" . --feature <name>`. It lists its files by kind, its
   tests, and the command that runs them. Names don't catch everything, so follow the calls from its endpoints and jobs.
3. Tell the user in one line what you count as this feature.
4. Run its tests, then the tests of what depends on it. Then try the cases in [Write tests](#write-tests) on its rules,
   endpoints, permissions and jobs.

**The whole project**

1. Build it and run all the existing tests once.
2. Put the features in order of risk: money, permissions, personal data, what can't be undone, many recent changes, few or
   no tests.
3. Take them one at a time, the riskiest first, each like a single feature. Add confirmed problems to the report as you go,
   so that stopping halfway loses nothing.
4. A large project doesn't fit in one run. Say which features you take this time. The report lists every feature with what
   was done for it, so that the next run can start from the last `<date>-project.md` and take the ones it didn't reach.
   Never write that the project was tested when only some of it was.

## Choose the tests

For a change, look at the actual diff and at what depends on it. For a feature or the whole project, look for the things in
the first column in its code.

| What changed, or what the code has | Run | Add if missing |
|---|---|---|
| A rule, calculation or status change | Unit | A case for each rule and each edge |
| A query, transaction or constraint | Integration on the same database engine as production | Rows that should match, rows that should not, none, many |
| An endpoint, its input or its output | API, contract | Success, bad input, not found, not signed in, not allowed, conflict |
| Sign-in, permissions, tenants | Access rules | Each role, no role, another user's record, another tenant's record |
| Money, seats, stock, anything limited or that can't be undone | Unit, integration, concurrency | Rounding, the same request twice, two at the same moment, stopping halfway |
| A background job, message or webhook | Integration | It runs twice, arrives late or out of order, or fails halfway |
| A call to another service (payment, e-mail, storage) | Integration against its test mode or a stand-in | Timeout, error, slow answer, repeated callback |
| The schema or existing data | Migration | An empty database and a realistic copy, with counts before and after |
| A list, report, import or export | Performance on realistic data | The number of queries, and a baseline time |
| Settings or infrastructure | Build, start-up, smoke after deploy | A missing setting gives a clear error |
| Comments or docs only | Nothing | Nothing |

Spend effort by risk: how bad is it if this breaks, and how likely is it? Money, permissions, personal data and data loss
deserve several layers.

| Moment | Run | Aim for |
|---|---|---|
| After each edit | Static checks and the tests next to the change | Seconds to a few minutes |
| Before a merge | Build, all unit, integration and API tests, contract | About 10 minutes |
| After a deploy | Smoke on the deployed environment | Under 5 minutes |
| Before a release | Access rules, full API scenarios, migration on a copy of the data, performance | As long as it needs |

## Run them

- Go from small to large: static checks, the tests next to the change, then the wider suite. Commands for each stack,
  including how to run a single test, are in [references/stacks.md](references/stacks.md).
- If the code or the test suite doesn't build, no test has run, however many there are. Report that first.
- **Look at what the tests switch off.** Test projects often turn off permission checks, transactions or background jobs,
  or use a different database. A green suite says nothing about those parts. Test them where they are switched on, or
  list them as not tested.
- When a test fails, check whether it failed before the change too. Do that in a clone in a temporary folder, so the
  user's work stays untouched.
- When a failure looks random, run that test alone a few times. If it passes and fails without any change, it is flaky.
  A retry that passes is not a pass.
- When this environment can't run something (missing SDK, memory, database, sign-in), say so and give the user the exact
  command for their machine, and what a good result looks like.

## Confirm every problem

A failing test, an error in a log and a line that looks wrong are only suspicions. Take each one through these checks in
order, and stop at the first that fails. [references/false-alarms.md](references/false-alarms.md) lists what usually
turns out not to be a bug; read it before you confirm anything.

| Check | How | If it fails |
|---|---|---|
| It happens | Reproduce it with a test or a request, on its own and from a clean start, at least twice | Seen once and never again: a question, with what you saw |
| The rule is real | Find where the expected behaviour is written: a requirement, the project's docs, the API contract, a database constraint, an error message or comment in the code, the user's own words | Nobody wrote it down: a question for the team |
| The test is right | Read its set-up: data, user, mocks, clock, what is switched off. An outdated mock or a wrong assertion is the test's fault | "Failed, but not a product problem" |
| The environment is right | Settings, applied migrations, running services, and a build of the current code | "Failed, but not a product problem" |
| A real caller can get there | Follow the path from the endpoint or job to the line. A validator, a permission or a constraint before it may already stop it | Leave it out |
| The cause is known | Open the file and read the line now. If you can, change it for a moment, see the failure disappear, and restore it | Still a problem, but write that the cause isn't known yet |

- Reading the code shows where to look. It confirms nothing by itself.
- Several failures with one cause are one problem.
- Rate a problem by what happens to users and data. Style and "could be better" don't belong in the report.
- If nothing is left, write "no confirmed problems". That is a good result. Don't fill the report to look thorough.

## Write tests

1. Read two or three nearby tests and follow their style.
2. List the cases before the code: the normal one; the edges (zero, one, the limit, just past it, empty, duplicate);
   wrong input; not allowed; another user or tenant; dates across time zones and month ends; the same request twice; the
   other service failing. Keep the ones that could really go wrong here.
3. Test what the code promises, not how it does it. If a refactor that changes no behaviour would break the test, it
   tests the wrong thing.
4. Name each test after the rule, so a failure explains itself: `refund_is_refused_after_the_exam_started`.
5. For a bug, write the test first and see it fail for the bug's own reason. If the user asked for the fix, make it and see
   the test pass.
6. Show that every new test can fail: break the rule for a moment, watch the test go red, and restore the code (rule 5).
7. Don't chase a coverage number. An untested refund rule matters; an untested getter does not.

New tests stay in the project, uncommitted, and the report lists them. A test that shows a confirmed problem stays red
until the problem is fixed. Say so, so it surprises nobody.

## Map the coverage

Start from the scan, then open enough files to answer these for each important feature: is its main rule tested, is a
refused case tested, does anything call its endpoint with permission checks on? Search for tests that are switched off or
that switch the others off (`Skip =`, `[Ignore`, `@Disabled`, `@pytest.mark.skip`, `.skip(`, `.only(`, `t.Skip(`).

Give at most five gaps, ordered by risk, each with the file or feature, what could go wrong for a real user, and the
smallest test that would catch it. A gap is not a problem: it goes under "Not tested".

## Check a release

Run or collect: the build, all unit, integration and API tests, access rules, the main scenarios over HTTP, the migration
on a copy of the data, and performance if a heavy path changed. List the open problems and the way back if the deploy goes
wrong.

End with one of three: **ready**, **not ready** (with what blocks it), or **can't tell yet** (with what is missing). The
decision to deploy is the user's.

## Write the report

Every run ends with a Markdown file, also when everything passed.

1. **Where:** the folder where the project already keeps test reports, or `test-reports/` at its root. Name it by date and
   topic, such as `2026-12-23-refunds.md`. Never overwrite an older report.
2. **What:** follow the template in [references/report.md](references/report.md). Someone who didn't see the run should
   understand each problem: what happens, what should happen and where that is written, the cause, how to repeat it, and
   a suggested fix.
3. **Check it:**

   ```bash
   node "<this skill's folder>/scripts/check-report.mjs" test-reports/2026-12-23-refunds.md .
   ```

   It opens every file and line the report points to, compares the quoted code with the real code, and looks for missing
   evidence. When it finds something, go back and check the problem itself; don't just reword the report.
4. **Run each problem's command once more** as the last step. The checker lists them. A problem that doesn't show up any
   more leaves the confirmed list.
5. **In the chat**, give only the result in a sentence, one line for each confirmed problem, what wasn't tested, and
   where the file is.

Keep passwords, tokens, connection strings and personal data out of the report, also in pasted output.

## Save what you learned

If the project has no `TESTING.md` and you had to work out its commands, environments or traps, offer to save them there
so the next person doesn't start from zero. The template is in
[references/project-profile.md](references/project-profile.md). If the file exists and something in it is out of date,
offer the correction.
