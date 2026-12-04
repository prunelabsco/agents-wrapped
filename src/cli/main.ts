#!/usr/bin/env node
import { Command, Option } from 'commander';

const program = new Command()
  .name('agents-wrapped')
  .description('A local yearly recap of your AI coding agents.')
  .addOption(
    new Option('--lang <language>', 'Override the UI language').choices([
      'en',
      'id',
    ]),
  )
  .option('--demo', 'Print the scaffold demo path');

program.parse();

const { demo, lang } = program.opts<{ demo?: boolean; lang?: 'en' | 'id' }>();
if (demo) {
  console.log(lang ? `/?demo&lang=${lang}` : '/?demo');
}
