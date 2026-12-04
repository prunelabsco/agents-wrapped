import type { AgentId } from '../../../src/shared/schema';
import type { Messages } from '../i18n/en';
import { Player } from '../player/Player';

export function App({
  messages,
  agent,
}: {
  messages: Messages;
  agent?: AgentId;
}) {
  return (
    <Player
      messages={messages}
      agent={agent}
      slides={[
        {
          id: 'scaffold',
          a11y: `${messages.scaffoldStatus}. ${messages.completePrompt}`,
          status: messages.scaffoldStatus,
          draw: () => {},
        },
      ]}
    />
  );
}
