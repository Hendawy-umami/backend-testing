# Commands and traps by stack

The project's own scripts and notes come first: `npm run test:ci` in its `package.json` beats the generic command here.
When a tool's version doesn't accept a flag, its `--help` is the authority.

- [Commands](#commands)
- [Traps](#traps): [any stack](#any-stack) · [.NET](#net) · [ABP](#abp) · [Node.js](#nodejs) · [Python](#python) ·
  [Java and Kotlin](#java-and-kotlin) · [PHP](#php) · [Go](#go)
- [Dependency audits](#dependency-audits)
- [Load tests and API collections](#load-tests-and-api-collections)

## Commands

| Stack | All tests | One file or project | One test |
|---|---|---|---|
| .NET | `dotnet test` | `dotnet test path/X.Tests.csproj` | `dotnet test --filter "FullyQualifiedName~OrderTests"` |
| Vitest | `npx vitest run` | `npx vitest run src/price.test.ts` | add `-t "keeps zero"` |
| Jest | `npx jest` | `npx jest src/price.test.ts` | add `-t "keeps zero"` |
| NestJS over HTTP | `npm run test:e2e` | `npx jest --config test/jest-e2e.json orders` | add `-t "refuses"` |
| Python | `python -m pytest` | `python -m pytest tests/test_price.py` | `python -m pytest tests/test_price.py::test_zero` |
| Django without pytest | `python manage.py test` | `python manage.py test orders.tests` | `python manage.py test orders.tests.PriceTest.test_zero` |
| Maven | `./mvnw test` (`verify` adds integration tests) | `./mvnw test -Dtest=PriceTest` | `./mvnw test -Dtest=PriceTest#keepsZero` |
| Gradle | `./gradlew test` | `./gradlew test --tests "shop.PriceTest"` | `./gradlew test --tests "shop.PriceTest.keepsZero"` |
| Laravel | `php artisan test` | `php artisan test tests/Feature/OrderTest.php` | `php artisan test --filter=keeps_zero` |
| PHPUnit | `vendor/bin/phpunit` | `vendor/bin/phpunit tests/PriceTest.php` | `vendor/bin/phpunit --filter testKeepsZero` |
| Go | `go test ./...` | `go test ./price` | `go test ./price -run '^TestKeepsZero$'` |
| RSpec | `bundle exec rspec` | `bundle exec rspec spec/models/price_spec.rb` | `bundle exec rspec spec/models/price_spec.rb:12` |
| Rust | `cargo test` | `cargo test --test orders` | `cargo test keeps_zero` |

One feature: the scan with `--feature` prints the command. Failed tests only: `python -m pytest --lf`.

## Traps

### Any stack

- **The suite doesn't build.** Then no test ran, however many test files there are. That is the headline of the report,
  not a detail. Look at when the shared type or method changed: tests that nobody runs rot from there.
- **Dependencies were installed on another operating system** (a `node_modules` folder from Windows used in Linux).
  Don't reinstall in the user's folder. Clone the project into a temporary folder, install there and test there.
- **"0 tests" with exit code 0 or 1.** The filter matched nothing. Never report it as passed.
- **Watch mode.** Some commands never return. Use the "run once" form from the table.
- **Counts.** Compare the number of tests with the last run. A suite that shrank without a reason lost some tests.

### .NET

- If `global.json` sets the test runner to `Microsoft.Testing.Platform`, `dotnet test` takes `--project path` or
  `--solution path` instead of a bare path, and the filter options are those of the test framework.
- `--no-build` saves minutes on a second run, and tests old code if you forget to build.
- `dotnet ef migrations has-pending-model-changes` finds a model change with no migration.
- SQLite and in-memory providers accept queries that SQL Server or PostgreSQL refuse, and the other way round.
- xUnit runs test classes in parallel, so static state and a shared database leak between them.
- `WebApplicationFactory` starts the real app with its real settings. Check which connection string it ends up with
  before the first run.

### ABP

- **The template's test base switches things off.** `AddAlwaysAllowAuthorization()` lets every caller through,
  `AddAlwaysDisableUnitOfWorkTransaction()` means nothing is rolled back, and `IsJobExecutionEnabled = false` means jobs
  never run. The scan lists the ones it finds. To test permissions, rollback or jobs, use a test module that turns them
  back on (look for one in the project first), or send requests to the running app.
- Application services can be endpoints without a controller file (`ConventionalControllers.Create`).
- How errors become status codes, unless the project maps them differently: `AbpValidationException` 400, not signed in
  401, no permission 403, `BusinessException` 403, `EntityNotFoundException` 404, a stale concurrency stamp 409. So a 403
  may be a business rule and not a permission: read the code in the body.
- Filters hide rows: tenant and soft delete. Set the tenant with `CurrentTenant.Change(id)`, and test as two tenants and
  as the host.
- A repository query outside a unit of work can fail with a disposed context. In tests, wrap it in
  `WithUnitOfWorkAsync`.
- Permissions are cached. After granting one directly in the database, the old answer can stay for a while.

### Node.js

- Jest and Vitest don't check types. Run `npx tsc --noEmit` as well.
- An open connection keeps the process alive after the last test. Close the app and the database in the teardown.

### Python

- Run `python -m pytest` from the project root and inside its virtual environment, or imports fail for the wrong reason.
- Django creates and drops its own test database. Check that the user in the settings may do so, and on which server.

### Java and Kotlin

- `mvn test` doesn't run `*IT` classes; `mvn verify` does when the Failsafe plugin is set up.
- Gradle skips tests whose inputs didn't change. `./gradlew test --rerun-tasks` forces them.
- Testcontainers needs Docker running.
- A `@Transactional` test rolls back at the end, so errors that appear only at commit are never seen.

### PHP

- Laravel uses `phpunit.xml` and `.env.testing`. If neither names a test database, `RefreshDatabase` wipes the one in
  `.env`. Check before the first run.

### Go

- Results are cached: `-count=1` forces a real run. `-race` finds data races and is worth it before a release.

## Dependency audits

| Stack | Command |
|---|---|
| .NET | `dotnet list package --vulnerable --include-transitive` |
| npm | `npm audit --omit=dev` |
| pnpm, Yarn | `pnpm audit --prod`, `yarn npm audit` (Yarn 2 and later) |
| Python | `pip-audit` |
| PHP | `composer audit` |
| Ruby | `bundle exec bundler-audit check --update` |
| Go | `govulncheck ./...` |
| Rust | `cargo audit` |

These read the project and ask a public database; they change nothing. `npm audit fix --force` does change things, and
can move a package to a new major version, so don't run it without asking.

## Load tests and API collections

Rule 2 in SKILL.md decides whether these may run at all.

- k6: `k6 run --vus 10 --duration 30s script.js`. Start with one user to see that the script itself works.
- Postman: `npx newman run collection.json -e environment.json`. Read the environment file first; it holds the target.
- Two requests at the same moment, for a concurrency check: start both before waiting for either (`Task.WhenAll`,
  `Promise.all`, `asyncio.gather`, `xargs -P 2`), and repeat many times.
