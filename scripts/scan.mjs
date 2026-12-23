#!/usr/bin/env node
/**
 * Lists what a back end already has for testing. Without --feature it covers the whole project: stack, features,
 * tests by type, what the tests switch off, commands, CI and testing docs. With --feature it lists the files and
 * tests of that one feature, and the command that runs them.
 *
 * Read-only. It opens files and prints a report. It never runs, installs or changes anything, and it prints the
 * names of config and env files, never their contents.
 *
 * Usage: node scan.mjs [project-folder] [--feature name]
 * Needs: Node 18 or later, no packages.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, join, posix, resolve } from 'node:path';

const args = process.argv.slice(2);
const flag = args.indexOf('--feature');
const wanted = flag >= 0 ? args.splice(flag, 2)[1] : undefined;
if (flag >= 0 && !wanted) {
  console.error('Write the feature name after --feature');
  process.exit(2);
}
const root = resolve(args[0] ?? '.');
if (!existsSync(root) || !statSync(root).isDirectory()) {
  console.error(`Not a folder: ${root}`);
  process.exit(2);
}

// ---------------------------------------------------------------------------
// What to look for
// ---------------------------------------------------------------------------

const TYPES = {
  static: 'Static checks',
  unit: 'Unit',
  integration: 'Integration (database)',
  api: 'API over HTTP',
  contract: 'Contract (API shape)',
  access: 'Access rules (permissions, tenants)',
  concurrency: 'Concurrency, repeated requests',
  jobs: 'Jobs, messages, webhooks',
  migration: 'Migration',
  performance: 'Performance / load',
  security: 'Security scans',
  languages: 'Languages and time',
  smoke: 'Smoke',
  coverage: 'Coverage tool',
};

// Folders that hold other people's code or build output.
const SKIP_DIRS = new Set([
  'node_modules', 'bower_components', 'bin', 'obj', 'dist', 'build', 'out', 'target', 'vendor', 'coverage', 'venv',
  '__pycache__', 'testresults', 'test-results', 'wwwroot',
]);
const KEEP_DOT_DIRS = new Set(['.github', '.gitlab', '.circleci', '.azuredevops']);

// [type, label, pattern]. For package.json and composer.json the pattern is tested against each dependency name;
// for every other manifest, against its text.
const TOOLS = {
  js: [
    ['static', 'ESLint', /^(eslint|@typescript-eslint\/.+)$/], ['static', 'Biome', /^@biomejs\/biome$/],
    ['static', 'TypeScript', /^typescript$/], ['unit', 'Vitest', /^vitest$/], ['unit', 'Jest', /^jest$/],
    ['unit', 'Mocha', /^mocha$/], ['unit', 'NestJS testing', /^@nestjs\/testing$/], ['api', 'Supertest', /^supertest$/],
    ['integration', 'Testcontainers', /^(testcontainers|@testcontainers\/.+)$/], ['contract', 'Pact', /^@pact-foundation\/pact$/],
    ['contract', 'Newman (Postman)', /^newman$/], ['security', 'Snyk', /^snyk$/], ['security', 'audit-ci', /^audit-ci$/],
    ['performance', 'k6', /^(k6|@types\/k6)$/], ['performance', 'Artillery', /^artillery$/], ['performance', 'autocannon', /^autocannon$/],
    ['coverage', 'coverage reporter', /^(@vitest\/coverage-.+|nyc|c8)$/],
  ],
  dotnet: [
    ['static', 'architecture tests', /Include="(NetArchTest|TngTech\.ArchUnitNET)/i],
    ['static', 'analyzers', /Include="(StyleCop|SonarAnalyzer|Roslynator)/i], ['unit', 'xUnit', /Include="xunit/i],
    ['unit', 'NUnit', /Include="NUnit"/i], ['unit', 'MSTest', /Include="MSTest/i], ['unit', 'TUnit', /Include="TUnit"/i],
    ['api', 'ASP.NET Core test host', /Include="(Microsoft\.AspNetCore\.(Mvc\.Testing|TestHost)|Volo\.Abp\.AspNetCore\.TestBase)"/i],
    ['integration', 'Testcontainers', /Include="Testcontainers/i], ['integration', 'WireMock', /Include="WireMock\.Net/i],
    ['contract', 'Pact', /Include="PactNet/i], ['performance', 'NBomber', /Include="NBomber/i],
    ['performance', 'BenchmarkDotNet', /Include="BenchmarkDotNet/i], ['coverage', 'Coverlet', /Include="coverlet\./i],
  ],
  python: [
    ['static', 'Ruff', /\bruff\b/i], ['static', 'Flake8 / Pylint', /\b(flake8|pylint)\b/i], ['static', 'mypy / Pyright', /\b(mypy|pyright)\b/i],
    ['unit', 'pytest', /\bpytest\b/i], ['unit', 'Hypothesis', /\bhypothesis\b/i], ['integration', 'Testcontainers', /\btestcontainers\b/i],
    ['contract', 'Schemathesis', /\bschemathesis\b/i], ['security', 'Bandit / pip-audit', /\b(bandit|pip-audit)\b/i],
    ['performance', 'Locust', /\blocust\b/i], ['coverage', 'coverage.py', /\b(pytest-cov|coverage)\b/i],
  ],
  jvm: [
    ['static', 'Checkstyle / SpotBugs / detekt', /\b(checkstyle|spotbugs|detekt|ktlint)\b/i], ['static', 'ArchUnit', /archunit/i],
    ['unit', 'JUnit', /\bjunit\b|useJUnitPlatform|spring-boot-starter-test/i], ['unit', 'TestNG', /\btestng\b/i],
    ['integration', 'Testcontainers', /testcontainers/i], ['api', 'REST Assured', /rest-assured/i],
    ['contract', 'Pact / Spring Cloud Contract', /au\.com\.dius\.pact|spring-cloud-contract/i],
    ['performance', 'Gatling / JMH', /\b(gatling|jmh)\b/i], ['coverage', 'JaCoCo', /jacoco/i],
  ],
  php: [
    ['static', 'PHPStan / Larastan / Psalm', /^(phpstan\/phpstan|larastan\/larastan|nunomaduro\/larastan|vimeo\/psalm)$/],
    ['static', 'Pint / PHP CS Fixer', /^(laravel\/pint|friendsofphp\/php-cs-fixer)$/], ['unit', 'PHPUnit', /^phpunit\/phpunit$/], ['unit', 'Pest', /^pestphp\/pest$/],
  ],
  ruby: [
    ['static', 'RuboCop', /\brubocop\b/], ['unit', 'RSpec', /\brspec/], ['unit', 'Minitest', /\bminitest\b/],
    ['security', 'Brakeman / bundler-audit', /\b(brakeman|bundler-audit)\b/], ['coverage', 'SimpleCov', /\bsimplecov\b/],
  ],
  go: [['unit', 'testify', /stretchr\/testify/], ['integration', 'Testcontainers', /testcontainers-go/]],
};
const JS_SERVERS = { '@nestjs/core': 'NestJS', express: 'Express', fastify: 'Fastify', koa: 'Koa', hono: 'Hono', '@hapi/hapi': 'hapi', next: 'Next.js (server side)', nuxt: 'Nuxt (server side)', '@supabase/supabase-js': 'Supabase' };
const JS_SCREENS = { '@angular/core': 'Angular', react: 'React', vue: 'Vue', svelte: 'Svelte', 'react-native': 'React Native' };

// What the application uses against what the tests use.
const APP_DATABASES = [
  ['SQL Server', /EntityFrameworkCore\.SqlServer|Microsoft\.Data\.SqlClient|"mssql"|mssql-jdbc|mssql-django|sqlsrv/i],
  ['PostgreSQL', /Npgsql|EntityFrameworkCore\.PostgreSql|"pg"|psycopg|asyncpg|org\.postgresql|jackc\/pgx|lib\/pq|gem ["']pg["']/i],
  ['MySQL', /Pomelo\.EntityFrameworkCore|EntityFrameworkCore\.MySQL|"mysql2?"|mysqlclient|pymysql|mysql-connector|go-sql-driver\/mysql/i],
];
const TEST_DATABASES = [
  ['SQLite', /\bUseSqlite\(|sqlite:\/\/|DB_CONNECTION"\s+value="sqlite"|jdbc:sqlite/i],
  ['an in-memory provider', /\bUseInMemoryDatabase\(|jdbc:h2:|pg-mem/i],
];
const SWITCHED_OFF = [
  ['Permission checks: every caller is allowed', /AddAlwaysAllowAuthorization\(|AllowAnonymousFilter\b|addFilters\s*=\s*false|\.overrideGuard\(|\bwithoutMiddleware\(|\bWithoutMiddleware\b/],
  ['Transactions: nothing is rolled back', /AddAlwaysDisableUnitOfWorkTransaction\(/],
  ['Background jobs: they are never executed', /IsJobExecutionEnabled\s*=\s*false/],
];

const CODE = /\.(cs|fs|vb|[cm]?[jt]s|py|java|kt|scala|groovy|php|go|rb|rs)$/i;
const GENERATED = /(\.g|\.designer|\.generated|ModelSnapshot|\.d)\.\w+$|(^|\/)(migrations|alembic\/versions)\//i;
const TEST_FILE = [
  /\.(spec|test|e2e-spec|int-spec)\.[cm]?[jt]s$/i,
  /(^|\/)__tests__\/[^/]+\.[cm]?[jt]s$/i,
  /(^|\/)(test_[^/]+|[^/]+_test)\.py$/i,
  /_test\.(go|rb)$/,
  /_spec\.rb$/,
  /(Test|Tests|TestCase|IT|Spec)\.(java|kt|php|scala|groovy)$/,
];
const API_TEST = /(^|\/)(tests?|spec|__tests__)\/(.*\/)?(api|e2e|functional|acceptance|http|requests?|controllers?|endpoints?|routes?|routers?|scenarios?|feature)\/|\.e2e-spec\.|(controller|endpoint|router|api)s?[._-]?(tests?|spec|it)\.\w+$|(^|\/)test_([^/]*_)?(api|routes?|router|endpoints?|http)(_[^/]*)?\.py$/i;
const INTEGRATION_TEST = /(^|\/)integration(-?tests?)?\/|IT\.(java|kt)$|\.int-spec\.|(repository|repositories|database|persistence)[._-]?(tests?|spec)\.\w+$/i;
const ENDPOINT = /(Controller|Endpoints?|Resource)\.(cs|java|kt|php|rb)$|_controller\.rb$|\.(controller|routes?|router)\.[cm]?[jt]s$|(^|\/)(controllers?|routes?|routers?|endpoints?|views)\/[^/]+\.(py|[cm]?[jt]s|go|php)$|(^|\/)(views|routes?|routers?|endpoints?|controllers?|api|urls)\.(py|[cm]?[jt]s|go)$/;

// Folder names that say how code is organised, not what it is about. "Permissions" or "Localization" can be features.
const STRUCTURE = new Set(`src source app apps lib libs internal pkg cmd main java kotlin scala resources test tests spec specs __tests__
  unit integration e2e functional feature api apis web host http httpapi rest graphql grpc v1 v2 v3 mobile admin server backend
  modules module features domains packages services service controllers controller handlers handler endpoints endpoint routes route
  routers router models model entities entity dto dtos contracts interfaces repositories repository configurations configuration config
  settings mediator commands queries validators validation mappers mapping specifications events eventhandlers jobs backgroundjobs
  workers common shared core kernel util utils helpers extensions middleware filters exceptions errors enums consts constants types
  data db database persistence infrastructure domain application domainservices views tools scripts docs properties
  options swagger dependencyinjection logging pages json hubs signalr caching cache behaviors healthchecks entityframeworkcore
  ratelimiting exceptionhandling menus bundling components`.split(/\s+/));

const CI_FILE = /^(\.github\/workflows\/[^/]+\.ya?ml|\.gitlab-ci\.ya?ml|(.*\/)?azure-pipelines[^/]*\.ya?ml|\.azuredevops\/.+\.ya?ml|(.*\/)?Jenkinsfile|bitbucket-pipelines\.ya?ml|\.circleci\/config\.ya?ml)$/i;
const RUNS_TESTS = /\b(dotnet\s+(test|vstest)|vitest|jest|mocha|pytest|tox|manage\.py\s+test|phpunit|artisan\s+test|vendor\/bin\/pest|go\s+test|rspec|rails\s+test|cargo\s+(test|nextest)|newman\s+run|k6\s+run|node\s+--test|(mvnw?|mvnd)\b.*\b(test|verify|install)|gradlew?\b.*\b(test|check|build))\b/i;
const SKIPS_TESTS = /-DskipTests|maven\.test\.skip|-x\s+test\b/;

// ---------------------------------------------------------------------------
// Collect
// ---------------------------------------------------------------------------

/** Every file under the project, with "/" separators. Folders with their own .git are listed, not entered. */
function walk() {
  const found = [];
  const nested = [];
  const pending = [''];
  while (pending.length) {
    const dir = pending.pop();
    let entries;
    try {
      entries = readdirSync(join(root, dir), { withFileTypes: true });
    } catch {
      continue; // no permission, or the folder went away
    }
    if (dir && entries.some((e) => e.name === '.git')) {
      nested.push(dir);
      continue;
    }
    for (const entry of entries) {
      const path = dir ? `${dir}/${entry.name}` : entry.name;
      const name = entry.name.toLowerCase();
      if (entry.isFile()) found.push(path);
      else if (entry.isDirectory() && !SKIP_DIRS.has(name) && (!name.startsWith('.') || KEEP_DOT_DIRS.has(name))) pending.push(path);
    }
  }
  return { allFiles: found.sort(), nested: nested.sort() };
}

const read = (path) => {
  try {
    return readFileSync(join(root, path), 'utf8').replace(/^\uFEFF/, '');
  } catch {
    return '';
  }
};
const unreadable = [];
const readJson = (path) => {
  try {
    return JSON.parse(read(path));
  } catch {
    unreadable.push(path);
    return {};
  }
};
const folder = (path) => (posix.dirname(path) === '.' ? '' : posix.dirname(path));
const inside = (dir) => (path) => dir === '' || path.startsWith(`${dir}/`);
const quote = (path) => (/\s/.test(path) ? `"${path}"` : path);
const at = (dir, command) => (dir ? `cd ${quote(dir)} && ${command}` : command);
const few = (list, max) => list.slice(0, max).join(', ') + (list.length > max ? `, and ${list.length - max} more` : '');
const withoutComments = (text) => text.split(/\r?\n/).filter((line) => !/^\s*(\/\/|\/?\*|#(?!\[))/.test(line)).join('\n');

const { allFiles, nested } = walk();
const stacks = new Map(); // label -> where it was seen
const screens = new Map(); // front ends in the same project, which this skill leaves alone
const commands = new Map(); // command -> what it runs
const manifests = []; // text of every manifest, to recognise the database
const found = Object.fromEntries(Object.keys(TYPES).map((type) => [type, { count: 0, signs: new Set() }]));
const addSign = (type, text) => found[type].signs.add(text);
const matchText = (tools, text) => tools.forEach(([type, label, pattern]) => pattern.test(text) && addSign(type, label));
const matchNames = (tools, names) => tools.forEach(([type, label, pattern]) => names.some((n) => pattern.test(n)) && addSign(type, label));

// A package.json with a screen library and no server library is a front end: its files are left out of everything.
const packages = allFiles.filter((f) => basename(f) === 'package.json').map((path) => {
  const pkg = readJson(path);
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  const screen = Object.keys(JS_SCREENS).find((dep) => deps[dep]);
  const servers = Object.keys(JS_SERVERS).filter((dep) => deps[dep]);
  // Angular lists Express only to render its own pages.
  const isScreen = screen && (screen === '@angular/core' || !servers.some((dep) => dep !== '@supabase/supabase-js'));
  return { path, pkg, deps, screen, servers, isScreen };
});
packages.filter((p) => p.isScreen).forEach((p) => screens.set(`${JS_SCREENS[p.screen]} (${p.path})`, folder(p.path)));
const hasServerManifest = allFiles.some((f) => /\.(cs|fs|vb)proj$|(^|\/)(pom\.xml|build\.gradle(\.kts)?|composer\.json|go\.mod|Gemfile|pyproject\.toml|requirements[^/]*\.txt|manage\.py)$/i.test(f));
const screenDirs = [...screens.values()].filter((dir) => dir !== '' || !hasServerManifest);
const files = allFiles.filter((f) => !screenDirs.some((dir) => inside(dir)(f)) || KEEP_DOT_DIRS.has(f.split('/')[0]));
const countNames = (pattern, list = files) => list.filter((f) => pattern.test(f)).length;

// JavaScript / TypeScript
const testScripts = new Set();
const runners = new Set();
for (const { path, pkg, deps, servers, isScreen } of packages) {
  if (isScreen) continue;
  const names = Object.keys(deps);
  servers.forEach((dep) => stacks.set(`${JS_SERVERS[dep]} ${deps[dep]}`, path));
  if (names.length && !servers.length && countNames(/\.[cm]?[jt]s$/, files.filter(inside(folder(path)))) > 3) stacks.set('Node.js', path);
  matchNames(TOOLS.js, names);
  manifests.push(JSON.stringify(deps));
  ['vitest', 'jest', 'mocha'].filter((r) => deps[r]).forEach((r) => runners.add(r));
  const locks = [['pnpm-lock.yaml', 'pnpm'], ['yarn.lock', 'yarn'], ['bun.lock', 'bun'], ['bun.lockb', 'bun']];
  const manager = locks.find(([lock]) => files.includes(posix.join(folder(path), lock)) || files.includes(lock))?.[1] ?? 'npm';
  for (const [name, command] of Object.entries(pkg.scripts ?? {})) {
    const isTest = RUNS_TESTS.test(command) || /^(test|e2e)(:|$)/.test(name);
    if (isTest) testScripts.add(name);
    if (isTest || /lint|check|audit|verify|coverage|smoke/i.test(name)) commands.set(at(folder(path), `${manager} run ${name}`), command);
  }
}

// .NET
const projectDirs = new Set();
const dotnetTests = []; // { name, path, dir, type }
const dotnetProjects = files.filter((f) => /\.(cs|fs|vb)proj$/i.test(f));
const frameworks = new Set();
for (const path of dotnetProjects) {
  const text = read(path);
  const name = basename(path).replace(/\.\w+proj$/i, '');
  projectDirs.add(folder(path));
  manifests.push(text);
  text.match(/<TargetFrameworks?>([^<]+)</i)?.[1].split(';').forEach((framework) => frameworks.add(framework.trim()));
  if (/Include="Volo\.Abp/i.test(text) && !stacks.has('ABP Framework')) stacks.set('ABP Framework', path);
  matchText(TOOLS.dotnet, text);
  if (/(^|[.\-_])(Load|Perf|Stress|Bench)\w*$/.test(name)) addSign('performance', name);
  if (!/Include="(Microsoft\.NET\.Test\.Sdk|xunit(\.v3)?|NUnit|MSTest|MSTest\.TestFramework|TUnit)"/i.test(text)) continue;
  const type = /(^|\.)(Web|Api|HttpApi|Host|Http)(\.|$)|EndToEnd|E2E|Functional|Acceptance/i.test(name) ? 'api'
    : /Integration|EntityFrameworkCore|Persistence|Database|Repositor/i.test(name) ? 'integration' : 'unit';
  dotnetTests.push({ name, path, dir: folder(path), type });
}
if (dotnetProjects.length) stacks.set(['.NET', ...[...frameworks].sort()].join(' '), `${dotnetProjects.length} project files`);

const dotnetTestOf = (path) => dotnetTests.find(({ dir }) => inside(dir)(path));
const dotnetTestFiles = files.filter((f) => /(Tests?|Specs?)\.(cs|fs|vb)$/i.test(f) && dotnetTestOf(f));
for (const project of dotnetTests) {
  let own = dotnetTestFiles.filter(inside(project.dir));
  if (!own.length) {
    own = files.filter((f) => inside(project.dir)(f) && /\.(cs|fs|vb)$/i.test(f) && /\[<?(Fact|Theory|Test|TestCase|TestMethod)\b/.test(read(f)));
    dotnetTestFiles.push(...own);
  }
  if (!own.length) continue; // a shared base library, not a test project
  found[project.type].count += own.length;
  addSign(project.type, `${project.name} (${own.length} test files)`);
  commands.set(`dotnet test ${quote(project.path)}`, 'one test project');
}
if (dotnetTests.length > 1) commands.set('dotnet test', 'all test projects');

// Python, only when it is more than a helper script or a docs tool
const pythonManifests = files.filter((f) => /^(requirements[^/]*\.txt|pyproject\.toml|setup\.(py|cfg)|Pipfile|tox\.ini)$/i.test(basename(f)));
if (files.filter((f) => f.endsWith('.py') && !/(^|\/)(docs?|tools|scripts)\//i.test(f)).length >= 3) {
  const text = pythonManifests.map(read).join('\n');
  const framework = [['Django', /\bdjango\b/i], ['FastAPI', /\bfastapi\b/i], ['Flask', /\bflask\b/i]].find(([, pattern]) => pattern.test(text))?.[0];
  stacks.set(framework ? `Python, ${framework}` : 'Python', pythonManifests[0] ?? 'by file type');
  matchText(TOOLS.python, text);
  manifests.push(text);
  if (/\bpytest\b/i.test(text)) commands.set('python -m pytest', 'all Python tests');
  else if (files.some((f) => basename(f) === 'manage.py')) commands.set('python manage.py test', 'all Django tests');
}

// Java, Kotlin
for (const path of files.filter((f) => /^(pom\.xml|build\.gradle(\.kts)?|libs\.versions\.toml)$/i.test(basename(f)))) {
  const text = read(path);
  const label = /spring-boot/.test(text) ? 'Java / Kotlin, Spring Boot' : 'Java / Kotlin';
  if (!stacks.has(label)) stacks.set(label, path);
  matchText(TOOLS.jvm, text);
  manifests.push(text);
  if (path === 'pom.xml') commands.set(files.includes('mvnw') ? './mvnw test' : 'mvn test', 'all JVM tests');
  if (/^build\.gradle/.test(path)) commands.set(files.includes('gradlew') ? './gradlew test' : 'gradle test', 'all JVM tests');
}

// PHP
for (const path of files.filter((f) => basename(f) === 'composer.json')) {
  const pkg = readJson(path);
  const names = Object.keys({ ...pkg.require, ...pkg['require-dev'] });
  const laravel = names.includes('laravel/framework');
  stacks.set(laravel ? 'PHP, Laravel' : 'PHP', path);
  matchNames(TOOLS.php, names);
  if (laravel) commands.set(at(folder(path), 'php artisan test'), 'all PHP tests');
  else if (names.includes('phpunit/phpunit')) commands.set(at(folder(path), 'vendor/bin/phpunit'), 'all PHP tests');
}

// Go, Ruby, Rust
for (const [name, label, tools, command] of [
  [/^go\.mod$/, () => 'Go', TOOLS.go, () => 'go test ./...'],
  [/^Gemfile$/, (t) => (/\brails\b/.test(t) ? 'Ruby on Rails' : 'Ruby'), TOOLS.ruby, (t) => (/\brspec/.test(t) ? 'bundle exec rspec' : 'bundle exec rake test')],
  [/^Cargo\.toml$/, () => 'Rust', [], () => 'cargo test'],
]) {
  for (const path of files.filter((f) => name.test(basename(f)))) {
    const text = read(path);
    if (!stacks.has(label(text))) stacks.set(label(text), path);
    matchText(tools, text);
    manifests.push(text);
    commands.set(at(folder(path), command(text)), 'all tests of this package');
  }
}

// Test files, except .NET, which is counted per project above
const otherTestFiles = files.filter((f) => TEST_FILE.some((pattern) => pattern.test(f)));
for (const path of otherTestFiles) found[API_TEST.test(path) ? 'api' : INTEGRATION_TEST.test(path) ? 'integration' : 'unit'].count += 1;
const testFiles = [...dotnetTestFiles, ...otherTestFiles];
const isTest = new Set(testFiles);
const autoApi = files.some((f) => /Module\.cs$/.test(f) && !dotnetTestOf(f) && /ConventionalControllers\s*\.?\s*Create\(/.test(withoutComments(read(f))));
const endpoints = files.filter((f) => (ENDPOINT.test(f) || (autoApi && /(^|\/)[^I/][^/]*AppService\.cs$/.test(f))) && !isTest.has(f) && !dotnetTestOf(f));

// Other signs, from file names
for (const [type, pattern, label] of [
  ['access', /permission|authori[sz]|access-?(control|rule)|security|tenant/i, 'permissions, security or tenants'],
  ['concurrency', /concurren|race|idempot|parallel|double-?(book|submit|spend)|duplicate/i, 'concurrency or repeated requests'],
  ['jobs', /job|worker|webhook|queue|consumer|outbox|scheduler/i, 'jobs, workers or webhooks'],
  ['migration', /migration/i, 'migrations'],
  ['languages', /locali[sz]ation|culture|translation|time-?zone|utc/i, 'languages or time zones'],
  ['smoke', /smoke|health/i, 'smoke or health'],
]) {
  const count = testFiles.filter((f) => pattern.test(basename(f))).length;
  if (count) addSign(type, `${count} test file(s) named after ${label}`);
}
const performanceFiles = files.filter((f) => /(^|\/)(load-?tests?|perf(ormance)?-tests?|stress-?tests?|benchmarks?|k6|jmeter|locust|gatling)\/.+\.(js|ts|py|jmx|scala|cs|ya?ml)$|\.jmx$|(^|\/)(locustfile\.py|k6[^/]*\.[jt]s|artillery[^/]*\.ya?ml)$/i.test(f));
if (performanceFiles.length) {
  found.performance.count += performanceFiles.length;
  addSign('performance', few(performanceFiles, 3));
}
const collections = countNames(/\.postman_collection\.json$/i);
if (collections) addSign('contract', `${collections} Postman collection(s), run by hand unless Newman is set up`);
for (const [pattern, label] of [
  [/^\.github\/dependabot\.ya?ml$/, 'Dependabot'], [/(^|\/)renovate\.json5?$/, 'Renovate'], [/(^|\/)\.?gitleaks\.toml$/, 'Gitleaks'],
  [/(^|\/)sonar-project\.properties$/, 'Sonar'],
]) if (files.some((f) => pattern.test(f))) addSign('security', label);
if (endpoints.length) addSign('api', `${endpoints.length} files with endpoints in the app`);
if (autoApi) addSign('api', 'ABP publishes the application services as endpoints');

// What the tests switch off or replace. In .NET this sits in the shared base classes; elsewhere in the tests themselves.
const inTests = (f) => dotnetTestOf(f) || isTest.has(f) || /(^|\/)(tests?|spec|__tests__)\//i.test(f);
const setupFiles = files.filter((f) => (/\.(cs|fs|vb)$/i.test(f) ? inTests(f) && !isTest.has(f) : CODE.test(f) && inTests(f)) || /(^|\/)(conftest\.py|phpunit\.xml(\.dist)?)$/.test(f) || /(^|\/)src\/test\/resources\/.+\.(ya?ml|properties)$/.test(f));
const switchedOff = new Map(); // what -> files
const databases = new Set();
for (const path of setupFiles.slice(0, 1500)) {
  const text = withoutComments(read(path));
  for (const [label, pattern] of SWITCHED_OFF) if (pattern.test(text)) switchedOff.set(label, [...(switchedOff.get(label) ?? []), path]);
  for (const [label, pattern] of TEST_DATABASES) if (pattern.test(text)) databases.add(label);
}
const manifestText = manifests.join('\n');
const appDatabases = APP_DATABASES.filter(([, pattern]) => pattern.test(manifestText)).map(([label]) => label);

// CI
const ciFiles = allFiles.filter((f) => CI_FILE.test(f));
const ciWithTests = [];
for (const path of ciFiles) {
  const lines = read(path).split(/\r?\n/).filter((line) => !/^\s*(#|\/\/)/.test(line));
  const runsScript = (line) => [...line.matchAll(/\b(?:npm|pnpm|yarn|bun)\s+(?:run\s+|run-script\s+)?([\w:.-]+)/g)].some(([, name]) => name === 't' || name === 'test' || testScripts.has(name));
  if (lines.some((line) => (RUNS_TESTS.test(line) && !SKIPS_TESTS.test(line)) || runsScript(line))) ciWithTests.push(path);
  for (const [pattern, label] of [[/codeql/i, 'CodeQL'], [/semgrep/i, 'Semgrep'], [/trivy/i, 'Trivy'], [/gitleaks/i, 'Gitleaks'], [/zaproxy|zap-/i, 'OWASP ZAP']]) {
    if (pattern.test(lines.join('\n'))) addSign('security', `${label} in CI`);
  }
}

// ---------------------------------------------------------------------------
// Features: what the code is about, taken from its folders
// ---------------------------------------------------------------------------

const plain = (text) => text.toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]/g, '').replace(/ies$/, 'y').replace(/s$/, '');
const sources = files.filter((f) => CODE.test(f) && !isTest.has(f) && !inTests(f) && !GENERATED.test(f) && !/(^|\/)(tools|scripts|docs?|load-?tests?|tmp|temp|samples?|examples?)\//i.test(f));

/** The first folder of a path that isn't a project folder or a structural name. */
function featureFolder(path, structural) {
  const parts = path.split('/').slice(0, -1);
  for (let i = 0; i < parts.length; i += 1) {
    if (projectDirs.has(parts.slice(0, i + 1).join('/')) || structural.has(parts[i].toLowerCase())) continue;
    return parts[i];
  }
  return undefined;
}
/** Features with their source and test files. One folder that holds nearly everything is a root package, not a feature. */
function listFeatures() {
  const structural = new Set(STRUCTURE);
  for (let round = 0; round < 6; round += 1) {
    const features = new Map();
    for (const path of sources) {
      const name = featureFolder(path, structural);
      if (!name) continue;
      const key = plain(name) || name;
      if (!features.has(key)) features.set(key, { name, sources: [], tests: [] });
      features.get(key).sources.push(path);
    }
    const placed = [...features.values()].reduce((sum, f) => sum + f.sources.length, 0);
    const root = [...features.values()].find((f) => f.sources.length > 0.8 * placed && f.sources.some((s) => s.split('/').length - s.split('/').indexOf(f.name) > 2));
    if (root && placed > 3) {
      structural.add(root.name.toLowerCase());
      continue;
    }
    for (const path of testFiles) {
      const own = features.get(plain(featureFolder(path, structural) ?? ''));
      if (own) own.tests.push(path);
      else {
        const name = plain(basename(path).replace(/\.\w+$/, ''));
        const key = [...features.keys()].filter((k) => k.length > 2 && name.includes(k)).sort((a, b) => b.length - a.length)[0];
        if (key) features.get(key).tests.push(path);
      }
    }
    // Flat projects keep every controller in one folder: take the features from the file names.
    if (features.size < 2) {
      for (const path of endpoints) {
        const name = basename(path).replace(/\.\w+$/, '').replace(/[._-]?(controller|routes?|router|endpoints?|resource|views)$/i, '');
        if (name && plain(name) !== 'index' && !features.has(plain(name))) features.set(plain(name), { name, sources: [], tests: [] });
      }
      for (const [key, feature] of features) {
        const belongs = (f) => plain(basename(f).replace(/\.\w+$/, '')).includes(key);
        feature.sources = [...new Set([...feature.sources, ...sources.filter(belongs)])];
        feature.tests = [...new Set([...feature.tests, ...testFiles.filter(belongs)])];
      }
    }
    return [...features.values()].filter((f) => f.sources.length).sort((a, b) => b.sources.length - a.sources.length || a.name.localeCompare(b.name));
  }
  return [];
}
const features = listFeatures();
/** The largest folders inside a big feature, to name one of them instead of the whole. */
function partsOf(feature) {
  if (feature.sources.length < 100) return '';
  const parts = new Map();
  for (const path of feature.sources) {
    const folders = path.split('/').slice(0, -1);
    const own = folders.findIndex((name) => plain(name) === plain(feature.name));
    const inner = own < 0 ? undefined : folders.slice(own + 1).find((name) => !STRUCTURE.has(name.toLowerCase()) && plain(name) !== plain(feature.name));
    if (inner) parts.set(inner, (parts.get(inner) ?? 0) + 1);
  }
  return few([...parts].filter(([, count]) => count > 4).sort((a, b) => b[1] - a[1]).map(([name, count]) => `${name} ${count}`), 8);
}

// ---------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------

const out = [];
const section = (title, lines) => lines.length && out.push('', `## ${title}`, ...lines);
const depth = (path) => path.split('/').length;
const shallowFirst = (a, b) => depth(a) - depth(b) || a.localeCompare(b);

if (wanted) reportFeature();
else reportProject();
console.log(out.join('\n'));

/** The files, tests and commands of one feature. */
function reportFeature() {
  const key = plain(wanted);
  const inFolder = (f) => f.split('/').slice(0, -1).some((part) => !projectDirs.has(part) && plain(part) === key);
  const inName = (f) => plain(basename(f).replace(/\.\w+$/, '')).includes(key) || f.split('/').slice(0, -1).some((part) => plain(part).includes(key));
  const candidates = files.filter((f) => (CODE.test(f) || /\.(sql|md)$/i.test(f)) && !GENERATED.test(f));
  let mine = candidates.filter((f) => key && (inFolder(f) || inName(f)));
  if (!mine.length) {
    const close = features.filter((f) => plain(f.name).includes(key.slice(0, 4)) || key.includes(plain(f.name))).map((f) => f.name);
    out.push(`Nothing in this project is named "${wanted}".`);
    if (close.length) out.push(`Close names: ${few(close, 10)}`);
    out.push(`Features: ${few(features.map((f) => f.name), 40)}`);
    process.exitCode = 1;
    return;
  }
  const tests = mine.filter((f) => isTest.has(f));
  const groups = new Map([
    ['Docs', (f) => /\.md$/i.test(f)],
    ['Endpoints', (f) => endpoints.includes(f)],
    ['Jobs, messages, webhooks', (f) => /(job|worker|consumer|webhook|eventhandler|listener|subscriber)s?\.\w+$/i.test(f)],
    ['Input checks', (f) => /(validator|validation|schema|request)s?\.(cs|java|kt|py|php|[cm]?[jt]s|rb)$/i.test(f)],
    ['Rules and services', (f) => /(handler|service|usecase|manager|polic(y|ie)|rule|calculator|specification)s?\.\w+$/i.test(f)],
    ['Data', (f) => /\/(entities|models?|repositories|configurations)\/|(repositor(y|ies)|configuration|dbcontext)\.\w+$|\.sql$/i.test(f)],
    ['Input and output shapes', (f) => /\/(dtos?|contracts?|mediator|events?)\/|(dto|command|quer(y|ie)|response|eto)s?\.\w+$/i.test(f)],
  ]);
  out.push(`# Feature: ${wanted}`, '', 'Found by folder and file name. Follow the calls from the endpoints and jobs to find what has another name.');
  const rest = new Set(mine.filter((f) => !isTest.has(f) && !(inTests(f) && CODE.test(f))));
  const total = rest.size;
  const lines = [];
  for (const [title, belongs] of groups) {
    const group = [...rest].filter(belongs).sort(shallowFirst);
    group.forEach((f) => rest.delete(f));
    if (group.length) lines.push(`- ${title} (${group.length}): ${few(group, 6)}`);
  }
  if (rest.size) lines.push(`- Other (${rest.size}): ${few([...rest].sort(shallowFirst), 6)}`);
  section(`Files (${total})`, lines);
  section(`Tests (${tests.length} files)`, tests.length ? [`- ${few(tests, 12)}`] : ['- None with this name.']);

  // The name as the tests write it, for their filter
  const asWritten = (text) => text.match(new RegExp([...key].join('[\\s_-]*'), 'i'))?.[0];
  const spelled = tests.map((f) => asWritten(basename(f)) ?? asWritten(f)).find(Boolean) ?? wanted;
  const run = [];
  for (const project of dotnetTests) if (tests.some(inside(project.dir))) run.push(`dotnet test ${quote(project.path)} --filter "FullyQualifiedName~${spelled}"`);
  const other = tests.filter((f) => !dotnetTestOf(f));
  const of = (pattern) => other.filter((f) => pattern.test(f));
  if (of(/\.py$/).length) run.push(`python -m pytest ${few(of(/\.py$/).map(quote), 6).replace(/, and .*/, '').replace(/, /g, ' ')}`);
  if (of(/\.[cm]?[jt]s$/).length) run.push(runners.has('vitest') ? `npx vitest run ${spelled}` : runners.has('jest') ? `npx jest ${spelled}` : `node --test ${of(/\.[cm]?[jt]s$/).slice(0, 6).map(quote).join(' ')}`);
  if (of(/\.(java|kt)$/).length) run.push(files.includes('pom.xml') ? `${files.includes('mvnw') ? './mvnw' : 'mvn'} test -Dtest="*${spelled}*"` : `./gradlew test --tests "*${spelled}*"`);
  if (of(/\.php$/).length) run.push(stacks.has('PHP, Laravel') ? `php artisan test --filter=${spelled}` : `vendor/bin/phpunit --filter ${spelled}`);
  if (of(/\.go$/).length) run.push(`go test ${[...new Set(of(/\.go$/).map((f) => `./${folder(f)}`))].slice(0, 6).join(' ')}`);
  if (of(/_spec\.rb$/).length) run.push(`bundle exec rspec ${of(/_spec\.rb$/).slice(0, 6).join(' ')}`);
  section('Run its tests', run.map((command) => `- \`${command}\``));
  section('Switched off in the tests (a passing test says nothing about these)', switchedOffLines());
}

function switchedOffLines() {
  const lines = [...switchedOff].map(([label, where]) => `- ${label} (${few(where, 2)})`);
  const different = [...databases].filter((name) => !appDatabases.includes(name));
  if (different.length && appDatabases.length) lines.push(`- Database: tests use ${different.join(' and ')}, the app uses ${appDatabases.join(' and ')}`);
  return lines;
}

/** Everything about the whole project. */
function reportProject() {
  out.push(`# Back-end test scan: ${basename(root)}`);
  if (!stacks.size && nested.length) {
    section('This folder holds separate projects. Scan each one', nested.map((dir) => `- ${dir}`));
    return;
  }
  if (!stacks.size && screens.size) {
    out.push('', `This looks like a front end: ${[...screens.keys()].join(', ')}. This skill tests back ends.`);
    return;
  }
  out.push('', 'Leads, not conclusions. "None seen" means this scan found no sign of it, not that it does not exist.');
  section('Stack', [
    ...(stacks.size ? [...stacks].map(([label, where]) => `- ${label} (${where})`) : ['- Not recognised. Look at the files by hand.']),
    ...(appDatabases.length ? [`- Database: ${appDatabases.join(', ')}`] : []),
    ...(screens.size ? [`- Left out, because it is a front end: ${[...screens.keys()].join(', ')}`] : []),
  ]);
  section('Separate projects inside this folder (scan each one)', nested.map((dir) => `- ${dir}`));
  const untested = features.filter((f) => !f.tests.length);
  section(`Features (${features.length}), from folder names`, features.length ? [
    '| Feature | Source files | Test files | Largest parts |', '|---|---|---|---|',
    ...features.slice(0, 40).map((f) => `| ${f.name} | ${f.sources.length} | ${f.tests.length || '-'} | ${partsOf(f)} |`),
    ...(features.length > 40 ? [`And ${features.length - 40} smaller ones: ${few(features.slice(40).map((f) => f.name), 40)}`] : []),
  ] : []);
  section('Test types', [
    '| Type | Files | Signs |', '|---|---|---|',
    ...Object.entries(TYPES).map(([type, label]) => {
      const { count, signs } = found[type];
      return `| ${label} | ${count || '-'} | ${signs.size ? few([...signs], 6) : count ? 'by file name' : 'none seen'} |`;
    }),
  ]);
  section('Switched off or replaced in the tests (a passing test says nothing about these)', switchedOffLines());
  const commandLines = [...commands].map(([command, what]) => `- \`${command}\`: ${what}`);
  section('Commands found', commandLines.length > 30 ? [...commandLines.slice(0, 30), `- and ${commandLines.length - 30} more`] : commandLines);
  section('CI', ciFiles.length ? [`- Files: ${few(ciFiles, 8)}`, `- Run tests: ${ciWithTests.length ? few(ciWithTests, 8) : 'none seen'}`] : ['- No CI file seen.']);

  const guides = files.filter((f) => /^(AGENTS|CLAUDE|CONTRIBUTING|TESTING)\.md$/i.test(f) || /(^|\/)(testing|tests?\/README)\.md$/i.test(f)).sort(shallowFirst);
  const testDocs = files.filter((f) => /\.mdx?$/i.test(f) && /(test|qa|uat)[-_ ]?(plan|cases?|guide|flows?|scenarios?|checklist|report)|testing-/i.test(basename(f)) && !guides.includes(f)).sort(shallowFirst);
  const rules = files.filter((f) => /\.mdx?$/i.test(f) && /(rules?|requirements?|specifications?|srs|brd|workflows?|permissions?|polic(y|ies))\.mdx?$/i.test(basename(f)) && !guides.includes(f)).sort(shallowFirst);
  const reportDirs = [...new Set(files.filter((f) => /(^|\/)test-?(reports?|runs?)\/[^/]+\.md$/i.test(f)).map(folder))];
  section('Read first', [
    ...(guides.length ? [`- Guides: ${few(guides, 8)}`] : []),
    ...(testDocs.length ? [`- Test plans and cases (${testDocs.length}): ${few(testDocs, 6)}`] : []),
    ...(rules.length ? [`- Where business rules may be written (${rules.length}): ${few(rules, 8)}`] : []),
    ...(reportDirs.length ? [`- Folders with earlier test reports: ${few(reportDirs, 4)}`] : []),
  ]);
  const targets = files.filter((f) => /^\.env(\..+)?$|^appsettings[^/]*\.json$|^application[^/]*\.(ya?ml|properties)$|^local\.settings\.json$|^docker-compose[^/]*\.ya?ml$|^compose\.ya?ml$|^phpunit\.xml(\.dist)?$|^ormconfig\.\w+$|^knexfile\.\w+$|^settings\.py$/i.test(basename(f))).sort(shallowFirst);
  section('Decides where tests point (check before running anything that writes data)', targets.length ? [`- ${few(targets, 12)}`] : []);

  const worth = [];
  if (!testFiles.length) worth.push('No test files seen.');
  if (!ciFiles.length) worth.push('No CI file seen, so nothing runs the tests automatically here.');
  else if (!ciWithTests.length) worth.push(`CI has ${ciFiles.length} file(s) and none of them calls a test command, so code with failing tests can still be deployed.`);
  const migrations = countNames(/(^|\/)(migrations|alembic\/versions|db\/migrat(e|ion)|flyway|liquibase)\/.+\.(cs|sql|py|rb|php|js|ts|xml|ya?ml)$/i);
  if (migrations && !found.integration.count) worth.push(`There are ${migrations} database migration file(s) and no integration test files.`);
  if (endpoints.length && !found.api.count) worth.push(`There are ${endpoints.length} files with endpoints and no tests over HTTP.`);
  if (testFiles.length && untested.length) worth.push(`${untested.length} feature(s) have no test file under their name: ${few(untested.map((f) => f.name), 12)}.`);
  section('Worth checking', worth.map((line) => `- ${line}`));
  section('Could not read', unreadable.map((path) => `- ${path}`));
}
