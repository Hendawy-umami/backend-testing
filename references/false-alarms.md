# What looks like a back-end bug and usually isn't

Read this before you confirm a problem. Each row is a reason to look once more, not a reason to drop the problem: check
it, and keep the problem if the check doesn't explain it away.

## The answer looks wrong

| You see | Check first |
|---|---|
| 401 | The token expired, or was issued for another audience or environment |
| 403 | The test user really has the role, and the permission was granted in this database. In ABP, a business rule that says no also answers 403 by default: read the error code in the body |
| 404 for a record you can see in the database | The tenant filter, the soft-delete filter, or the record belongs to someone else. This may be the right answer |
| 429 | The rate limit. Your own test loop probably caused it |
| 400 | The request body: a field name, an enum as text or number, a date format, a missing header |
| 409 | A row left over from an earlier run |
| 500 on the first call | Migrations not applied, seed data missing, a setting that has no value here |
| 502, 503, a refused connection | The API or a service behind it isn't running, or is still starting |
| A certificate error on localhost | The development certificate, not the API |
| An empty list | The filters above, the wrong tenant, or a page number that starts from 0 |
| A list in a different order each time | The query has no sort. That is a problem only if the order was promised |

## Nothing happened

| You see | Check first |
|---|---|
| The e-mail, notification or file never came | The worker process is running, jobs are switched on, and the job didn't fail and wait for a retry |
| A permission or setting changed but the old one still applies | A cache. Wait for it to expire, or clear it, then look again |
| The webhook had no effect | The provider's test mode sends to the address you think it does |

## The numbers look wrong

| You see | Check first |
|---|---|
| A time is off by a few whole hours | UTC against local time, in the test as well as in the code |
| A date is off by one day | The same, near midnight |
| A total is off by 0.01 | Where the rule says to round: each line, or the total |
| Slow | The first call after start-up, a debug build, a remote database, or logging turned up |

## The test fails, not the product

| You see | Check first |
|---|---|
| It fails only together with other tests | Shared data, static state, or a fixed id. Run it alone |
| It fails only at night, at month end or on one machine | The real clock, the time zone or the language of the machine |
| A mock method is missing or returns nothing | The interface changed and the mock didn't |
| The expected value differs from what the docs say now | The rule changed and the test wasn't updated. The docs and the history of the file tell you which is newer |
| It passes on SQLite and fails on the real engine, or the reverse | The engines differ. The result on the production engine is the one that counts |
| The code you are reading doesn't match what happened | An old build. Build again, without `--no-build` |

## It can't happen

| You see | Check first |
|---|---|
| A method that doesn't check its input | Who calls it. A validator at the endpoint may already refuse that input. Send the bad input over HTTP and look |
| Two requests could create a duplicate | A unique index may refuse the second. Send them together and look at the rows |
| Null isn't handled | Whether the column or the contract allows null at all |
| A method with a bug that nobody calls | Search for its callers. Dead code is not a problem for users |
