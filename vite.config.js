import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import fs from 'fs';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),
    {
      name: 'handle-html-fallback',
      apply: 'build',
      enforce: 'post',
      closeBundle() {
        // Create a _redirects file in the output directory for Replit/Netlify
        const redirectsContent = '/*    /index.html   200';

        // Write the _redirects file directly to the dist directory
        fs.writeFileSync('dist/_redirects', redirectsContent);
      }
    }
  ],
  server: {
    host: '0.0.0.0',
    port: 5000,
    hmr: {
      overlay: true
    },
    // Proxy API requests to backend server
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true
      }
    },
    // Add middleware for handling client-side routing
    middleware: [
      {
        name: 'spa-fallback',
        enforce: 'pre',
        handle: (req, res, next) => {
          const url = req.url;
          if (!url.includes('.') && !url.startsWith('/api')) {
            req.url = '/';
          }
          next();
        },
      },
    ],
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src')
    }
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    // Enable this to ensure router works properly in production build
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-router-dom']
        }
      }
    }
  },
  // This ensures all routes redirect to index.html for SPA routing
  base: '/'
})
