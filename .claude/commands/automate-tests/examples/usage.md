# Usage Examples

## Basic Usage

### Example 1: Generate Tests Only

```bash
/automate-tests EPS-1234
```

This will:
1. Collect acceptance criteria from Jira
2. Scan code for test selectors
3. Generate test files

**Output:**
- `tests/e2e/EPS-1234.spec.ts`
- `tests/api/EPS-1234.test.ts`
- `tests/unit/EPS-1234.test.ts`

### Example 2: Generate and Execute Tests

```bash
/automate-tests EPS-1234 --run-tests
```

This will:
1. Collect ACs and generate tests (Phase 1-2)
2. Execute all tests (Phase 3)
3. Generate reports (Phase 4)
4. Suggest verification steps (Phase 5)

**Output:**
- Test files
- Test results in `.ac-verification/EPS-1234/test-results/`
- Reports in `.ac-verification/EPS-1234/reports/`

### Example 3: Use Existing ACs

```bash
/automate-tests EPS-1234 --skip-collect --run-tests
```

Skips AC collection and uses existing `.ac-verification/EPS-1234/ac-checklist.md`

### Example 4: Specific Frameworks

```bash
/automate-tests EPS-1234 --run-tests --frameworks=playwright,jest
```

Only generates and runs tests for Playwright and Jest (skips others).

### Example 5: Specific Report Formats

```bash
/automate-tests EPS-1234 --run-tests --report-format=html,junit
```

Only generates HTML and JUnit reports (skips Markdown and JSON).

### Example 6: CI Mode

```bash
/automate-tests EPS-1234 --ci --run-tests
```

Runs in non-interactive mode suitable for CI/CD pipelines.

### Example 7: Dry Run

```bash
/automate-tests EPS-1234 --dry-run
```

Generates tests but doesn't execute them.

## Advanced Usage

### Full Workflow with All Options

```bash
/automate-tests EPS-1234 \
  --run-tests \
  --frameworks=playwright,jest,supertest \
  --report-format=html,junit,markdown,json
```

### CI/CD Pipeline

```bash
# In GitHub Actions or Jenkins
TICKET=$(git log -1 --pretty=%B | grep -oE '[A-Z]+-[0-9]+')
/automate-tests $TICKET --ci --run-tests --report-format=junit,html
```

## Real-World Scenarios

### Scenario 1: Feature Development Workflow

```bash
# 1. Start feature development
git checkout -b feature/EPS-1234

# 2. Generate tests (no execution yet)
/automate-tests EPS-1234

# 3. Implement feature
# ... write your code ...

# 4. Run tests
/automate-tests EPS-1234 --skip-collect --run-tests

# 5. View results
open .ac-verification/EPS-1234/reports/index.html

# 6. Fix failures and re-run
/automate-tests EPS-1234 --skip-collect --run-tests

# 7. When all pass, verify and post to Jira
/verify-ac EPS-1234
/post-to-jira EPS-1234
```

### Scenario 2: Bug Fix Verification

```bash
# 1. Create bug fix branch
git checkout -b bugfix/EPS-5678

# 2. Generate tests for bug reproduction
/automate-tests EPS-5678

# 3. Tests should fail (reproducing the bug)
/automate-tests EPS-5678 --skip-collect --run-tests

# 4. Fix the bug
# ... fix code ...

# 5. Verify tests now pass
/automate-tests EPS-5678 --skip-collect --run-tests

# 6. Post results
/post-to-jira EPS-5678
```

### Scenario 3: PR Review

```bash
# Reviewer checks out PR branch
git checkout pr/feature/EPS-1234

# Run automated tests
/automate-tests EPS-1234 --skip-collect --run-tests

# View HTML report
open .ac-verification/EPS-1234/reports/index.html

# Check AC coverage
cat .ac-verification/EPS-1234/reports/SUMMARY.md
```

### Scenario 4: Nightly CI Build

```bash
# In CI cron job
for ticket in $(git log --since="24 hours ago" --pretty=%B | grep -oE '[A-Z]+-[0-9]+' | sort -u); do
  /automate-tests $ticket --ci --run-tests --report-format=html,junit
done

# Aggregate results
./scripts/aggregate-nightly-results.sh
```

## Output Examples

### Console Output (Successful Run)

```
╔═══════════════════════════════════════════════════════════╗
║     E2E Test Automation Agent                             ║
║     Orchestrating test automation workflow...             ║
╚═══════════════════════════════════════════════════════════╝

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Phase 1/5: Collecting Acceptance Criteria
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

🔧 Invoking /collect-ac EPS-1234...
✅ Collected 5 acceptance criteria from Jira

🔍 Scanning codebase for test selectors...
✅ Found 342 selectors (87% coverage)
   • Buttons: 45
   • Inputs: 78
   • Forms: 23

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Phase 2/5: Generating Test Cases
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

🔧 Invoking /generate-e2e-tests EPS-1234...

✅ Generated 3 test files:
   • tests/e2e/EPS-1234.spec.ts
   • tests/api/EPS-1234.test.ts
   • tests/unit/EPS-1234.test.ts

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Phase 3/5: Executing Tests
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

🎭 Running Playwright tests...

   ✓ AC #1: User receives verification email (5.2s)
   ✓ AC #2: Code expires after 15 minutes (2.1s)
   ✓ AC #3: Success notification shown (3.8s)
   ✓ AC #4: Page loads in under 2 seconds (1.9s)
   ✓ AC #5: Accessible on mobile devices (4.1s)

Playwright: 5 passed, 0 failed (17.1s)

🧪 Running Jest tests...

   ✓ AC #1 (API): Send verification email (234ms)
   ✓ AC #2 (API): Expired code returns 401 (156ms)
   ✓ AC #2 (Unit): Expiration logic (45ms)

Jest: 3 passed (435ms)

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📊 Total: 8 tests
✅ Passed: 8
❌ Failed: 0
📈 Pass Rate: 100.0%
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Phase 4/5: Generating Reports
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

   Generating HTML report...
   Generating JUNIT report...
   Generating MARKDOWN report...
   Generating JSON report...

✅ Reports generated:
   • HTML: .ac-verification/EPS-1234/reports/index.html
   • JUNIT: .ac-verification/EPS-1234/reports/junit.xml
   • MARKDOWN: .ac-verification/EPS-1234/reports/SUMMARY.md
   • JSON: .ac-verification/EPS-1234/reports/results.json

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Phase 5/5: Verification & Jira Integration
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

📝 Test results ready for verification
   Run: /verify-ac EPS-1234

💬 To post results to Jira, run:
   /post-to-jira EPS-1234

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
✨ Test Automation Complete: EPS-1234
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

📋 Phase 1: Data Collection
   ✅ Collected 5 acceptance criteria
   ✅ Scanned 342 selectors (87% coverage)

🧪 Phase 2: Test Generation
   ✅ Generated 3 test files

🚀 Phase 3: Test Execution
   ✅ Executed 8 tests in 17.5s
   ✅ 8 passed, 0 failed

📊 Phase 4: Report Generation
   ✅ Created 4 report formats

📝 Next Steps:
   1. View HTML report: open .ac-verification/EPS-1234/reports/index.html
   2. Mark ticket as "Ready for QA"

📦 Output Files:
   • AC Checklist: .ac-verification/EPS-1234/ac-checklist.md
   • Test Files: tests/e2e/EPS-1234.spec.ts, tests/api/EPS-1234.test.ts, tests/unit/EPS-1234.test.ts
   • HTML Report: .ac-verification/EPS-1234/reports/index.html
   • JUnit XML: .ac-verification/EPS-1234/reports/junit.xml
   • Markdown: .ac-verification/EPS-1234/reports/SUMMARY.md
```

### HTML Report Preview

The HTML report includes:

1. **Executive Summary**
   - Total tests: 8
   - Passed: 8 ✅
   - Failed: 0
   - Pass rate: 100%

2. **AC Coverage Matrix**
   | AC | Status | Tests | Passed | Failed |
   |---|---|---|---|---|
   | AC1: User receives email | ✅ PASSED | 2 | 2 | 0 |
   | AC2: Code expires | ✅ PASSED | 2 | 2 | 0 |
   | AC3: Notification shown | ✅ PASSED | 1 | 1 | 0 |
   | AC4: Page loads < 2s | ✅ PASSED | 1 | 1 | 0 |
   | AC5: Accessible | ✅ PASSED | 1 | 1 | 0 |

3. **Framework Breakdown**
   - Playwright: 5/5 passed (17.1s)
   - Jest: 3/3 passed (0.4s)

4. **Code Coverage**
   - Lines: 87.2%
   - Statements: 85.6%
   - Functions: 90.1%
   - Branches: 78.3%

5. **Detailed Test Results**
   - Each test with status, duration, screenshots
   - Stack traces for failures
   - Videos for E2E tests

### Markdown Report Preview

```markdown
# ✅ Test Results: EPS-1234

## 📊 Summary

- **Total Tests:** 8
- **Passed:** 8 ✅
- **Failed:** 0 ❌
- **Pass Rate:** 100.0%
- **Duration:** 17.5s

## 🎯 Acceptance Criteria Coverage

| AC | Status | Tests | Passed | Failed |
|---|---|---|---|---|
| AC1: User receives email | ✅ PASSED | 2 | 2 | 0 |
| AC2: Code expires | ✅ PASSED | 2 | 2 | 0 |
| AC3: Notification shown | ✅ PASSED | 1 | 1 | 0 |
| AC4: Page loads < 2s | ✅ PASSED | 1 | 1 | 0 |
| AC5: Accessible | ✅ PASSED | 1 | 1 | 0 |

## 📦 By Framework

### Playwright
- Total: 5
- Passed: 5 ✅
- Failed: 0 ❌
- Duration: 17.1s

### Jest
- Total: 3
- Passed: 3 ✅
- Failed: 0 ❌
- Duration: 0.4s

## 📈 Code Coverage

- **Lines:** 87.2%
- **Statements:** 85.6%
- **Functions:** 90.1%
- **Branches:** 78.3%

---
_Generated by E2E Test Automation Agent on 2026-03-23 10:30:00_
```

## Tips

### Performance Optimization

```bash
# Run tests in parallel
/automate-tests EPS-1234 --run-tests --workers=4

# Skip slow tests
/automate-tests EPS-1234 --run-tests --skip-slow

# Only run changed tests
/automate-tests EPS-1234 --run-tests --only-changed
```

### Debugging

```bash
# Run with verbose logging
/automate-tests EPS-1234 --run-tests --verbose

# Run with debug mode
/automate-tests EPS-1234 --run-tests --debug

# Check logs
cat .ac-verification/EPS-1234/.automation-log.txt
```

### Integration

```bash
# Post to Slack after completion
/automate-tests EPS-1234 --run-tests && \
  slack-cli post -c qa-results -f .ac-verification/EPS-1234/reports/SUMMARY.md

# Email report
/automate-tests EPS-1234 --run-tests && \
  mail -s "Test Results: EPS-1234" qa-team@example.com < .ac-verification/EPS-1234/reports/SUMMARY.md
```
