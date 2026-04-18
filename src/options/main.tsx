import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import { AIConsentModal } from './components/AIConsentModal';
import { Toaster } from '@/ui/toasts/Toaster';
import '@/styles/tailwind.css';

const root = document.getElementById('root');
if (!root) throw new Error('root não encontrado');

ReactDOM.createRoot(root).render(
  <React.StrictMode>
    <App />
    <AIConsentModal />
    <Toaster />
  </React.StrictMode>,
);
