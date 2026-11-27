import '@/index.css';

import React from 'react';
import ReactDOM from 'react-dom/client';

import { App } from '@/app/App';
import { getLocale } from '@/shared/i18n';
import { applyTheme, getInitialTheme } from '@/shared/lib';

applyTheme(getInitialTheme());
document.documentElement.lang = getLocale();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
