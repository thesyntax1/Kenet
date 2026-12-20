## What this changes

<!-- One paragraph. Link the issue: Closes #123 -->

## How it was verified

<!-- Real commands and real results. "Ran python scripts/verify.py --tests: 649 passed, 34 skipped" beats "tests pass". -->

- [ ] `python scripts/verify.py --tests` passes locally
- [ ] New behaviour has a test that fails without this change
- [ ] No secrets, cookies, tokens or personal paths added
- [ ] `arena/web/static/js/` edited (never `app.js` directly) and rebuilt

## Risk

<!-- What could break, who is affected, and how it is rolled back. -->
