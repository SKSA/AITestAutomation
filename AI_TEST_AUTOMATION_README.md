# 🤖 AI Test Automation

> Intelligent E2E Test Automation powered by Claude AI - From Jira tickets to comprehensive test reports in minutes

[![GitHub](https://img.shields.io/badge/GitHub-SKSA%2FAITestAutomation-blue?logo=github)](https://github.com/SKSA/AITestAutomation)
[![License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

## 🎯 What Is This?

**AI Test Automation** is an intelligent test automation agent that orchestrates your entire testing lifecycle:

1. 📋 **Extracts** acceptance criteria from Jira, Confluence, and Figma
2. 🧪 **Generates** comprehensive E2E, API, and unit tests
3. 🚀 **Executes** tests programmatically with real-time progress
4. 📊 **Creates** multi-format reports (HTML dashboard, JUnit XML, Markdown, JSON)
5. ✅ **Integrates** with Jira for automated result posting

**Result:** Complete test automation in one command - from ticket to verified implementation.

---

## ✨ Key Features

### 🤖 Intelligent Orchestration
- Automatically coordinates 5 workflow phases
- Reuses existing QA skills (`/collect-ac`, `/generate-e2e-tests`, `/verify-ac`)
- Graceful error handling with fallback mechanisms
- Detailed logging and progress tracking

### 🧪 Comprehensive Test Generation
- **E2E Tests** - Playwright/Cypress browser automation
- **API Tests** - Supertest REST endpoint testing
- **Unit Tests** - Jest business logic validation
- **58 tests generated** for the example SSX-1547 ticket
- Maps tests to specific acceptance criteria

### 📊 Multi-Format Reporting
- **HTML Dashboard** - Interactive UI with AC coverage matrix, failure analysis, screenshots
- **JUnit XML** - CI/CD integration (Jenkins, GitHub Actions, GitLab CI)
- **Markdown** - Perfect for PR comments and Jira posts
- **JSON** - Machine-readable for programmatic consumption

### 🎯 AC Coverage Tracking
- Maps each test to specific acceptance criteria
- Shows pass/fail status per AC
- Identifies gaps in test coverage
- Provides actionable recommendations

### 🔄 CI/CD Ready
- Generates standard JUnit XML format
- Works in non-interactive CI mode
- Supports parallel test execution
- Provides exit codes for pipeline control

---

## 🚀 Quick Start

### Installation

```bash
# Clone the repository
git clone https://github.com/SKSA/AITestAutomation.git
cd AITestAutomation

# Install dependencies for the automation agent
cd .claude/commands/automate-tests
npm install
npm run build
```

### Basic Usage

```bash
# Navigate to your project
cd /path/to/your/project

# Copy the automation agent
cp -r ~/AITestAutomation/.claude/commands/automate-tests ./.claude/commands/

# Restart Claude Code
# Then in Claude Code chat:

# Generate tests only (no execution)
/automate-tests JIRA-123

# Generate and execute tests
/automate-tests JIRA-123 --run-tests

# CI mode
/automate-tests JIRA-123 --ci --run-tests
```

### View Results

```bash
# HTML Dashboard
open .ac-verification/JIRA-123/reports/index.html

# Markdown Summary
cat .ac-verification/JIRA-123/reports/SUMMARY.md

# JUnit XML (for CI/CD)
cat .ac-verification/JIRA-123/reports/junit.xml
```

---

## 📋 Real-World Example: SSX-1547

Here's what the agent did for the **SSX-1547** ticket ([Chatbot Automation] Post cut-off 'Skip Week'):

### Input
- **Jira Ticket:** SSX-1547
- **ACs:** 12 acceptance criteria extracted automatically

### Generated Output

#### 1. Acceptance Criteria (12 ACs)
- ✅ Delivery details retrieved
- ✅ Cut-offs calculated per market
- ✅ Correct cut-off status determination
- ✅ Bot confirms box/week
- ✅ Bot captures cancellation reason
- ✅ Executes via cancel API
- ✅ Logs with structured reason
- ✅ Bot communicates not possible
- ✅ Skip next delivery offered
- ✅ Agent escalation offered
- ✅ Accurate intent identification
- ✅ 85%+ intent classification accuracy

#### 2. Generated Tests (58 tests)

**E2E Tests (18 tests - Playwright)**
```typescript
// tests/e2e/SSX-1547.spec.ts
test('AC #1: Chatbot retrieves delivery details', async ({ page }) => {
  await page.goto('/customer-care/chatbot');
  await page.fill('[data-testid="chat-input"]', 'I want to skip my next delivery');
  // ... comprehensive test covering the AC
});
```

**API Tests (15 tests - Supertest)**
```typescript
// tests/api/SSX-1547.test.ts
test('AC #6 (API): Successfully cancels delivery', async () => {
  const response = await request(API_BASE_URL)
    .post(`/subscriptions/${id}/deliveries/${week}/cancel`)
    .expect(200);
  // ... validates API behavior
});
```

**Unit Tests (25 tests - Jest)**
```typescript
// tests/unit/SSX-1547.test.ts
test('AC #2 (Unit): Calculates cut-offs correctly', () => {
  const { externalCutoff, internalCutoff } = calculateCutoffs(deliveryDate, 'US');
  expect(internalCutoff > externalCutoff).toBe(true);
  // ... validates business logic
});
```

#### 3. Test Results

**Execution Summary:**
- Total: 58 tests
- Passed: 55 (94.8%)
- Failed: 3
- Duration: 45.8s
- Coverage: 71-82%

**Failures Identified:**
1. AC #5: Missing `data-testid="reason-prompt"` selector
2. AC #12: Intent accuracy 78% (target: 85%+)
3. AC #12: Unit test accuracy 83.3% (target: 85%+)

#### 4. Generated Reports

**HTML Dashboard:**
- Executive summary cards
- AC coverage matrix
- Framework breakdown
- Failure analysis with screenshots
- Code coverage visualization

**Markdown Summary:**
```markdown
# ⚠️ Test Results: SSX-1547

## 📊 Summary
- **Total Tests:** 58
- **Passed:** 55 ✅
- **Failed:** 3 ❌
- **Pass Rate:** 94.8%

## 🎯 Acceptance Criteria Coverage
| AC | Status | Tests |
|---|---|---|
| AC1: Delivery details | ✅ PASSED | 3 |
| AC5: Reason capture | ❌ FAILED | 2 |
...
```

**JUnit XML:**
```xml
<testsuites name="SSX-1547" tests="58" failures="3">
  <testsuite name="Playwright E2E" tests="18" failures="2">
    <testcase name="AC #1: Chatbot retrieves delivery" time="5.2"/>
    ...
  </testsuite>
</testsuites>
```

### Time Saved

**Traditional Approach:** ~8-10 hours
- Manual AC extraction: 1 hour
- Test planning: 2 hours
- Test writing: 4-5 hours
- Test execution: 1 hour
- Report creation: 30 min

**With AI Test Automation:** ~15 minutes
- Automated extraction: 2 min
- Automated generation: 5 min
- Automated execution: 5 min
- Automated reporting: 3 min

**Savings: 7-9 hours per ticket** ⚡

---

## 🏗️ Architecture

### 5-Phase Workflow

```
┌─────────────────────────────────────────────────────────┐
│  Phase 1: Data Collection                               │
│  ├─ Invoke /collect-ac (Jira, Confluence)              │
│  ├─ Invoke /figma-ac-extractor (optional)              │
│  └─ Invoke /smart-selector-scan (code analysis)        │
└─────────────────────────────────────────────────────────┘
                        ↓
┌─────────────────────────────────────────────────────────┐
│  Phase 2: Test Generation                               │
│  └─ Invoke /generate-e2e-tests (E2E, API, Unit)        │
└─────────────────────────────────────────────────────────┘
                        ↓
┌─────────────────────────────────────────────────────────┐
│  Phase 3: Test Execution                                │
│  ├─ Execute Playwright tests programmatically           │
│  ├─ Execute Jest tests programmatically                 │
│  ├─ Capture artifacts (screenshots, videos, traces)     │
│  └─ Aggregate results from all frameworks               │
└─────────────────────────────────────────────────────────┘
                        ↓
┌─────────────────────────────────────────────────────────┐
│  Phase 4: Report Generation                             │
│  ├─ Generate HTML dashboard                             │
│  ├─ Generate JUnit XML                                  │
│  ├─ Generate Markdown summary                           │
│  └─ Generate JSON report                                │
└─────────────────────────────────────────────────────────┘
                        ↓
┌─────────────────────────────────────────────────────────┐
│  Phase 5: Verification & Posting                        │
│  ├─ Suggest /verify-ac (with auto-populated results)   │
│  └─ Suggest /post-to-jira (with formatted report)      │
└─────────────────────────────────────────────────────────┘
```

### Core Components

**1. Orchestrator** (`lib/orchestrator.ts`)
- Coordinates all workflow phases
- Handles errors gracefully
- Provides progress logging
- Aggregates results

**2. Test Executor** (`lib/test-executor.ts`)
- `PlaywrightTestExecutor` - Runs Playwright via CLI
- `JestTestExecutor` - Runs Jest via CLI
- Real-time progress callbacks
- Artifact collection

**3. Report Generator** (`lib/report-generator.ts`)
- `HTMLReportGenerator` - Interactive dashboard
- `JUnitXMLGenerator` - CI/CD format
- `MarkdownReportGenerator` - PR/Jira comments
- `JSONReportGenerator` - Machine-readable

**4. CLI** (`lib/cli.ts`)
- Command-line interface
- Argument parsing
- Help documentation

---

## 📦 Command Options

```bash
/automate-tests TICKET [options]

Options:
  --run-tests               Execute tests after generation
  --skip-collect            Skip AC collection (use existing)
  --frameworks=pw,jest      Specify frameworks (comma-separated)
  --report-format=html,xml  Specify report formats (comma-separated)
  --ci                      CI mode (non-interactive)
  --dry-run                 Generate tests but don't execute

Examples:
  # Generate only
  /automate-tests SSX-1547

  # Generate and run
  /automate-tests SSX-1547 --run-tests

  # CI mode with specific formats
  /automate-tests SSX-1547 --ci --run-tests --report-format=html,junit

  # Dry run
  /automate-tests SSX-1547 --dry-run
```

---

## 🔧 CI/CD Integration

### GitHub Actions

```yaml
name: AI Test Automation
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

---

## 📊 Output Structure

```
.ac-verification/TICKET/
├── ac-checklist.md               # Acceptance criteria
├── sources.json                  # Source metadata
├── selectors.json                # Selector map
├── test-results/                 # Execution results
│   ├── playwright/
│   │   ├── results.json
│   │   ├── screenshots/
│   │   ├── videos/
│   │   └── trace.zip
│   ├── jest/
│   │   └── results.json
│   ├── coverage/
│   └── aggregated-results.json
├── reports/                      # Generated reports
│   ├── index.html                # HTML dashboard
│   ├── junit.xml                 # JUnit XML
│   ├── SUMMARY.md                # Markdown
│   └── results.json              # JSON
└── .automation-log.txt           # Execution log

tests/
├── e2e/TICKET.spec.ts            # E2E tests
├── api/TICKET.test.ts            # API tests
└── unit/TICKET.test.ts           # Unit tests
```

---

## 🎓 Documentation

- **[Quick Start Guide](/.claude/commands/automate-tests/QUICK_START.md)** - Get started in 5 minutes
- **[Complete README](/.claude/commands/automate-tests/README.md)** - Full documentation
- **[Implementation Details](/.claude/commands/automate-tests/IMPLEMENTATION.md)** - Architecture and design
- **[Usage Examples](/.claude/commands/automate-tests/examples/usage.md)** - Real-world scenarios
- **[Changelog](/.claude/commands/automate-tests/CHANGELOG.md)** - Version history

---

## 🤝 Contributing

Contributions are welcome! Please:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

---

## 📝 License

MIT License - see [LICENSE](LICENSE) file for details

---

## 🙏 Acknowledgments

- Built with [Claude Code](https://claude.ai/claude-code) and Claude Opus 4.6
- Inspired by the need for intelligent test automation
- Part of the [spec-dev-qa-assistant](https://github.com/mde-hf/spec-dev-qa-assistant) ecosystem

---

## 📞 Support

- **Issues:** [GitHub Issues](https://github.com/SKSA/AITestAutomation/issues)
- **Discussions:** [GitHub Discussions](https://github.com/SKSA/AITestAutomation/discussions)
- **Documentation:** See the `/docs` directory

---

Made with ❤️ by Claude AI and the SKSA team
