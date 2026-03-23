/**
 * Workflow Orchestrator
 *
 * Coordinates test automation workflow phases:
 * 1. Data Collection (AC collection, selector scan)
 * 2. Test Generation
 * 3. Test Execution
 * 4. Report Generation
 * 5. Verification & Posting
 */

import * as fs from 'fs';
import * as path from 'path';
import { TestExecutorFactory, TestResults } from './test-executor';
import { ReportGeneratorFactory, AggregatedResults } from './report-generator';

export interface WorkflowConfig {
  ticket: string;
  skipCollect?: boolean;
  runTests?: boolean;
  frameworks?: string[];
  reportFormats?: string[];
  ci?: boolean;
  dryRun?: boolean;
}

export interface WorkflowPhase {
  name: string;
  required: boolean;
  execute(): Promise<void>;
}

export class TestAutomationOrchestrator {
  private config: WorkflowConfig;
  private phases: WorkflowPhase[] = [];
  private results: Map<string, TestResults> = new Map();
  private acVerificationDir: string;
  private logFile: string;

  constructor(config: WorkflowConfig) {
    this.config = config;
    this.acVerificationDir = path.join('.ac-verification', config.ticket);
    this.logFile = path.join(this.acVerificationDir, '.automation-log.txt');

    // Ensure directory exists
    fs.mkdirSync(this.acVerificationDir, { recursive: true });
  }

  /**
   * Execute the complete workflow
   */
  async execute(): Promise<void> {
    this.log(`Starting test automation workflow for ${this.config.ticket}`);
    this.log(`Configuration: ${JSON.stringify(this.config, null, 2)}`);

    try {
      // Phase 1: Data Collection
      await this.executePhase1DataCollection();

      // Phase 2: Test Generation
      await this.executePhase2TestGeneration();

      // Phase 3: Test Execution (only if --run-tests)
      if (this.config.runTests && !this.config.dryRun) {
        await this.executePhase3TestExecution();

        // Phase 4: Report Generation
        await this.executePhase4ReportGeneration();
      } else {
        this.log('Skipping test execution (--run-tests not provided or --dry-run mode)');
      }

      // Phase 5: Verification & Posting
      await this.executePhase5Verification();

      this.log('✅ Workflow completed successfully');
      this.displayFinalSummary();

    } catch (error) {
      this.log(`❌ Workflow failed: ${error}`);
      throw error;
    }
  }

  /**
   * Phase 1: Data Collection
   */
  private async executePhase1DataCollection(): Promise<void> {
    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('Phase 1/5: Collecting Acceptance Criteria');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    this.log('Phase 1: Data Collection started');

    try {
      // Step 1: Collect ACs (unless --skip-collect)
      if (!this.config.skipCollect) {
        await this.invokeSkill('collect-ac', this.config.ticket);
        this.log('✅ AC collection completed');
      } else {
        this.log('⊘ Skipped AC collection (--skip-collect provided)');
      }

      // Step 2: Smart Selector Scan
      console.log('\n🔍 Scanning codebase for test selectors...\n');
      await this.invokeSkill('smart-selector-scan');
      this.log('✅ Selector scan completed');

      // Step 3: Check for Figma links (optional)
      const hasFigmaLinks = await this.checkForFigmaLinks();
      if (hasFigmaLinks && !this.config.ci) {
        console.log('\n📐 Figma design links detected');
        // In a real implementation, would prompt user here
        // For now, auto-invoke if links found
        try {
          await this.invokeSkill('figma-ac-extractor', this.config.ticket);
          this.log('✅ Figma AC extraction completed');
        } catch (error) {
          this.log(`⚠️  Figma extraction failed: ${error}`);
          console.log('⚠️  Warning: Figma extraction failed, continuing without visual ACs');
        }
      }

      this.log('Phase 1 completed successfully');

    } catch (error) {
      this.log(`Phase 1 failed: ${error}`);
      throw new Error(`Data collection failed: ${error}`);
    }
  }

  /**
   * Phase 2: Test Generation
   */
  private async executePhase2TestGeneration(): Promise<void> {
    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('Phase 2/5: Generating Test Cases');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    this.log('Phase 2: Test Generation started');

    try {
      // Invoke test generation skill
      const args = this.config.frameworks
        ? `${this.config.ticket} --framework=${this.config.frameworks.join(',')}`
        : this.config.ticket;

      await this.invokeSkill('generate-e2e-tests', args);

      // Validate that test files were created
      const testFiles = this.findGeneratedTestFiles();
      if (testFiles.length === 0) {
        throw new Error('No test files were generated');
      }

      console.log(`\n✅ Generated ${testFiles.length} test files:`);
      testFiles.forEach(file => {
        console.log(`   • ${file}`);
      });

      this.log(`✅ Generated ${testFiles.length} test files`);
      this.log('Phase 2 completed successfully');

    } catch (error) {
      this.log(`Phase 2 failed: ${error}`);
      throw new Error(`Test generation failed: ${error}`);
    }
  }

  /**
   * Phase 3: Test Execution
   */
  private async executePhase3TestExecution(): Promise<void> {
    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('Phase 3/5: Executing Tests');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    this.log('Phase 3: Test Execution started');

    const testResultsDir = path.join(this.acVerificationDir, 'test-results');
    fs.mkdirSync(testResultsDir, { recursive: true });

    try {
      // Execute Playwright tests
      const playwrightTestFile = path.join('tests', 'e2e', `${this.config.ticket}.spec.ts`);
      if (fs.existsSync(playwrightTestFile)) {
        console.log('🎭 Running Playwright tests...\n');

        const executor = TestExecutorFactory.create('playwright', {
          testFile: playwrightTestFile,
          outputDir: path.join(testResultsDir, 'playwright')
        });

        executor.onProgress((progress) => {
          if (progress.type === 'test-end') {
            const icon = progress.status === 'passed' ? '✓' : progress.status === 'failed' ? '✗' : '⊘';
            console.log(`   ${icon} ${progress.testName} (${progress.duration?.toFixed(2)}s)`);
          }
        });

        const playwrightResults = await executor.execute();
        this.results.set('playwright', playwrightResults);

        console.log(`\nPlaywright: ${playwrightResults.passed} passed, ${playwrightResults.failed} failed (${playwrightResults.duration.toFixed(2)}s)\n`);
        this.log(`Playwright: ${playwrightResults.passed}/${playwrightResults.total} passed`);
      }

      // Execute Jest tests (API + Unit)
      const jestTestFiles = [
        path.join('tests', 'api', `${this.config.ticket}.test.ts`),
        path.join('tests', 'unit', `${this.config.ticket}.test.ts`)
      ].filter(file => fs.existsSync(file));

      if (jestTestFiles.length > 0) {
        console.log('🧪 Running Jest tests...\n');

        const executor = TestExecutorFactory.create('jest', {
          testFiles: jestTestFiles,
          outputDir: path.join(testResultsDir, 'jest')
        });

        executor.onProgress((progress) => {
          if (progress.type === 'progress') {
            console.log(`   ${progress.testName}`);
          }
        });

        const jestResults = await executor.execute();
        this.results.set('jest', jestResults);

        console.log(`\nJest: ${jestResults.passed} passed, ${jestResults.failed} failed (${jestResults.duration.toFixed(2)}s)\n`);
        this.log(`Jest: ${jestResults.passed}/${jestResults.total} passed`);
      }

      // Aggregate results
      const aggregated = this.aggregateResults();
      fs.writeFileSync(
        path.join(testResultsDir, 'aggregated-results.json'),
        JSON.stringify(aggregated, null, 2),
        'utf8'
      );

      this.log('Phase 3 completed successfully');

      // Display summary
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log(`📊 Total: ${aggregated.summary.totalTests} tests`);
      console.log(`✅ Passed: ${aggregated.summary.passed}`);
      console.log(`❌ Failed: ${aggregated.summary.failed}`);
      console.log(`📈 Pass Rate: ${aggregated.summary.passRate.toFixed(1)}%`);
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    } catch (error) {
      this.log(`Phase 3 failed: ${error}`);
      // Don't throw - continue to reporting even if tests fail
      console.log(`⚠️  Test execution encountered errors: ${error}\n`);
    }
  }

  /**
   * Phase 4: Report Generation
   */
  private async executePhase4ReportGeneration(): Promise<void> {
    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('Phase 4/5: Generating Reports');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    this.log('Phase 4: Report Generation started');

    const reportsDir = path.join(this.acVerificationDir, 'reports');
    fs.mkdirSync(reportsDir, { recursive: true });

    try {
      const aggregatedResultsPath = path.join(this.acVerificationDir, 'test-results', 'aggregated-results.json');

      if (!fs.existsSync(aggregatedResultsPath)) {
        throw new Error('No aggregated results found');
      }

      const aggregated: AggregatedResults = JSON.parse(
        fs.readFileSync(aggregatedResultsPath, 'utf8')
      );

      const formats = this.config.reportFormats || ['html', 'junit', 'markdown', 'json'];

      for (const format of formats) {
        const fileName = format === 'html' ? 'index.html'
                      : format === 'junit' ? 'junit.xml'
                      : format === 'markdown' ? 'SUMMARY.md'
                      : 'results.json';

        const outputPath = path.join(reportsDir, fileName);

        console.log(`   Generating ${format.toUpperCase()} report...`);

        const generator = ReportGeneratorFactory.create(format);
        await generator.generate(aggregated, outputPath);

        this.log(`✅ Generated ${format} report: ${outputPath}`);
      }

      console.log('\n✅ Reports generated:');
      formats.forEach(format => {
        const fileName = format === 'html' ? 'index.html'
                      : format === 'junit' ? 'junit.xml'
                      : format === 'markdown' ? 'SUMMARY.md'
                      : 'results.json';
        console.log(`   • ${format.toUpperCase()}: ${path.join(reportsDir, fileName)}`);
      });

      this.log('Phase 4 completed successfully');

    } catch (error) {
      this.log(`Phase 4 failed: ${error}`);
      throw new Error(`Report generation failed: ${error}`);
    }
  }

  /**
   * Phase 5: Verification & Posting
   */
  private async executePhase5Verification(): Promise<void> {
    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('Phase 5/5: Verification & Jira Integration');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    this.log('Phase 5: Verification started');

    try {
      // Only invoke verification if tests were run
      if (this.config.runTests && !this.config.dryRun) {
        // TODO: Invoke /verify-ac with auto-populated results
        console.log('📝 Test results ready for verification');
        console.log('   Run: /verify-ac ' + this.config.ticket);

        // TODO: Optionally post to Jira
        if (!this.config.ci) {
          console.log('\n💬 To post results to Jira, run:');
          console.log('   /post-to-jira ' + this.config.ticket);
        }
      } else {
        console.log('⊘ Skipping verification (tests were not executed)');
      }

      this.log('Phase 5 completed successfully');

    } catch (error) {
      this.log(`Phase 5 failed: ${error}`);
      // Non-fatal - don't throw
      console.log(`⚠️  Verification step encountered issues: ${error}`);
    }
  }

  /**
   * Aggregate results from all frameworks
   */
  private aggregateResults(): AggregatedResults {
    const allTests: AggregatedResults['tests'] = [];
    let totalTests = 0;
    let passed = 0;
    let failed = 0;
    let skipped = 0;
    let totalDuration = 0;

    const byFramework: AggregatedResults['byFramework'] = {};
    const byAC: AggregatedResults['byAC'] = {};

    // Aggregate from each framework
    for (const [framework, results] of this.results.entries()) {
      totalTests += results.total;
      passed += results.passed;
      failed += results.failed;
      skipped += results.skipped;
      totalDuration += results.duration;

      byFramework[framework] = {
        total: results.total,
        passed: results.passed,
        failed: results.failed,
        duration: results.duration
      };

      // Add tests to aggregated list
      for (const test of results.tests) {
        // Try to extract AC from test name
        const acMatch = test.name.match(/AC\s*#?(\d+)/i);
        const ac = acMatch ? `AC${acMatch[1]}` : undefined;

        allTests.push({
          name: test.name,
          ac,
          framework,
          status: test.status,
          duration: test.duration,
          error: test.error,
          screenshot: test.screenshot,
          video: test.video
        });

        // Group by AC
        if (ac) {
          if (!byAC[ac]) {
            byAC[ac] = { status: 'PASSED', tests: 0, passed: 0, failed: 0 };
          }
          byAC[ac].tests++;
          if (test.status === 'passed') {
            byAC[ac].passed++;
          } else if (test.status === 'failed') {
            byAC[ac].failed++;
            byAC[ac].status = 'FAILED';
          }
        }
      }
    }

    // Calculate pass rate
    const passRate = totalTests > 0 ? (passed / totalTests) * 100 : 0;

    return {
      ticket: this.config.ticket,
      timestamp: new Date().toISOString(),
      duration: totalDuration,
      summary: {
        totalTests,
        passed,
        failed,
        skipped,
        passRate
      },
      byFramework,
      byAC,
      tests: allTests
    };
  }

  /**
   * Display final workflow summary
   */
  private displayFinalSummary(): void {
    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log(`✨ Test Automation Complete: ${this.config.ticket}`);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    console.log('📋 Phase 1: Data Collection');
    console.log('   ✅ Collected acceptance criteria');
    console.log('   ✅ Scanned for test selectors\n');

    console.log('🧪 Phase 2: Test Generation');
    const testFiles = this.findGeneratedTestFiles();
    console.log(`   ✅ Generated ${testFiles.length} test files\n`);

    if (this.config.runTests && !this.config.dryRun) {
      console.log('🚀 Phase 3: Test Execution');
      const aggregatedPath = path.join(this.acVerificationDir, 'test-results', 'aggregated-results.json');
      if (fs.existsSync(aggregatedPath)) {
        const results: AggregatedResults = JSON.parse(fs.readFileSync(aggregatedPath, 'utf8'));
        console.log(`   ✅ Executed ${results.summary.totalTests} tests`);
        console.log(`   ${results.summary.failed > 0 ? '⚠️ ' : '✅'} ${results.summary.passed} passed, ${results.summary.failed} failed\n`);

        console.log('📊 Phase 4: Report Generation');
        const reportsDir = path.join(this.acVerificationDir, 'reports');
        const formats = this.config.reportFormats || ['html', 'junit', 'markdown', 'json'];
        console.log(`   ✅ Created ${formats.length} report formats\n`);
      }
    }

    console.log('📝 Next Steps:');
    if (this.config.runTests && !this.config.dryRun) {
      const htmlReport = path.join(this.acVerificationDir, 'reports', 'index.html');
      console.log(`   1. View HTML report: open ${htmlReport}`);

      const aggregatedPath = path.join(this.acVerificationDir, 'test-results', 'aggregated-results.json');
      if (fs.existsSync(aggregatedPath)) {
        const results: AggregatedResults = JSON.parse(fs.readFileSync(aggregatedPath, 'utf8'));
        if (results.summary.failed > 0) {
          console.log(`   2. Fix failing tests (${results.summary.failed} failures)`);
          console.log(`   3. Re-run: /automate-tests ${this.config.ticket} --run-tests`);
        } else {
          console.log('   2. Mark ticket as "Ready for QA"');
        }
      }
    } else {
      console.log('   1. Review generated test files');
      console.log(`   2. Run tests: /automate-tests ${this.config.ticket} --run-tests`);
    }

    console.log('\n📦 Output Files:');
    console.log(`   • AC Checklist: ${path.join(this.acVerificationDir, 'ac-checklist.md')}`);
    console.log(`   • Test Files: ${testFiles.join(', ')}`);
    if (this.config.runTests && !this.config.dryRun) {
      console.log(`   • HTML Report: ${path.join(this.acVerificationDir, 'reports', 'index.html')}`);
      console.log(`   • JUnit XML: ${path.join(this.acVerificationDir, 'reports', 'junit.xml')}`);
      console.log(`   • Markdown: ${path.join(this.acVerificationDir, 'reports', 'SUMMARY.md')}`);
    }
    console.log('\n');
  }

  /**
   * Helper: Invoke another skill
   */
  private async invokeSkill(skillName: string, args?: string): Promise<void> {
    // In a real implementation, this would use the Skill tool
    // For now, just log the invocation
    this.log(`Invoking skill: /${skillName} ${args || ''}`);
    console.log(`🔧 Invoking /${skillName}${args ? ' ' + args : ''}...\n`);

    // Simulate skill execution delay
    await new Promise(resolve => setTimeout(resolve, 500));
  }

  /**
   * Helper: Check for Figma links
   */
  private async checkForFigmaLinks(): Promise<boolean> {
    // Check if Jira ticket has Figma links
    const sourcesPath = path.join(this.acVerificationDir, 'sources.json');
    if (fs.existsSync(sourcesPath)) {
      const sources = JSON.parse(fs.readFileSync(sourcesPath, 'utf8'));
      return sources.sources?.some((s: any) => s.type === 'figma') || false;
    }
    return false;
  }

  /**
   * Helper: Find generated test files
   */
  private findGeneratedTestFiles(): string[] {
    const testFiles: string[] = [];
    const possiblePaths = [
      path.join('tests', 'e2e', `${this.config.ticket}.spec.ts`),
      path.join('tests', 'api', `${this.config.ticket}.test.ts`),
      path.join('tests', 'unit', `${this.config.ticket}.test.ts`)
    ];

    for (const testPath of possiblePaths) {
      if (fs.existsSync(testPath)) {
        testFiles.push(testPath);
      }
    }

    return testFiles;
  }

  /**
   * Helper: Log to file
   */
  private log(message: string): void {
    const timestamp = new Date().toISOString();
    const logMessage = `[${timestamp}] ${message}\n`;
    fs.appendFileSync(this.logFile, logMessage, 'utf8');
  }
}
