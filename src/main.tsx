import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './infrastructure/ui/styles/app.css';
import { App } from './App';

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('ルート要素 (#root) が見つかりません。');
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
