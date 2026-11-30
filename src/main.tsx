import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { ScreenGallery } from './ui/components/ScreenGallery';
import './ui/styles/theme.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {new URLSearchParams(window.location.search).has('galleria') ? <ScreenGallery /> : <App />}
  </React.StrictMode>
);
