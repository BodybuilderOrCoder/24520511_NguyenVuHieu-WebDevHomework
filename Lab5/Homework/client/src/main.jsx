import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { AppProvider } from './context/AppProvider.jsx';
import { TABS } from './state/appReducer.js';
import './styles/app.css';

// Deep link to a tab (?tab=reels | chat) so a shared URL or an audit opens the right view.
const tab = new URLSearchParams(window.location.search).get('tab');

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AppProvider init={TABS.includes(tab) ? { activeTab: tab } : undefined}>
      <App />
    </AppProvider>
  </StrictMode>,
);
