import '@fontsource-variable/archivo';
import '@fontsource-variable/jetbrains-mono';
import './theme/tokens.css';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { DataContext, loadViewerData } from './app/DataContext';
import { detectLanguage } from './i18n/detect';
import { en } from './i18n/en';
import { id } from './i18n/id';

const url = new URL(window.location.href);
const language = detectLanguage(
  navigator.language,
  url.searchParams.get('lang'),
);
const messages = language === 'id' ? id : en;
const root = document.getElementById('root');

document.documentElement.lang = language;
document.title = messages.title;
if (root) {
  void loadViewerData(url).then(
    (data) =>
      createRoot(root).render(
        <DataContext.Provider value={data}>
          <App
            initialLanguage={language}
            agent={data.recap?.agents[0]?.agent}
          />
        </DataContext.Provider>,
      ),
    () => {
      root.textContent = messages.recapLoadError;
    },
  );
}
