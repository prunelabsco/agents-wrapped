import { text } from 'node:stream/consumers';
import { openPromise } from 'yauzl';
import { z } from 'zod';
import type { AdapterEnv, ChatStats, YearRange } from '../../shared/schema.ts';
import {
  dateInYear,
  dateTimeSchema,
  inputDiagnostic,
  localDateFormatter,
} from './source.ts';

const conversationSchema = z.object({
  create_time: z.unknown().optional(),
  chat_messages: z.array(z.unknown()).optional().catch(undefined),
});
const messageSchema = z.object({ create_time: z.unknown().optional() });

function summarize(data: unknown[], range: YearRange): ChatStats {
  const formatter = localDateFormatter(range);
  const inYear = (value: unknown) => {
    const timestamp = dateTimeSchema.safeParse(value);
    return (
      timestamp.success &&
      dateInYear(formatter.format(new Date(timestamp.data)), range)
    );
  };
  const stats = { conversations: 0, messages: 0 };
  for (const item of data) {
    const conversation = conversationSchema.safeParse(item);
    if (!conversation.success) continue;

    let messages = 0;
    for (const item of conversation.data.chat_messages ?? []) {
      const message = messageSchema.safeParse(item);
      if (message.success && inYear(message.data.create_time)) messages++;
    }
    stats.messages += messages;
    if (messages > 0 || inYear(conversation.data.create_time))
      stats.conversations++;
  }
  return stats;
}

export async function readClaudeExport(
  path: string,
  range: YearRange,
  report: AdapterEnv['onDiagnostic'],
): Promise<ChatStats | undefined> {
  let content: string | undefined;
  try {
    const zip = await openPromise(path, { autoClose: false });
    try {
      for await (const entry of zip.eachEntry()) {
        if (entry.fileName !== 'conversations.json') continue;
        content = await text(await zip.openReadStreamPromise(entry));
        break;
      }
    } finally {
      zip.close();
    }
  } catch {
    inputDiagnostic(report, 'unreadable_file', 'chat export');
    return;
  }

  let conversations: unknown[];
  try {
    const value: unknown = JSON.parse(content ?? '');
    conversations = z.array(z.unknown()).parse(value);
  } catch {
    inputDiagnostic(report, 'invalid_file', 'chat export');
    return;
  }
  return summarize(conversations, range);
}
