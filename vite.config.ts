import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    base: '/the-last-escape/',
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['icon.svg', 'apple-touch-icon.png'],
        manifest: {
          id: '/the-last-escape/',
          scope: '/the-last-escape/',
          name: 'The Last Escape',
          short_name: 'Last Escape',
          description: 'Offline 3D educational horror-survival game',
          theme_color: '#090b10',
          background_color: '#090b10',
          display: 'standalone',
          orientation: 'any',
          start_url: '/the-last-escape/',
        },
      }),
    ],
  };
});
