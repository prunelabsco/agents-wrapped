import { useEffect, useState } from 'react';
import type { AgentId } from '../../../src/shared/schema';
import type { Language } from '../i18n/detect';
import { en } from '../i18n/en';
import { id } from '../i18n/id';
import { Player } from '../player/Player';

export function App({
  initialLanguage,
  agent,
}: {
  initialLanguage: Language;
  agent?: AgentId;
}) {
  const [language, setLanguage] = useState(initialLanguage);
  const messages = language === 'id' ? id : en;

  useEffect(() => {
    document.documentElement.lang = language;
    document.title = messages.title;
  }, [language, messages.title]);

  function toggleLanguage() {
    const nextLanguage = language === 'id' ? 'en' : 'id';
    const url = new URL(window.location.href);
    url.searchParams.set('lang', nextLanguage);
    window.history.replaceState(window.history.state, '', url);
    setLanguage(nextLanguage);
  }

  return (
    <Player
      messages={messages}
      language={language}
      onLanguageToggle={toggleLanguage}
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
