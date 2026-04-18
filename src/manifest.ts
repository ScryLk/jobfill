import { defineManifest } from '@crxjs/vite-plugin';
import pkg from '../package.json' with { type: 'json' };

export default defineManifest({
  manifest_version: 3,
  name: 'JobFill',
  short_name: 'JobFill',
  description:
    'Preenche cadastros e currículos em sites de vagas automaticamente, com apoio de IA.',
  version: pkg.version,
  icons: {
    16: 'icons/icon-16.png',
    32: 'icons/icon-32.png',
    48: 'icons/icon-48.png',
    128: 'icons/icon-128.png',
  },
  action: {
    default_title: 'JobFill',
    default_popup: 'src/popup/index.html',
    default_icon: {
      16: 'icons/icon-16.png',
      32: 'icons/icon-32.png',
      48: 'icons/icon-48.png',
      128: 'icons/icon-128.png',
    },
  },
  options_page: 'src/options/index.html',
  background: {
    service_worker: 'src/background/service-worker.ts',
    type: 'module',
  },
  content_scripts: [
    {
      matches: [
        'https://*.gupy.io/*',
        'https://portal.gupy.io/*',
        'https://*.kenoby.com/*',
        'https://*.solides.com.br/*',
        'https://*.abler.com.br/*',
        'https://*.myworkdayjobs.com/*',
        'https://*.successfactors.com/*',
        'https://*.linkedin.com/jobs/*',
      ],
      js: ['src/content/index.ts'],
      run_at: 'document_idle',
      all_frames: false,
    },
  ],
  permissions: ['storage', 'activeTab', 'scripting'],
  host_permissions: [
    'https://*.gupy.io/*',
    'https://portal.gupy.io/*',
    'https://*.kenoby.com/*',
    'https://*.solides.com.br/*',
    'https://*.abler.com.br/*',
    'https://*.myworkdayjobs.com/*',
    'https://*.successfactors.com/*',
    'https://*.linkedin.com/*',
  ],
  web_accessible_resources: [
    {
      resources: ['icons/*.png'],
      matches: ['<all_urls>'],
    },
  ],
  content_security_policy: {
    extension_pages:
      "script-src 'self'; object-src 'self'; connect-src 'self' https://generativelanguage.googleapis.com",
  },
});
