import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import planHandler from './api/plan.js';

function eventrioLocalApiPlugin(mode) {
  return {
    name: 'eventrio-local-api',
    configureServer(server) {
      server.middlewares.use('/api/plan', async (req, res, next) => {
        if (req.url && req.url !== '/' && req.url !== '') {
          return next();
        }
        try {
          // Reload .env on demand so editing .env works without restarting dev server
          const env = loadEnv(mode, process.cwd(), '');
          if (env.GEMINI_API_KEY && !process.env.GEMINI_API_KEY) {
            process.env.GEMINI_API_KEY = env.GEMINI_API_KEY;
          } else if (env.GEMINI_API_KEY) {
            process.env.GEMINI_API_KEY = env.GEMINI_API_KEY;
          }
          await planHandler(req, res);
        } catch (err) {
          if (!res.headersSent) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify({ error: err?.message || 'Internal server error' }));
          } else {
            res.end();
          }
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), eventrioLocalApiPlugin(mode)],
}));
