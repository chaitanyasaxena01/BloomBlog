import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          clerk: ['@clerk/clerk-react'],
          markdown: ['marked', 'dompurify', 'html-react-parser'],
          router: ['react-router-dom', '@reduxjs/toolkit', 'react-redux'],
        },
      },
    },
  },
});
