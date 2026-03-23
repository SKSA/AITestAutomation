---
name: /automate-tests
argument-hint: '[JIRA-TICKET] [--run-tests] [--frameworks=playwright,jest] [--report-format=html,junit,markdown] [--ci] [--dry-run] [--skip-collect]'
description: End-to-end test automation workflow - collect ACs, generate tests, execute, and create reports
mode: single-agent
dependencies:
  - jira CLI (optional)
  - Playwright or Cypress (for E2E)
  - Jest or Vitest (for unit tests)
---

# E2E Test Automation Agent

## Purpose
Unified workflow that automates the entire testing lifecycle:
1. **Collects acceptance criteria** from Jira tickets and Figma designs
2. **Generates test cases** based on those acceptance criteria
3. **Executes tests automatically** using E2E testing frameworks
4. **Creates comprehensive reports** in multiple formats (HTML dashboard, JUnit XML, Markdown, JSON)

This orchestrates existing skills (`/collect-ac`, `/generate-e2e-tests`, `/verify-ac`, `/post-to-jira`) and adds automated test execution + multi-format reporting.

## Prerequisites Check

Before starting, verify required tools:

```bash
# Check for test frameworks
which playwright || which cypress  # E2E
which jest || which vitest         # Unit tests
which jira                         # Optional: Jira integration

# Check Node.js and npm
node --version  # Should be >= 18
npm --version
```

If missing, prompt user to install.

## Workflow

### Phase 1: Data Collection (Reuse Existing Skills)

**Step 1.1: Parse Arguments**

Parse command arguments:
- `$TICKET` - Jira ticket number (required)
- `--skip-collect` - Skip AC collection (use existing)
- `--run-tests` - Execute tests (default: generate only)
- `--frameworks` - Comma-separated list (e.g., "playwright,jest,supertest")
- `--report-format` - Comma-separated list (e.g., "html,junit,markdown,json")
- `--ci` - CI mode (non-interactive)
- `--dry-run` - Generate tests but don't run

**Step 1.2: Collect Acceptance Criteria**

If `--skip-collect` NOT provided:

Display:
```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Phase 1/5: Collecting Acceptance Criteria
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

Invoke `/collect-ac $TICKET` to:
- Fetch ACs from Jira/Confluence/Google Docs
- Parse and structure acceptance criteria
- Create `.ac-verification/$TICKET/ac-checklist.md`
- Create `.ac-verification/$TICKET/sources.json`

If invocation fails:
- Log error to `.ac-verification/$TICKET/.automation-log.txt`
- Prompt user for manual AC entry
- Continue workflow (graceful degradation)

**Step 1.3: Extract Figma ACs (Optional)**

Check if Figma links detected in Jira ticket or AC sources.

If found and not in `--ci` mode, ask:
```
Found Figma design links. Extract visual acceptance criteria? (Y/n)
```

If yes or in CI mode with Figma links:
- Invoke `/figma-ac-extractor $TICKET`
- Creates `.ac-verification/$TICKET/figma-acs.md`
- Merges visual ACs with functional ACs

If fails:
- Log warning
- Continue without Figma ACs

**Step 1.4: Smart Selector Scan**

Display:
```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Scanning codebase for test selectors...
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

Invoke `/smart-selector-scan` to:
- Scan source code for data-testid, testID, aria-label
- Build selector map from actual implementation
- Create `.ac-verification/$TICKET/selectors.json`

Output example:
```
✅ Found 342 selectors (87% coverage)
   • Buttons: 45
   • Inputs: 78
   • Forms: 23

⚠️  52 elements missing selectors
```

If coverage < 70%, warn:
```
⚠️  Low selector coverage detected (52%)
Consider adding test selectors to your implementation before generating tests.
```

### Phase 2: Test Generation (Reuse Existing)

Display:
```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Phase 2/5: Generating Test Cases
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

**Step 2.1: Invoke Test Generation**

If `--frameworks` provided:
- Parse frameworks list: `playwright,jest,supertest`
- Pass to `/generate-e2e-tests $TICKET --framework=$FRAMEWORK`

If NOT provided:
- Let `/generate-e2e-tests` detect frameworks automatically

Invoke `/generate-e2e-tests $TICKET` which creates:
- `tests/e2e/$TICKET.spec.ts` - E2E tests
- `tests/api/$TICKET.test.ts` - API tests
- `tests/unit/$TICKET.test.ts` - Unit tests
- Test config files (if needed)

**Step 2.2: Validate Generated Tests**

Check that test files were created:
```bash
test -f tests/e2e/$TICKET.spec.ts || echo "No E2E tests generated"
test -f tests/api/$TICKET.test.ts || echo "No API tests generated"
```

Count total tests generated:
```bash
# Count test() and it() calls
grep -r "test\(.*\|it\(.*" tests/ | wc -l
```

Display summary:
```
✅ Generated 12 tests:
   • E2E (Playwright): 5 tests
   • API (Supertest): 4 tests
   • Unit (Jest): 3 tests

📝 Test files:
   • tests/e2e/$TICKET.spec.ts
   • tests/api/$TICKET.test.ts
   • tests/unit/$TICKET.test.ts
```

### Phase 3: Test Execution (NEW CAPABILITY)

**Only execute if `--run-tests` flag provided. If not, skip to Phase 5.**

If `--dry-run` provided, display:
```
🏃 Dry run mode: Skipping test execution
```
Skip to Phase 5.

Display:
```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Phase 3/5: Executing Tests
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

**Step 3.1: Create Test Results Directory**

```bash
mkdir -p .ac-verification/$TICKET/test-results/{playwright,jest,coverage}
```

**Step 3.2: Execute Playwright Tests**

If Playwright tests exist:

```bash
# Run Playwright with JSON reporter
npx playwright test tests/e2e/$TICKET.spec.ts \
  --reporter=json \
  --output=.ac-verification/$TICKET/test-results/playwright \
  > .ac-verification/$TICKET/test-results/playwright/results.json 2>&1

# Capture exit code
PLAYWRIGHT_EXIT=$?
```

Display real-time progress:
```
🎭 Running Playwright tests...
   ✓ AC #1: User receives email (5.2s)
   ✓ AC #2: Code expires after 15 min (2.1s)
   ✗ AC #3: Success notification shown (FAILED)
   ✓ AC #4: Accessible on mobile (3.8s)
   ✓ AC #5: Page loads under 2s (1.9s)

Playwright: 4 passed, 1 failed (13.0s)
```

Store results:
- Screenshots: `.ac-verification/$TICKET/test-results/playwright/screenshots/`
- Videos: `.ac-verification/$TICKET/test-results/playwright/videos/`
- Traces: `.ac-verification/$TICKET/test-results/playwright/trace.zip`

**Step 3.3: Execute Jest Tests (API + Unit)**

If Jest tests exist:

```bash
# Run Jest with JSON reporter
npm test -- tests/api/$TICKET.test.ts tests/unit/$TICKET.test.ts \
  --json \
  --outputFile=.ac-verification/$TICKET/test-results/jest/results.json \
  --coverage \
  --coverageDirectory=.ac-verification/$TICKET/test-results/coverage

JEST_EXIT=$?
```

Display progress:
```
🧪 Running Jest tests...
   ✓ AC #1 (API): Send verification email (234ms)
   ✓ AC #2 (API): Expired code returns 401 (156ms)
   ✓ AC #2 (Unit): Expiration logic (45ms)

Jest: 3 passed (435ms)
Coverage: 87%
```

**Step 3.4: Aggregate Results**

Create unified results file: `.ac-verification/$TICKET/test-results/aggregated-results.json`

```json
{
  "ticket": "$TICKET",
  "timestamp": "2026-03-23T10:30:00Z",
  "duration": 13.5,
  "summary": {
    "totalTests": 12,
    "passed": 10,
    "failed": 2,
    "skipped": 0,
    "passRate": 83.3
  },
  "byFramework": {
    "playwright": {
      "total": 5,
      "passed": 4,
      "failed": 1,
      "duration": 13.0
    },
    "jest": {
      "total": 7,
      "passed": 6,
      "failed": 1,
      "duration": 0.5
    }
  },
  "byAC": {
    "AC1": { "status": "PASSED", "tests": 3 },
    "AC2": { "status": "PASSED", "tests": 3 },
    "AC3": { "status": "FAILED", "tests": 2 }
  },
  "coverage": {
    "lines": 87.2,
    "statements": 85.6,
    "functions": 90.1,
    "branches": 78.3
  }
}
```

**Step 3.5: Handle Failures**

If any tests failed:

Display:
```
⚠️  2 tests failed:
   • AC #3: Success notification shown (E2E)
     Error: Expected element to be visible
     Screenshot: .ac-verification/$TICKET/test-results/playwright/screenshots/ac3-failure.png

   • AC #3: Notification component (Unit)
     Error: Expected 'toHaveBeenCalled' but was not called
```

Ask user (if not in CI mode):
```
Tests have failures. Continue to reporting? (Y/n)
```

In CI mode: Always continue to reporting.

### Phase 4: Report Generation (NEW CAPABILITY)

Display:
```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Phase 4/5: Generating Reports
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

**Step 4.1: Create Reports Directory**

```bash
mkdir -p .ac-verification/$TICKET/reports
```

**Step 4.2: Generate HTML Dashboard**

Use the TypeScript report generator to create interactive HTML dashboard.

Execute using Node.js:
```bash
node .claude/commands/automate-tests/lib/generate-html-report.js \
  --input=.ac-verification/$TICKET/test-results/aggregated-results.json \
  --output=.ac-verification/$TICKET/reports/index.html \
  --ticket=$TICKET
```

HTML dashboard includes:
- Executive summary cards (total, passed, failed, duration)
- AC coverage matrix showing status per AC
- Test timeline with execution order
- Failure analysis with screenshots and stack traces
- Code coverage visualization
- Performance metrics
- Embedded screenshots and videos

**Step 4.3: Generate JUnit XML**

Create JUnit XML for CI/CD integration:

```bash
node .claude/commands/automate-tests/lib/generate-junit-xml.js \
  --input=.ac-verification/$TICKET/test-results/aggregated-results.json \
  --output=.ac-verification/$TICKET/reports/junit.xml
```

Example output:
```xml
<testsuites>
  <testsuite name="$TICKET" tests="12" failures="2" time="13.5">
    <testcase name="AC1: User receives email" classname="E2E" time="5.2"/>
    <testcase name="AC2: Code expires" classname="E2E" time="2.1"/>
    <testcase name="AC3: Notification shown" classname="E2E" time="3.8">
      <failure message="Expected element to be visible">
        Stack trace...
      </failure>
    </testcase>
  </testsuite>
</testsuites>
```

**Step 4.4: Generate Markdown Summary**

Create markdown report for PR comments and Jira:

```bash
node .claude/commands/automate-tests/lib/generate-markdown-report.js \
  --input=.ac-verification/$TICKET/test-results/aggregated-results.json \
  --output=.ac-verification/$TICKET/reports/SUMMARY.md
```

Example output:
```markdown
# Test Results: $TICKET

## 📊 Summary
- **Total Tests:** 12
- **Passed:** 10 ✅
- **Failed:** 2 ❌
- **Duration:** 13.5s
- **Pass Rate:** 83%

## 🎯 AC Coverage
| AC | Status | Tests | Duration |
|---|---|---|---|
| AC1: User receives email | ✅ PASSED | 3 | 5.2s |
| AC2: Code expires | ✅ PASSED | 3 | 2.1s |
| AC3: Notification shown | ❌ FAILED | 2 | 3.8s |

## 🔍 Failures
### AC3: Success notification shown
- **Test:** E2E - tests/e2e/$TICKET.spec.ts:45
- **Error:** Expected element to be visible
- **Screenshot:** [View](./test-results/playwright/screenshots/ac3-failure.png)

## 📈 Coverage
- Lines: 87.2%
- Statements: 85.6%
- Functions: 90.1%
- Branches: 78.3%
```

**Step 4.5: Generate JSON Report**

Copy aggregated results to reports directory:
```bash
cp .ac-verification/$TICKET/test-results/aggregated-results.json \
   .ac-verification/$TICKET/reports/results.json
```

**Step 4.6: Display Report Summary**

```
✅ Reports generated:
   • HTML Dashboard: .ac-verification/$TICKET/reports/index.html
   • JUnit XML: .ac-verification/$TICKET/reports/junit.xml
   • Markdown: .ac-verification/$TICKET/reports/SUMMARY.md
   • JSON: .ac-verification/$TICKET/reports/results.json
```

### Phase 5: Verification & Posting (Reuse + Enhance)

Display:
```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Phase 5/5: Verification & Jira Integration
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

**Step 5.1: Auto-populate Verification**

If tests were executed (`--run-tests` provided):

Invoke `/verify-ac $TICKET` with auto-populated results:
- Mark ACs as PASSED if all tests passed
- Mark ACs as FAILED if any tests failed
- Attach screenshots/videos as evidence
- Pre-fill verification report

If tests were NOT executed:
- Skip auto-population
- Just invoke `/verify-ac $TICKET` for manual verification

**Step 5.2: Post to Jira (Optional)**

If not in `--ci` mode, ask:
```
Post test results to Jira ticket? (Y/n)
```

If yes or in CI mode:

Invoke `/post-to-jira $TICKET` with:
- Markdown summary from `.ac-verification/$TICKET/reports/SUMMARY.md`
- Attach HTML report
- Attach JUnit XML
- Link to test artifacts

Example Jira comment:
```
🤖 Automated Test Results

📊 Summary: 10/12 tests passed (83%)
⏱️ Duration: 13.5s
📈 Coverage: 87%

See full report: [HTML Dashboard](link)

AC Coverage:
✅ AC1: User receives email
✅ AC2: Code expires
❌ AC3: Notification shown (FAILED)

[View detailed results](link to artifacts)
```

**Step 5.3: Final Summary**

Display complete workflow summary:

```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
✨ Test Automation Complete: $TICKET
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

📋 Phase 1: Data Collection
   ✅ Collected 5 acceptance criteria
   ✅ Scanned 342 selectors (87% coverage)

🧪 Phase 2: Test Generation
   ✅ Generated 12 tests across 3 frameworks

🚀 Phase 3: Test Execution
   ✅ Executed 12 tests in 13.5s
   ⚠️  2 tests failed

📊 Phase 4: Report Generation
   ✅ Created 4 report formats

🎯 Phase 5: Verification
   ✅ Posted results to Jira

📝 Next Steps:
   1. View HTML report: open .ac-verification/$TICKET/reports/index.html
   2. Fix failing tests: AC #3 (see screenshots)
   3. Re-run: /automate-tests $TICKET --run-tests
   4. When all pass: Mark ticket as "Ready for QA"

📦 Output Files:
   • AC Checklist: .ac-verification/$TICKET/ac-checklist.md
   • Test Files: tests/e2e/$TICKET.spec.ts (+ 2 more)
   • HTML Report: .ac-verification/$TICKET/reports/index.html
   • JUnit XML: .ac-verification/$TICKET/reports/junit.xml
   • Markdown: .ac-verification/$TICKET/reports/SUMMARY.md
```

## Error Handling

| Issue | Solution |
|-------|----------|
| AC collection fails | Prompt for manual AC entry, continue workflow |
| Figma extraction fails | Log warning, continue without Figma ACs |
| Selector scan fails | Use generic selectors, warn about quality |
| Test generation fails | Stop workflow, display error, suggest fixes |
| Test execution fails (framework crash) | Capture logs, display error, suggest reinstall |
| Some tests fail | Continue to reporting, highlight failures |
| Report generation fails | Log error, continue with other formats |
| Jira posting fails | Save comment locally, suggest manual posting |

## CI/CD Integration

### GitHub Actions Example

```yaml
name: Automated Tests
on: [pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: 18

      - name: Install dependencies
        run: npm ci

      - name: Run automated tests
        run: /automate-tests ${{ github.event.pull_request.title }} --ci --run-tests

      - name: Upload HTML report
        uses: actions/upload-artifact@v3
        with:
          name: test-report
          path: .ac-verification/*/reports/index.html

      - name: Publish JUnit results
        uses: EnricoMi/publish-unit-test-result-action@v2
        with:
          files: .ac-verification/*/reports/junit.xml
```

## Output Directory Structure

```
.ac-verification/
└── $TICKET/
    ├── ac-checklist.md               # From /collect-ac
    ├── sources.json                  # From /collect-ac
    ├── selectors.json                # From /smart-selector-scan
    ├── figma-acs.md                  # From /figma-ac-extractor (optional)
    ├── verification-report.md        # From /verify-ac
    ├── test-results/                 # NEW: Raw test output
    │   ├── playwright/
    │   │   ├── results.json
    │   │   ├── trace.zip
    │   │   ├── screenshots/
    │   │   └── videos/
    │   ├── jest/
    │   │   └── results.json
    │   ├── coverage/
    │   │   └── lcov-report/
    │   └── aggregated-results.json   # Combined results
    ├── reports/                      # NEW: Generated reports
    │   ├── index.html                # HTML dashboard
    │   ├── junit.xml                 # JUnit XML
    │   ├── SUMMARY.md                # Markdown summary
    │   └── results.json              # Machine-readable JSON
    └── .automation-log.txt           # Execution log

tests/
├── e2e/
│   └── $TICKET.spec.ts               # Generated by /generate-e2e-tests
├── api/
│   └── $TICKET.test.ts
└── unit/
    └── $TICKET.test.ts
```

## Advanced Features

### Retry Failed Tests

If tests fail, offer retry with increased timeout:
```
2 tests failed. Retry with 2x timeout? (Y/n)
```

### Parallel Execution

If multiple test files, run in parallel:
```bash
npx playwright test --workers=4
npm test -- --maxWorkers=4
```

### Flaky Test Detection

If same test passes on retry, mark as flaky:
```
⚠️  Flaky test detected: AC #3
Passed on retry #2
Consider investigating intermittent issues
```

### Historical Comparison

Compare with previous runs:
```
📊 Trend Analysis:
   Previous run: 12/12 passed
   Current run: 10/12 passed
   ⚠️  2 regressions detected
```

## Usage Examples

### Example 1: Full Workflow (Generate + Execute)
```bash
/automate-tests EPS-1234 --run-tests
```

### Example 2: Generate Only (No Execution)
```bash
/automate-tests EPS-1234
```

### Example 3: Execute Specific Frameworks
```bash
/automate-tests EPS-1234 --run-tests --frameworks=playwright,jest
```

### Example 4: CI Mode with Specific Reports
```bash
/automate-tests EPS-1234 --ci --run-tests --report-format=html,junit
```

### Example 5: Dry Run (Generate Tests, Don't Run)
```bash
/automate-tests EPS-1234 --dry-run
```

### Example 6: Skip AC Collection (Use Existing)
```bash
/automate-tests EPS-1234 --skip-collect --run-tests
```

## Success Criteria

- ✅ Orchestrates existing skills successfully
- ✅ Tests execute programmatically with real-time progress
- ✅ HTML dashboard generated with AC coverage, failures, screenshots
- ✅ JUnit XML valid for CI/CD
- ✅ Markdown summary suitable for PR comments
- ✅ JSON report available for programmatic use
- ✅ Graceful error handling (continues even if phases fail)
- ✅ Results posted to Jira with formatted comment
- ✅ Works in both interactive and CI modes
