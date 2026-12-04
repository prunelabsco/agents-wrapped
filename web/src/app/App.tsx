import { useContext, useEffect, useState } from 'react';
import type { Language } from '../i18n/detect';
import { en } from '../i18n/en';
import { id } from '../i18n/id';
import { Player } from '../player/Player';
import { slideRegistry } from '../slides/registry';
import { DataContext } from './DataContext';

export function App({ initialLanguage }: { initialLanguage: Language }) {
  const data = useContext(DataContext);
  const [language, setLanguage] = useState(initialLanguage);
  const [hideProjects, setHideProjects] = useState(data.hideProjects);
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

  function toggleHideProjects() {
    const next = !hideProjects;
    const url = new URL(window.location.href);
    if (next) url.searchParams.set('hideProjects', '1');
    else url.searchParams.delete('hideProjects');
    window.history.replaceState(window.history.state, '', url);
    setHideProjects(next);
  }

  return (
    <Player
      messages={messages}
      language={language}
      onLanguageToggle={toggleLanguage}
      onHideProjectsToggle={toggleHideProjects}
      data={{ ...data, hideProjects }}
      definitions={slideRegistry}
    />
  );
}
