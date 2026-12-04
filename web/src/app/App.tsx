import type { Messages } from '../i18n/en';
import { Stage } from '../stage/Stage';
import styles from './App.module.css';

export function App({ messages }: { messages: Messages }) {
  return (
    <main className={styles.layout}>
      <Stage messages={messages} />
    </main>
  );
}
