/**
 * Test Executor Engine
 *
 * Executes tests programmatically using framework APIs
 * Provides real-time progress updates and artifact collection
 */

import { spawn, ChildProcess } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';

export interface TestProgress {
  type: 'test-start' | 'test-end' | 'suite-start' | 'suite-end' | 'progress';
  testName?: string;
  status?: 'passed' | 'failed' | 'skipped';
  duration?: number;
  error?: string;
  screenshot?: string;
}

export interface TestResults {
  framework: string;
  total: number;
  passed: number;
  failed: number;
  skipped: number;
  duration: number;
  tests: Array<{
    name: string;
    status: 'passed' | 'failed' | 'skipped';
    duration: number;
    error?: string;
    screenshot?: string;
    video?: string;
  }>;
  artifacts: {
    screenshots: string[];
    videos: string[];
    traces: string[];
  };
}

export interface TestExecutor {
  framework: string;
  execute(): Promise<TestResults>;
  onProgress(callback: (progress: TestProgress) => void): void;
  stop(): Promise<void>;
}

/**
 * Playwright Test Executor
 * Uses Playwright Test Runner via CLI with JSON reporter
 */
export class PlaywrightTestExecutor implements TestExecutor {
  public framework = 'playwright';
  private process?: ChildProcess;
  private progressCallback?: (progress: TestProgress) => void;
  private testFile: string;
  private outputDir: string;

  constructor(testFile: string, outputDir: string) {
    this.testFile = testFile;
    this.outputDir = outputDir;
  }

  onProgress(callback: (progress: TestProgress) => void): void {
    this.progressCallback = callback;
  }

  async execute(): Promise<TestResults> {
    return new Promise((resolve, reject) => {
      const resultsFile = path.join(this.outputDir, 'results.json');

      // Ensure output directory exists
      fs.mkdirSync(this.outputDir, { recursive: true });
      fs.mkdirSync(path.join(this.outputDir, 'screenshots'), { recursive: true });
      fs.mkdirSync(path.join(this.outputDir, 'videos'), { recursive: true });

      // Run Playwright with JSON reporter
      const args = [
        'playwright',
        'test',
        this.testFile,
        '--reporter=json',
        `--output=${this.outputDir}`,
        '--screenshot=on',
        '--video=on',
        '--trace=on'
      ];

      this.process = spawn('npx', args, {
        stdio: ['ignore', 'pipe', 'pipe']
      });

      let output = '';
      let errorOutput = '';

      // Capture stdout
      this.process.stdout?.on('data', (data) => {
        output += data.toString();
        this.parsePlaywrightOutput(data.toString());
      });

      // Capture stderr
      this.process.stderr?.on('data', (data) => {
        errorOutput += data.toString();
        console.error('Playwright stderr:', data.toString());
      });

      this.process.on('close', (code) => {
        // Playwright exits with non-zero if tests fail, but that's OK
        // We still parse results
        try {
          // Write output for debugging
          fs.writeFileSync(resultsFile, output);

          const results = this.parseResults(output, this.outputDir);
          resolve(results);
        } catch (error) {
          reject(new Error(`Failed to parse Playwright results: ${error}\n\nOutput: ${output}\n\nError output: ${errorOutput}`));
        }
      });

      this.process.on('error', (error) => {
        reject(new Error(`Failed to execute Playwright: ${error.message}`));
      });
    });
  }

  async stop(): Promise<void> {
    if (this.process) {
      this.process.kill('SIGTERM');
      return new Promise((resolve) => {
        this.process?.on('close', () => resolve());
      });
    }
  }

  private parsePlaywrightOutput(output: string): void {
    // Parse real-time output and emit progress events
    // Playwright outputs test results as JSON when using json reporter
    // But during execution, we can parse stdout for progress

    const lines = output.split('\n');
    for (const line of lines) {
      if (line.includes('Running')) {
        this.progressCallback?.({
          type: 'test-start',
          testName: line
        });
      }
    }
  }

  private parseResults(jsonOutput: string, outputDir: string): TestResults {
    let data: any;

    try {
      // Try to parse as JSON (from json reporter)
      data = JSON.parse(jsonOutput);
    } catch {
      // Fallback: parse from text output if JSON parsing fails
      return this.parseTextOutput(jsonOutput, outputDir);
    }

    const tests: TestResults['tests'] = [];
    let total = 0;
    let passed = 0;
    let failed = 0;
    let skipped = 0;
    let totalDuration = 0;

    // Parse Playwright JSON format
    if (data.suites) {
      for (const suite of data.suites) {
        for (const test of suite.specs || []) {
          total++;
          const status = test.ok ? 'passed' : test.tests?.some((t: any) => t.status === 'skipped') ? 'skipped' : 'failed';

          if (status === 'passed') passed++;
          else if (status === 'failed') failed++;
          else if (status === 'skipped') skipped++;

          const duration = test.tests?.[0]?.results?.[0]?.duration || 0;
          totalDuration += duration;

          tests.push({
            name: test.title,
            status,
            duration,
            error: test.tests?.[0]?.results?.[0]?.error?.message,
            screenshot: test.tests?.[0]?.results?.[0]?.attachments?.find((a: any) =>
              a.name === 'screenshot'
            )?.path,
            video: test.tests?.[0]?.results?.[0]?.attachments?.find((a: any) =>
              a.name === 'video'
            )?.path
          });
        }
      }
    }

    // Collect artifacts
    const screenshots = this.findFiles(path.join(outputDir, 'screenshots'), '.png');
    const videos = this.findFiles(path.join(outputDir, 'videos'), '.webm');
    const traces = this.findFiles(outputDir, '.zip');

    return {
      framework: 'playwright',
      total,
      passed,
      failed,
      skipped,
      duration: totalDuration / 1000, // Convert to seconds
      tests,
      artifacts: {
        screenshots,
        videos,
        traces
      }
    };
  }

  private parseTextOutput(output: string, outputDir: string): TestResults {
    // Fallback text parser for when JSON reporter doesn't work
    const tests: TestResults['tests'] = [];
    let total = 0;
    let passed = 0;
    let failed = 0;

    const lines = output.split('\n');
    for (const line of lines) {
      if (line.includes('✓') || line.includes('passed')) {
        total++;
        passed++;
        tests.push({
          name: line.trim(),
          status: 'passed',
          duration: 0
        });
      } else if (line.includes('✗') || line.includes('failed')) {
        total++;
        failed++;
        tests.push({
          name: line.trim(),
          status: 'failed',
          duration: 0
        });
      }
    }

    return {
      framework: 'playwright',
      total,
      passed,
      failed,
      skipped: 0,
      duration: 0,
      tests,
      artifacts: {
        screenshots: this.findFiles(path.join(outputDir, 'screenshots'), '.png'),
        videos: this.findFiles(path.join(outputDir, 'videos'), '.webm'),
        traces: this.findFiles(outputDir, '.zip')
      }
    };
  }

  private findFiles(dir: string, extension: string): string[] {
    if (!fs.existsSync(dir)) return [];

    try {
      return fs.readdirSync(dir)
        .filter(file => file.endsWith(extension))
        .map(file => path.join(dir, file));
    } catch {
      return [];
    }
  }
}

/**
 * Jest Test Executor
 * Uses Jest programmatic API
 */
export class JestTestExecutor implements TestExecutor {
  public framework = 'jest';
  private process?: ChildProcess;
  private progressCallback?: (progress: TestProgress) => void;
  private testFiles: string[];
  private outputDir: string;

  constructor(testFiles: string[], outputDir: string) {
    this.testFiles = testFiles;
    this.outputDir = outputDir;
  }

  onProgress(callback: (progress: TestProgress) => void): void {
    this.progressCallback = callback;
  }

  async execute(): Promise<TestResults> {
    return new Promise((resolve, reject) => {
      const resultsFile = path.join(this.outputDir, 'results.json');
      const coverageDir = path.join(this.outputDir, '../coverage');

      // Ensure output directory exists
      fs.mkdirSync(this.outputDir, { recursive: true });

      // Run Jest with JSON reporter
      const args = [
        'jest',
        ...this.testFiles,
        '--json',
        `--outputFile=${resultsFile}`,
        '--coverage',
        `--coverageDirectory=${coverageDir}`,
        '--verbose'
      ];

      this.process = spawn('npx', args, {
        stdio: ['ignore', 'pipe', 'pipe']
      });

      let output = '';
      let errorOutput = '';

      this.process.stdout?.on('data', (data) => {
        output += data.toString();
        this.parseJestOutput(data.toString());
      });

      this.process.stderr?.on('data', (data) => {
        errorOutput += data.toString();
      });

      this.process.on('close', (code) => {
        try {
          // Jest writes JSON to file, read it
          let results: TestResults;
          if (fs.existsSync(resultsFile)) {
            const jsonData = fs.readFileSync(resultsFile, 'utf8');
            results = this.parseResults(JSON.parse(jsonData), coverageDir);
          } else {
            // Fallback: parse from stdout
            results = this.parseTextResults(output);
          }

          resolve(results);
        } catch (error) {
          reject(new Error(`Failed to parse Jest results: ${error}\n\nOutput: ${output}`));
        }
      });

      this.process.on('error', (error) => {
        reject(new Error(`Failed to execute Jest: ${error.message}`));
      });
    });
  }

  async stop(): Promise<void> {
    if (this.process) {
      this.process.kill('SIGTERM');
      return new Promise((resolve) => {
        this.process?.on('close', () => resolve());
      });
    }
  }

  private parseJestOutput(output: string): void {
    const lines = output.split('\n');
    for (const line of lines) {
      if (line.includes('PASS') || line.includes('FAIL')) {
        this.progressCallback?.({
          type: 'progress',
          testName: line
        });
      }
    }
  }

  private parseResults(data: any, coverageDir: string): TestResults {
    const tests: TestResults['tests'] = [];
    let total = 0;
    let passed = 0;
    let failed = 0;
    let skipped = 0;
    let totalDuration = 0;

    // Parse Jest JSON format
    for (const testResult of data.testResults || []) {
      for (const assertionResult of testResult.assertionResults || []) {
        total++;
        const status = assertionResult.status === 'passed' ? 'passed' :
                      assertionResult.status === 'pending' ? 'skipped' : 'failed';

        if (status === 'passed') passed++;
        else if (status === 'failed') failed++;
        else if (status === 'skipped') skipped++;

        const duration = assertionResult.duration || 0;
        totalDuration += duration;

        tests.push({
          name: assertionResult.title,
          status,
          duration,
          error: assertionResult.failureMessages?.join('\n')
        });
      }
    }

    // Parse coverage if available
    const coverage = this.parseCoverage(coverageDir);

    return {
      framework: 'jest',
      total,
      passed,
      failed,
      skipped,
      duration: totalDuration / 1000,
      tests,
      artifacts: {
        screenshots: [],
        videos: [],
        traces: coverage ? [path.join(coverageDir, 'lcov-report', 'index.html')] : []
      }
    };
  }

  private parseTextResults(output: string): TestResults {
    const tests: TestResults['tests'] = [];
    let total = 0;
    let passed = 0;
    let failed = 0;

    const lines = output.split('\n');
    for (const line of lines) {
      if (line.includes('✓') || line.includes('PASS')) {
        total++;
        passed++;
        tests.push({
          name: line.trim(),
          status: 'passed',
          duration: 0
        });
      } else if (line.includes('✗') || line.includes('FAIL')) {
        total++;
        failed++;
        tests.push({
          name: line.trim(),
          status: 'failed',
          duration: 0
        });
      }
    }

    return {
      framework: 'jest',
      total,
      passed,
      failed,
      skipped: 0,
      duration: 0,
      tests,
      artifacts: {
        screenshots: [],
        videos: [],
        traces: []
      }
    };
  }

  private parseCoverage(coverageDir: string): any {
    const coverageSummaryPath = path.join(coverageDir, 'coverage-summary.json');
    if (fs.existsSync(coverageSummaryPath)) {
      return JSON.parse(fs.readFileSync(coverageSummaryPath, 'utf8'));
    }
    return null;
  }
}

/**
 * Test Executor Factory
 * Creates appropriate executor based on framework
 */
export class TestExecutorFactory {
  static create(framework: string, config: any): TestExecutor {
    switch (framework.toLowerCase()) {
      case 'playwright':
        return new PlaywrightTestExecutor(config.testFile, config.outputDir);

      case 'jest':
        return new JestTestExecutor(config.testFiles, config.outputDir);

      default:
        throw new Error(`Unsupported test framework: ${framework}`);
    }
  }
}
