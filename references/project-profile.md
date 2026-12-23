# The project's own TESTING.md

This skill is the same for every back end. What is special about one project goes in a `TESTING.md` at that project's root,
and it wins over the skill. Create or change it only after the user agrees.

Write only what you ran or read, and leave out a heading that has nothing under it. Never put a password, token or
connection string in it: name the setting or the place where it is kept.

If the project already has a testing document (for example `docs/testing.md`), add to that one instead of starting a
second.

## Template

```markdown
# Testing <project>

_Last checked: <date>_

## Run the tests

| What | Command | Takes | Needs |
|---|---|---|---|
| Fast tests | | | |
| All tests | | | |
| Against the running API | | | |

## Environments

| Name | API address | Database behind it | Tests may change data? |
|---|---|---|---|
| Local | | | |
| Staging | | | |

## Test accounts

Which roles and tenants exist, and where to get the sign-in details (not the details themselves).

## What the tests switch off

Permission checks, transactions, jobs, another database engine; and how to test with them on.

## Traps

What surprised someone before: a setting that must be on, a rate limit, a second process that has to run, a service that
sends real e-mails.

## Known failures

| Test | Since | Why | Owner |
|---|---|---|---|

## What we don't test, and why
```
