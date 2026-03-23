/**
 * Report Generator Engine
 *
 * Generates test reports in multiple formats:
 * - HTML Dashboard (interactive)
 * - JUnit XML (CI/CD integration)
 * - Markdown (PR comments, Jira)
 * - JSON (programmatic consumption)
 */

import * as fs from 'fs';
import * as path from 'path';

export interface AggregatedResults {
  ticket: string;
  timestamp: string;
  duration: number;
  summary: {
    totalTests: number;
    passed: number;
    failed: number;
    skipped: number;
    passRate: number;
  };
  byFramework: {
    [framework: string]: {
      total: number;
      passed: number;
      failed: number;
      duration: number;
    };
  };
  byAC: {
    [ac: string]: {
      status: 'PASSED' | 'FAILED' | 'PARTIAL';
      tests: number;
      passed: number;
      failed: number;
    };
  };
  coverage?: {
    lines: number;
    statements: number;
    functions: number;
    branches: number;
  };
  tests: Array<{
    name: string;
    ac?: string;
    framework: string;
    status: 'passed' | 'failed' | 'skipped';
    duration: number;
    error?: string;
    screenshot?: string;
    video?: string;
  }>;
}

export interface ReportGenerator {
  generate(results: AggregatedResults, outputPath: string): Promise<void>;
}

/**
 * HTML Dashboard Generator
 * Creates interactive dashboard with charts and AC coverage matrix
 */
export class HTMLReportGenerator implements ReportGenerator {
  async generate(results: AggregatedResults, outputPath: string): Promise<void> {
    const html = this.generateHTML(results);
    fs.writeFileSync(outputPath, html, 'utf8');
  }

  private generateHTML(results: AggregatedResults): string {
    const { summary, byAC, byFramework, coverage, tests, ticket } = results;
    const passRate = summary.passRate.toFixed(1);

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Test Results: ${ticket}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
      background: #f5f7fa;
      color: #333;
      line-height: 1.6;
      padding: 20px;
    }
    .container {
      max-width: 1400px;
      margin: 0 auto;
      background: white;
      border-radius: 12px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.1);
      overflow: hidden;
    }
    .header {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      padding: 30px;
    }
    .header h1 {
      font-size: 32px;
      margin-bottom: 10px;
    }
    .header p {
      opacity: 0.9;
      font-size: 14px;
    }
    .summary-cards {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 20px;
      padding: 30px;
      background: #f8f9fa;
    }
    .card {
      background: white;
      border-radius: 8px;
      padding: 20px;
      box-shadow: 0 1px 3px rgba(0,0,0,0.1);
    }
    .card h3 {
      font-size: 14px;
      color: #6c757d;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      margin-bottom: 10px;
    }
    .card .value {
      font-size: 36px;
      font-weight: bold;
      color: #212529;
    }
    .card.passed .value { color: #28a745; }
    .card.failed .value { color: #dc3545; }
    .card.total .value { color: #667eea; }
    .card.rate .value { color: ${parseFloat(passRate) >= 80 ? '#28a745' : '#ffc107'}; }
    .section {
      padding: 30px;
      border-top: 1px solid #e9ecef;
    }
    .section h2 {
      font-size: 24px;
      margin-bottom: 20px;
      color: #212529;
    }
    .ac-matrix {
      width: 100%;
      border-collapse: collapse;
      margin-top: 20px;
    }
    .ac-matrix th {
      background: #f8f9fa;
      padding: 12px;
      text-align: left;
      font-weight: 600;
      border-bottom: 2px solid #dee2e6;
    }
    .ac-matrix td {
      padding: 12px;
      border-bottom: 1px solid #e9ecef;
    }
    .ac-matrix tr:hover {
      background: #f8f9fa;
    }
    .status-badge {
      display: inline-block;
      padding: 4px 12px;
      border-radius: 12px;
      font-size: 12px;
      font-weight: 600;
      text-transform: uppercase;
    }
    .status-badge.passed {
      background: #d4edda;
      color: #155724;
    }
    .status-badge.failed {
      background: #f8d7da;
      color: #721c24;
    }
    .status-badge.partial {
      background: #fff3cd;
      color: #856404;
    }
    .status-badge.skipped {
      background: #d1ecf1;
      color: #0c5460;
    }
    .test-list {
      margin-top: 20px;
    }
    .test-item {
      padding: 15px;
      border-left: 4px solid #e9ecef;
      margin-bottom: 10px;
      background: #f8f9fa;
      border-radius: 4px;
    }
    .test-item.passed {
      border-left-color: #28a745;
      background: #f1f8f4;
    }
    .test-item.failed {
      border-left-color: #dc3545;
      background: #fdf2f3;
    }
    .test-item .test-name {
      font-weight: 600;
      margin-bottom: 5px;
    }
    .test-item .test-meta {
      font-size: 12px;
      color: #6c757d;
    }
    .test-item .test-error {
      margin-top: 10px;
      padding: 10px;
      background: #fff;
      border: 1px solid #dc3545;
      border-radius: 4px;
      font-family: 'Courier New', monospace;
      font-size: 12px;
      color: #dc3545;
      white-space: pre-wrap;
      overflow-x: auto;
    }
    .test-item .test-screenshot {
      margin-top: 10px;
    }
    .test-item .test-screenshot img {
      max-width: 100%;
      border: 1px solid #dee2e6;
      border-radius: 4px;
    }
    .framework-breakdown {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
      gap: 20px;
      margin-top: 20px;
    }
    .framework-card {
      background: #f8f9fa;
      padding: 20px;
      border-radius: 8px;
      border-left: 4px solid #667eea;
    }
    .framework-card h3 {
      font-size: 18px;
      margin-bottom: 15px;
    }
    .framework-card .stat {
      display: flex;
      justify-content: space-between;
      margin-bottom: 8px;
      font-size: 14px;
    }
    .coverage-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 15px;
      margin-top: 20px;
    }
    .coverage-item {
      text-align: center;
      padding: 20px;
      background: #f8f9fa;
      border-radius: 8px;
    }
    .coverage-item .label {
      font-size: 12px;
      color: #6c757d;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      margin-bottom: 8px;
    }
    .coverage-item .value {
      font-size: 28px;
      font-weight: bold;
      color: ${coverage && coverage.lines >= 80 ? '#28a745' : '#ffc107'};
    }
    .footer {
      padding: 20px 30px;
      background: #f8f9fa;
      border-top: 1px solid #e9ecef;
      text-align: center;
      font-size: 12px;
      color: #6c757d;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🧪 Test Results: ${ticket}</h1>
      <p>Generated on ${new Date(results.timestamp).toLocaleString()} • Duration: ${results.duration.toFixed(2)}s</p>
    </div>

    <div class="summary-cards">
      <div class="card total">
        <h3>Total Tests</h3>
        <div class="value">${summary.totalTests}</div>
      </div>
      <div class="card passed">
        <h3>Passed</h3>
        <div class="value">${summary.passed}</div>
      </div>
      <div class="card failed">
        <h3>Failed</h3>
        <div class="value">${summary.failed}</div>
      </div>
      <div class="card rate">
        <h3>Pass Rate</h3>
        <div class="value">${passRate}%</div>
      </div>
    </div>

    <div class="section">
      <h2>📋 Acceptance Criteria Coverage</h2>
      <table class="ac-matrix">
        <thead>
          <tr>
            <th>AC</th>
            <th>Status</th>
            <th>Tests</th>
            <th>Passed</th>
            <th>Failed</th>
          </tr>
        </thead>
        <tbody>
          ${Object.entries(byAC).map(([ac, data]) => `
            <tr>
              <td>${ac}</td>
              <td>
                <span class="status-badge ${data.status.toLowerCase()}">
                  ${data.status === 'PASSED' ? '✅' : data.status === 'FAILED' ? '❌' : '⚠️'} ${data.status}
                </span>
              </td>
              <td>${data.tests}</td>
              <td>${data.passed}</td>
              <td>${data.failed}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>

    <div class="section">
      <h2>📊 Framework Breakdown</h2>
      <div class="framework-breakdown">
        ${Object.entries(byFramework).map(([framework, data]) => `
          <div class="framework-card">
            <h3>${framework.charAt(0).toUpperCase() + framework.slice(1)}</h3>
            <div class="stat">
              <span>Total:</span>
              <strong>${data.total}</strong>
            </div>
            <div class="stat">
              <span>Passed:</span>
              <strong style="color: #28a745">${data.passed}</strong>
            </div>
            <div class="stat">
              <span>Failed:</span>
              <strong style="color: #dc3545">${data.failed}</strong>
            </div>
            <div class="stat">
              <span>Duration:</span>
              <strong>${data.duration.toFixed(2)}s</strong>
            </div>
          </div>
        `).join('')}
      </div>
    </div>

    ${coverage ? `
    <div class="section">
      <h2>📈 Code Coverage</h2>
      <div class="coverage-grid">
        <div class="coverage-item">
          <div class="label">Lines</div>
          <div class="value">${coverage.lines.toFixed(1)}%</div>
        </div>
        <div class="coverage-item">
          <div class="label">Statements</div>
          <div class="value">${coverage.statements.toFixed(1)}%</div>
        </div>
        <div class="coverage-item">
          <div class="label">Functions</div>
          <div class="value">${coverage.functions.toFixed(1)}%</div>
        </div>
        <div class="coverage-item">
          <div class="label">Branches</div>
          <div class="value">${coverage.branches.toFixed(1)}%</div>
        </div>
      </div>
    </div>
    ` : ''}

    <div class="section">
      <h2>🔍 Detailed Test Results</h2>
      <div class="test-list">
        ${tests.map(test => `
          <div class="test-item ${test.status}">
            <div class="test-name">
              ${test.status === 'passed' ? '✅' : test.status === 'failed' ? '❌' : '⊘'} ${test.name}
            </div>
            <div class="test-meta">
              ${test.framework} ${test.ac ? `• ${test.ac}` : ''} • ${test.duration.toFixed(2)}s
            </div>
            ${test.error ? `<div class="test-error">${this.escapeHtml(test.error)}</div>` : ''}
            ${test.screenshot ? `
              <div class="test-screenshot">
                <img src="${path.relative(path.dirname(outputPath), test.screenshot)}" alt="Screenshot" />
              </div>
            ` : ''}
          </div>
        `).join('')}
      </div>
    </div>

    <div class="footer">
      Generated by E2E Test Automation Agent • <a href="https://github.com">View on GitHub</a>
    </div>
  </div>
</body>
</html>`;
  }

  private escapeHtml(text: string): string {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }
}

/**
 * JUnit XML Generator
 * Creates JUnit XML for CI/CD integration
 */
export class JUnitXMLGenerator implements ReportGenerator {
  async generate(results: AggregatedResults, outputPath: string): Promise<void> {
    const xml = this.generateXML(results);
    fs.writeFileSync(outputPath, xml, 'utf8');
  }

  private generateXML(results: AggregatedResults): string {
    const { summary, tests, ticket } = results;

    const testcases = tests.map(test => {
      const failure = test.status === 'failed' && test.error
        ? `    <failure message="${this.escapeXml(test.error.split('\n')[0])}">\n${this.escapeXml(test.error)}\n    </failure>\n`
        : '';

      const skipped = test.status === 'skipped'
        ? '    <skipped />\n'
        : '';

      return `  <testcase name="${this.escapeXml(test.name)}" classname="${test.framework}" time="${test.duration.toFixed(3)}">\n${failure}${skipped}  </testcase>`;
    }).join('\n');

    return `<?xml version="1.0" encoding="UTF-8"?>
<testsuites name="${ticket}" tests="${summary.totalTests}" failures="${summary.failed}" skipped="${summary.skipped}" time="${results.duration.toFixed(3)}">
  <testsuite name="${ticket}" tests="${summary.totalTests}" failures="${summary.failed}" skipped="${summary.skipped}" time="${results.duration.toFixed(3)}">
${testcases}
  </testsuite>
</testsuites>`;
  }

  private escapeXml(text: string): string {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }
}

/**
 * Markdown Report Generator
 * Creates markdown summary for PR comments and Jira
 */
export class MarkdownReportGenerator implements ReportGenerator {
  async generate(results: AggregatedResults, outputPath: string): Promise<void> {
    const markdown = this.generateMarkdown(results);
    fs.writeFileSync(outputPath, markdown, 'utf8');
  }

  private generateMarkdown(results: AggregatedResults): string {
    const { summary, byAC, byFramework, coverage, tests, ticket } = results;
    const passRate = summary.passRate.toFixed(1);
    const status = parseFloat(passRate) >= 80 ? '✅' : '⚠️';

    let md = `# ${status} Test Results: ${ticket}\n\n`;

    // Summary section
    md += `## 📊 Summary\n\n`;
    md += `- **Total Tests:** ${summary.totalTests}\n`;
    md += `- **Passed:** ${summary.passed} ✅\n`;
    md += `- **Failed:** ${summary.failed} ❌\n`;
    md += `- **Skipped:** ${summary.skipped}\n`;
    md += `- **Pass Rate:** ${passRate}%\n`;
    md += `- **Duration:** ${results.duration.toFixed(2)}s\n\n`;

    // AC Coverage section
    md += `## 🎯 Acceptance Criteria Coverage\n\n`;
    md += `| AC | Status | Tests | Passed | Failed |\n`;
    md += `|---|---|---|---|---|\n`;

    for (const [ac, data] of Object.entries(byAC)) {
      const statusIcon = data.status === 'PASSED' ? '✅' : data.status === 'FAILED' ? '❌' : '⚠️';
      md += `| ${ac} | ${statusIcon} ${data.status} | ${data.tests} | ${data.passed} | ${data.failed} |\n`;
    }
    md += `\n`;

    // Framework breakdown
    md += `## 📦 By Framework\n\n`;
    for (const [framework, data] of Object.entries(byFramework)) {
      md += `### ${framework.charAt(0).toUpperCase() + framework.slice(1)}\n`;
      md += `- Total: ${data.total}\n`;
      md += `- Passed: ${data.passed} ✅\n`;
      md += `- Failed: ${data.failed} ❌\n`;
      md += `- Duration: ${data.duration.toFixed(2)}s\n\n`;
    }

    // Coverage section
    if (coverage) {
      md += `## 📈 Code Coverage\n\n`;
      md += `- **Lines:** ${coverage.lines.toFixed(1)}%\n`;
      md += `- **Statements:** ${coverage.statements.toFixed(1)}%\n`;
      md += `- **Functions:** ${coverage.functions.toFixed(1)}%\n`;
      md += `- **Branches:** ${coverage.branches.toFixed(1)}%\n\n`;
    }

    // Failures section
    const failures = tests.filter(t => t.status === 'failed');
    if (failures.length > 0) {
      md += `## 🔍 Failures\n\n`;
      for (const test of failures) {
        md += `### ${test.name}\n`;
        md += `- **Framework:** ${test.framework}\n`;
        if (test.ac) md += `- **AC:** ${test.ac}\n`;
        md += `- **Duration:** ${test.duration.toFixed(2)}s\n`;
        if (test.error) {
          md += `- **Error:**\n\`\`\`\n${test.error}\n\`\`\`\n`;
        }
        if (test.screenshot) {
          md += `- **Screenshot:** [View](${test.screenshot})\n`;
        }
        md += `\n`;
      }
    }

    // Footer
    md += `---\n`;
    md += `_Generated by E2E Test Automation Agent on ${new Date(results.timestamp).toLocaleString()}_\n`;

    return md;
  }
}

/**
 * JSON Report Generator
 * Creates machine-readable JSON report
 */
export class JSONReportGenerator implements ReportGenerator {
  async generate(results: AggregatedResults, outputPath: string): Promise<void> {
    const json = JSON.stringify(results, null, 2);
    fs.writeFileSync(outputPath, json, 'utf8');
  }
}

/**
 * Report Generator Factory
 * Creates appropriate generator based on format
 */
export class ReportGeneratorFactory {
  static create(format: string): ReportGenerator {
    switch (format.toLowerCase()) {
      case 'html':
        return new HTMLReportGenerator();

      case 'junit':
      case 'xml':
        return new JUnitXMLGenerator();

      case 'markdown':
      case 'md':
        return new MarkdownReportGenerator();

      case 'json':
        return new JSONReportGenerator();

      default:
        throw new Error(`Unsupported report format: ${format}`);
    }
  }
}
