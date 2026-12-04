import type { Messages } from '../i18n/en';
import { Player } from '../player/Player';
import styles from './App.module.css';

export function App({ messages }: { messages: Messages }) {
  return (
    <main className={styles.layout}>
      <Player
        messages={messages}
        slides={[
          {
            id: 'scaffold',
            a11y: `${messages.scaffoldStatus}. ${messages.completePrompt}`,
            status: messages.scaffoldStatus,
            draw: () => {},
          },
        ]}
      />
    </main>
  );
}
