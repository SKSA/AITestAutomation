# E2E Test Automation Agent

Unified workflow that automates the entire testing lifecycle from acceptance criteria to comprehensive test reports.

## Overview

The `/automate-tests` skill orchestrates existing QA skills and adds new capabilities for automated test execution and multi-format reporting.

### What It Does

1. **Collects Acceptance Criteria** - Fetches ACs from Jira, Confluence, Google Docs
2. **Scans for Selectors** - Finds test selectors in your codebase
3. **Generates Tests** - Creates E2E, API, and unit tests based on ACs
4. **Executes Tests** - Runs tests programmatically with real-time progress
5. **Creates Reports** - Generates HTML dashboard, JUnit XML, Markdown, JSON

### Key Features

- ✅ **Orchestrates existing skills** - Reuses `/collect-ac`, `/generate-e2e-tests`, `/verify-ac`, `/post-to-jira`
- 🚀 **Automated test execution** - Runs Playwright and Jest tests programmatically
- 📊 **Multi-format reporting** - HTML dashboard, JUnit XML, Markdown, JSON
- 🎯 **AC coverage tracking** - Shows which tests cover which acceptance criteria
- 🔄 **CI/CD integration** - Works in GitHub Actions, Jenkins, etc.
- 💪 **Graceful error handling** - Continues workflow even if phases fail

## Installation

### Prerequisites

```bash
# Required
node >= 18.0.0
npm or yarn

# Test frameworks (at least one)
npm install -D @playwright/test  # For E2E
npm install -D jest              # For unit/API tests
```

### Setup

```bash
# Navigate to the skill directory
cd .claude/commands/automate-tests

# Install dependencies
npm install

# Build TypeScript
npm run build
```

## Usage

### Basic Commands

```bash
# Generate tests only (no execution)
/automate-tests EPS-1234

# Generate and execute tests
/automate-tests EPS-1234 --run-tests

# Skip AC collection (use existing)
/automate-tests EPS-1234 --skip-collect --run-tests

# Specify frameworks
/automate-tests EPS-1234 --run-tests --frameworks=playwright,jest

# Specify report formats
/automate-tests EPS-1234 --run-tests --report-format=html,junit,markdown

# CI mode (non-interactive)
/automate-tests EPS-1234 --ci --run-tests

# Dry run (generate tests but don't execute)
/automate-tests EPS-1234 --dry-run
```

### Command Options

| Option | Description | Default |
|--------|-------------|---------|
| `--run-tests` | Execute tests after generation | `false` |
| `--skip-collect` | Skip AC collection | `false` |
| `--frameworks` | Comma-separated list of frameworks | Auto-detect |
| `--report-format` | Comma-separated report formats | `html,junit,markdown,json` |
| `--ci` | CI mode (non-interactive) | `false` |
| `--dry-run` | Generate tests but don't run | `false` |

## Workflow Phases

### Phase 1: Data Collection

- Invokes `/collect-ac` to fetch acceptance criteria from Jira/Confluence
- Optionally invokes `/figma-ac-extractor` for visual ACs
- Invokes `/smart-selector-scan` to find test selectors in code

**Outputs:**
- `.ac-verification/$TICKET/ac-checklist.md`
- `.ac-verification/$TICKET/sources.json`
- `.ac-verification/$TICKET/selectors.json`
- `.ac-verification/$TICKET/figma-acs.md` (optional)

### Phase 2: Test Generation

- Invokes `/generate-e2e-tests` to create test files
- Generates Playwright E2E, Jest API, and Jest unit tests

**Outputs:**
- `tests/e2e/$TICKET.spec.ts`
- `tests/api/$TICKET.test.ts`
- `tests/unit/$TICKET.test.ts`

### Phase 3: Test Execution

*Only runs if `--run-tests` flag provided*

- Executes Playwright tests programmatically
- Executes Jest tests programmatically
- Captures screenshots, videos, traces
- Aggregates results from all frameworks

**Outputs:**
- `.ac-verification/$TICKET/test-results/playwright/results.json`
- `.ac-verification/$TICKET/test-results/jest/results.json`
- `.ac-verification/$TICKET/test-results/aggregated-results.json`
- Screenshots, videos, traces

### Phase 4: Report Generation

*Only runs if tests were executed*

- Generates HTML dashboard with AC coverage matrix
- Generates JUnit XML for CI/CD integration
- Generates Markdown summary for PR comments
- Generates JSON for programmatic consumption

**Outputs:**
- `.ac-verification/$TICKET/reports/index.html`
- `.ac-verification/$TICKET/reports/junit.xml`
- `.ac-verification/$TICKET/reports/SUMMARY.md`
- `.ac-verification/$TICKET/reports/results.json`

### Phase 5: Verification & Posting

- Suggests running `/verify-ac` with auto-populated results
- Suggests running `/post-to-jira` to post results to Jira

## Report Formats

### HTML Dashboard

Interactive dashboard with:
- Executive summary cards (total, passed, failed, pass rate)
- AC coverage matrix showing status per AC
- Test timeline with execution order
- Failure analysis with screenshots and stack traces
- Code coverage visualization
- Framework breakdown

**View:** `open .ac-verification/$TICKET/reports/index.html`

### JUnit XML

Standard JUnit XML format compatible with:
- Jenkins
- GitHub Actions
- GitLab CI
- CircleCI
- Any CI/CD tool that supports JUnit

**Location:** `.ac-verification/$TICKET/reports/junit.xml`

### Markdown Summary

Markdown report suitable for:
- GitHub PR comments
- Jira ticket comments
- Slack messages
- Documentation

**Location:** `.ac-verification/$TICKET/reports/SUMMARY.md`

### JSON Report

Machine-readable JSON for:
- Custom dashboards
- Analytics
- Programmatic processing

**Location:** `.ac-verification/$TICKET/reports/results.json`

## CI/CD Integration

### GitHub Actions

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
        run: |
          # Extract ticket from PR title
          TICKET=$(echo "${{ github.event.pull_request.title }}" | grep -oE '[A-Z]+-[0-9]+')
          /automate-tests $TICKET --ci --run-tests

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

### Jenkins

```groovy
pipeline {
  agent any
  stages {
    stage('Test') {
      steps {
        sh '/automate-tests ${env.JIRA_TICKET} --ci --run-tests'
      }
    }
    stage('Report') {
      steps {
        publishHTML([
          reportDir: '.ac-verification/${env.JIRA_TICKET}/reports',
          reportFiles: 'index.html',
          reportName: 'Test Report'
        ])
        junit '.ac-verification/${env.JIRA_TICKET}/reports/junit.xml'
      }
    }
  }
}
```

## Error Handling

The workflow uses graceful degradation:

| Issue | Solution |
|-------|----------|
| AC collection fails | Prompt for manual entry, continue |
| Figma extraction fails | Log warning, continue without visual ACs |
| Selector scan fails | Use generic selectors, warn about quality |
| Test generation fails | Stop workflow, display error |
| Test execution fails | Capture logs, continue to reporting |
| Some tests fail | Continue to reporting, highlight failures |
| Report generation fails | Log error, continue with other formats |
| Jira posting fails | Save comment locally, suggest manual posting |

## Architecture

### Components

1. **Orchestrator** (`lib/orchestrator.ts`) - Coordinates workflow phases
2. **Test Executor** (`lib/test-executor.ts`) - Executes tests programmatically
3. **Report Generator** (`lib/report-generator.ts`) - Generates multi-format reports
4. **CLI** (`lib/cli.ts`) - Command-line interface

### Test Executors

- **PlaywrightTestExecutor** - Runs Playwright tests via CLI with JSON reporter
- **JestTestExecutor** - Runs Jest tests via CLI with JSON reporter

### Report Generators

- **HTMLReportGenerator** - Creates interactive HTML dashboard
- **JUnitXMLGenerator** - Creates JUnit XML for CI/CD
- **MarkdownReportGenerator** - Creates Markdown summary
- **JSONReportGenerator** - Creates JSON report

## Development

### Building

```bash
npm run build
```

### Watching

```bash
npm run watch
```

### Linting

```bash
npm run lint
```

## Examples

### Example 1: Full Workflow

```bash
/automate-tests EPS-1234 --run-tests
```

Output:
```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Phase 1/5: Collecting Acceptance Criteria
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

🔧 Invoking /collect-ac EPS-1234...
✅ Collected 5 acceptance criteria

🔍 Scanning codebase for test selectors...
✅ Found 342 selectors (87% coverage)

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
   ✓ AC #1: User receives email (5.2s)
   ✓ AC #2: Code expires (2.1s)
   ✗ AC #3: Notification shown (FAILED)

Playwright: 2 passed, 1 failed (7.3s)

🧪 Running Jest tests...
   ✓ AC #1 (API): Send email
   ✓ AC #2 (Unit): Expiration logic

Jest: 2 passed (0.4s)

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📊 Total: 4 tests
✅ Passed: 3
❌ Failed: 1
📈 Pass Rate: 75.0%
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

✨ Test Automation Complete: EPS-1234
```

## Troubleshooting

### Tests not executing

**Problem:** Tests are generated but not running

**Solution:** Make sure you include the `--run-tests` flag:
```bash
/automate-tests EPS-1234 --run-tests
```

### Framework not found

**Problem:** `Unsupported test framework: xyz`

**Solution:** Install the framework:
```bash
npm install -D @playwright/test  # For Playwright
npm install -D jest              # For Jest
```

### No test files generated

**Problem:** No tests were generated

**Solution:** Ensure acceptance criteria exist:
```bash
# Check AC file
cat .ac-verification/EPS-1234/ac-checklist.md
```

### Report generation fails

**Problem:** Report generation failed

**Solution:** Ensure tests ran successfully:
```bash
# Check aggregated results
cat .ac-verification/EPS-1234/test-results/aggregated-results.json
```

## Contributing

Contributions welcome! Please open an issue or PR.

## License

MIT

## Support

For issues and questions:
- GitHub Issues: [github.com/your-repo/issues](https://github.com)
- Documentation: This README
- Skill command: `/automate-tests --help`
