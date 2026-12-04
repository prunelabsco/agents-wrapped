#!/usr/bin/env node
import { Command, Option } from 'commander';
import { readClaudeExport } from '../adapters/claude/chat-export.ts';

const program = new Command()
  .name('agents-wrapped')
  .description('A local yearly recap of your AI coding agents.')
  .addOption(
    new Option('--lang <language>', 'Override the UI language').choices([
      'en',
      'id',
    ]),
  )
  .option(
    '--claude-export <zip>',
    'Summarize a Claude.ai export for the current year',
  )
  .option('--demo', 'Print the scaffold demo path');

program.parse();

const { claudeExport, demo, lang } = program.opts<{
  claudeExport?: string;
  demo?: boolean;
  lang?: 'en' | 'id';
}>();
if (demo) {
  console.log(lang ? `/?demo&lang=${lang}` : '/?demo');
} else if (claudeExport) {
  const stats = await readClaudeExport(
    claudeExport,
    { year: new Date().getFullYear() },
    (diagnostic) => {
      program.error(diagnostic.message);
    },
  );
  if (stats) console.log(JSON.stringify(stats));
}
