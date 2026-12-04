import type { AgentAdapter } from '../../shared/schema.ts';
import {
  configRoot,
  dateInYear,
  localDateFormatter,
  transcriptFiles,
} from './source.ts';
import { readTranscript, transcriptRows } from './transcript.ts';

export const claudeAdapter: AgentAdapter = {
  id: 'claude',
  displayName: 'Claude Code',
  async detect(env, range) {
    const files = await transcriptFiles(env);
    if (files.length === 0) return null;

    const formatter = localDateFormatter(range);
    let oldestTs: string | undefined;
    let firstDay: string | undefined;
    for await (const row of transcriptRows(env, files)) {
      if (!oldestTs || row.ts < oldestTs) oldestTs = row.ts;
      const day = formatter.format(new Date(row.ts));
      if (dateInYear(day, range) && (!firstDay || day < firstDay))
        firstDay = day;
    }

    const partial = firstDay === undefined || firstDay.slice(5) > '01-21';
    return {
      agent: 'claude',
      roots: [configRoot(env)],
      fileCount: files.length,
      oldestTs,
      partial,
      notes: partial ? ['Claude transcript coverage is partial.'] : [],
    };
  },
  read: readTranscript,
};
