# Setting up back-end tests, and running them in CI

- [A back end with no tests](#a-back-end-with-no-tests)
- [Tools when nothing is chosen yet](#tools-when-nothing-is-chosen-yet)
- [A suite that is already broken](#a-suite-that-is-already-broken)
- [CI: what runs when](#ci-what-runs-when)
- [GitHub Actions example](#github-actions-example)

Adding packages, config files or CI steps changes the project for the whole team, so show the plan and get a yes first.

## A back end with no tests

Don't try to cover the old code. Go in this order and stop when the risk is acceptable:

1. Run the build automatically on every pull request.
2. One API scenario: sign in, then the operation the business lives on.
3. Unit tests for the riskiest rules: money, permissions, dates, status changes.
4. Integration tests for the queries behind them, and API tests for who may call them.
5. From then on, one test with every bug fix and every new rule.

## Tools when nothing is chosen yet

Use what the framework's own project template gives, unless the team has a preference.

| Stack | Unit | Database | API |
|---|---|---|---|
| .NET | xUnit | Testcontainers | `WebApplicationFactory` |
| Node.js, NestJS | Vitest, or Jest where the template uses it | Testcontainers | Supertest |
| Python | pytest | Testcontainers | The framework's test client |
| Java, Kotlin | JUnit | Testcontainers | Spring's test support |
| PHP, Laravel | PHPUnit or Pest | The framework's test database | Feature tests |
| Go | `testing` | Testcontainers | `httptest` |

## A suite that is already broken

Tests that nobody ran for months fail for old reasons. Turning CI on in that state gives a red light that everyone learns
to ignore.

1. Get it to build. Count what passes and what fails.
2. Group the failures by cause. A few causes usually explain most of them.
3. For each group, decide: a real bug, or a test that wasn't updated? Fix or report the bugs; update the tests.
4. Anything left goes in a list with an owner and a date, and is marked as skipped with the reason beside it.
5. Now turn CI on, green, and keep it green.

## CI: what runs when

| When | What | If it fails |
|---|---|---|
| Every pull request | Build, static checks, unit, integration, API, contract | It can't be merged |
| After a deploy to a test environment | Smoke | Tell the team, stop the promotion |
| Every night | API scenarios, concurrency, dependency audit | Someone looks in the morning |
| Before a release | Access rules, migration on a copy of the data, performance | No release |

- The deploy job depends on the test job, so code with failing tests is never deployed.
- CI runs the same commands as people do on their machines.
- Keep the pull request part near ten minutes. Slower than that, people stop waiting for it.
- Secrets come from the CI's secret store, and only for test environments.
- "Can't be merged" is a repository setting (branch protection or a ruleset). A repository admin has to turn it on.

## GitHub Actions example

Start from the project's existing workflows and match their style and action versions. This one is for .NET; for another
stack, change the setup action and the commands.

```yaml
name: tests
on:
  pull_request:
  workflow_call: # lets the deploy workflow run these tests first

jobs:
  test:
    runs-on: ubuntu-latest
    timeout-minutes: 30
    steps:
      - uses: actions/checkout@v6
      - uses: actions/setup-dotnet@v5
        with:
          dotnet-version: 10.0.x
      - run: dotnet build --configuration Release
      - run: dotnet test --configuration Release --no-build --logger trx
      - uses: actions/upload-artifact@v6
        if: failure()
        with:
          name: test-results
          path: "**/TestResults/*.trx"
```

In the deploy workflow, make the deploy wait for them:

```yaml
jobs:
  tests:
    uses: ./.github/workflows/tests.yml
  deploy:
    needs: tests
    # the existing deploy steps
```
