#!/usr/bin/env node
/**
 * CLI Entry Point for Test Automation Agent
 *
 * Usage:
 *   automate-tests TICKET-123 [options]
 *
 * Options:
 *   --run-tests              Execute tests after generation
 *   --skip-collect           Skip AC collection
 *   --frameworks=pw,jest     Comma-separated framework list
 *   --report-format=html,xml Comma-separated report formats
 *   --ci                     CI mode (non-interactive)
 *   --dry-run                Generate tests but don't run
 */

import { TestAutomationOrchestrator, WorkflowConfig } from './orchestrator';

function parseArgs(args: string[]): WorkflowConfig {
  const ticket = args[0];
  if (!ticket) {
    throw new Error('Ticket number is required');
  }

  const config: WorkflowConfig = {
    ticket,
    skipCollect: args.includes('--skip-collect'),
    runTests: args.includes('--run-tests'),
    ci: args.includes('--ci'),
    dryRun: args.includes('--dry-run')
  };

  // Parse --frameworks
  const frameworksArg = args.find(arg => arg.startsWith('--frameworks='));
  if (frameworksArg) {
    config.frameworks = frameworksArg.split('=')[1].split(',').map(f => f.trim());
  }

  // Parse --report-format
  const reportFormatArg = args.find(arg => arg.startsWith('--report-format='));
  if (reportFormatArg) {
    config.reportFormats = reportFormatArg.split('=')[1].split(',').map(f => f.trim());
  }

  return config;
}

function displayUsage(): void {
  console.log(`
Usage: automate-tests TICKET-123 [options]

Options:
  --run-tests              Execute tests after generation
  --skip-collect           Skip AC collection
  --frameworks=pw,jest     Comma-separated framework list (playwright, jest, cypress)
  --report-format=html,xml Comma-separated report formats (html, junit, markdown, json)
  --ci                     CI mode (non-interactive)
  --dry-run                Generate tests but don't run

Examples:
  # Generate tests only
  automate-tests EPS-1234

  # Generate and execute tests
  automate-tests EPS-1234 --run-tests

  # CI mode with specific formats
  automate-tests EPS-1234 --ci --run-tests --report-format=html,junit

  # Dry run (generate but don't execute)
  automate-tests EPS-1234 --dry-run
`);
}

async function main() {
  try {
    const args = process.argv.slice(2);

    if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
      displayUsage();
      process.exit(0);
    }

    const config = parseArgs(args);

    console.log(`
╔═══════════════════════════════════════════════════════════╗
║     E2E Test Automation Agent                             ║
║     Orchestrating test automation workflow...             ║
╚═══════════════════════════════════════════════════════════╝
`);

    const orchestrator = new TestAutomationOrchestrator(config);
    await orchestrator.execute();

    process.exit(0);

  } catch (error) {
    console.error('\n❌ Error:', error instanceof Error ? error.message : error);
    process.exit(1);
  }
}

// Run if executed directly
if (require.main === module) {
  main();
}

export { main };
