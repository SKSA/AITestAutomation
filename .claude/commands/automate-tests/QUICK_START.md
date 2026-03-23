# Quick Start Guide

## 🎯 What You Have

A fully implemented E2E Test Automation Agent that:
- ✅ Collects acceptance criteria from Jira/Confluence
- ✅ Generates E2E, API, and unit tests
- ✅ Executes tests programmatically
- ✅ Creates 4 types of reports (HTML, JUnit, Markdown, JSON)

## 📦 Installation

```bash
# Navigate to skill directory
cd /Users/sku/spec-dev-qa-assistant/.claude/commands/automate-tests

# Install dependencies
npm install

# Build TypeScript
npm run build
```

## 🚀 Quick Test

### Option 1: Generate Tests Only (No Execution)

```bash
# From Claude Code
/automate-tests TEST-123
```

This will:
1. Collect ACs from Jira ticket TEST-123
2. Scan code for test selectors
3. Generate test files
4. Display summary

**Expected output:**
- `.ac-verification/TEST-123/ac-checklist.md`
- `tests/e2e/TEST-123.spec.ts`
- `tests/api/TEST-123.test.ts`

### Option 2: Full Workflow (Generate + Execute)

```bash
# From Claude Code
/automate-tests TEST-123 --run-tests
```

This will:
1. Collect ACs and generate tests
2. Execute all tests
3. Generate 4 report formats
4. Display results

**Expected output:**
- All files from Option 1
- `.ac-verification/TEST-123/test-results/`
- `.ac-verification/TEST-123/reports/index.html`
- `.ac-verification/TEST-123/reports/junit.xml`
- `.ac-verification/TEST-123/reports/SUMMARY.md`
- `.ac-verification/TEST-123/reports/results.json`

### Option 3: CI Mode

```bash
/automate-tests TEST-123 --ci --run-tests
```

Non-interactive mode for CI/CD pipelines.

## 📊 View Results

### HTML Dashboard
```bash
open .ac-verification/TEST-123/reports/index.html
```

Interactive dashboard with:
- Executive summary
- AC coverage matrix
- Framework breakdown
- Failure analysis with screenshots
- Code coverage

### Markdown Summary
```bash
cat .ac-verification/TEST-123/reports/SUMMARY.md
```

Perfect for PR comments and Jira posts.

### JUnit XML
```bash
cat .ac-verification/TEST-123/reports/junit.xml
```

For CI/CD integration (Jenkins, GitHub Actions).

### JSON Report
```bash
cat .ac-verification/TEST-123/reports/results.json
```

Machine-readable for programmatic use.

## 🔍 Verify Installation

```bash
# Check files exist
ls -la /Users/sku/spec-dev-qa-assistant/.claude/commands/automate-tests/

# Should see:
# - automate-tests.md (skill definition)
# - lib/ (TypeScript source)
# - package.json
# - tsconfig.json
# - README.md
# - IMPLEMENTATION.md

# Check TypeScript compiles
cd /Users/sku/spec-dev-qa-assistant/.claude/commands/automate-tests
npm run build

# Should create dist/ directory with compiled JS
```

## 📚 Documentation

- **Main docs**: `README.md`
- **Usage examples**: `examples/usage.md`
- **Implementation details**: `IMPLEMENTATION.md`
- **Version history**: `CHANGELOG.md`

## 🎓 Example Workflow

```bash
# 1. Start feature development
git checkout -b feature/TEST-123

# 2. Generate tests (before implementation)
/automate-tests TEST-123

# 3. Review generated tests
cat tests/e2e/TEST-123.spec.ts

# 4. Implement feature
# ... write your code ...

# 5. Run tests
/automate-tests TEST-123 --skip-collect --run-tests

# 6. View results
open .ac-verification/TEST-123/reports/index.html

# 7. Fix failures and re-run
/automate-tests TEST-123 --skip-collect --run-tests

# 8. When all pass, verify and post
/verify-ac TEST-123
/post-to-jira TEST-123
```

## 🐛 Troubleshooting

### Tests not executing?
Make sure you include `--run-tests` flag:
```bash
/automate-tests TEST-123 --run-tests
```

### Framework not found?
Install test frameworks:
```bash
npm install -D @playwright/test  # For E2E
npm install -D jest              # For unit/API
```

### Build errors?
Check Node.js version:
```bash
node --version  # Should be >= 18.0.0
```

### Skill not found?
Make sure you're in the correct directory:
```bash
pwd
# Should show: /Users/sku/spec-dev-qa-assistant
```

## 🎯 Next Steps

1. **Test with real ticket**: Use an actual Jira ticket number
2. **Review output**: Check all generated files
3. **Customize**: Modify templates and configurations
4. **Integrate**: Add to CI/CD pipeline

## 💡 Tips

- Use `--dry-run` to preview without executing
- Use `--skip-collect` to use existing ACs
- Use `--frameworks=playwright,jest` to specify frameworks
- Use `--report-format=html,junit` to specify report types
- Check logs: `.ac-verification/$TICKET/.automation-log.txt`

## 📞 Support

- Full documentation: `README.md`
- Examples: `examples/usage.md`
- Implementation details: `IMPLEMENTATION.md`
- Help: `/automate-tests --help`
