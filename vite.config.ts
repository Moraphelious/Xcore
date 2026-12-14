import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, type Plugin } from 'vite';

function xcorePostgisApiPlugin(): Plugin {
  return {
    name: 'xcore-postgis-api-middleware',
    async configureServer(server) {
      // Dynamic import ensures backend pool is loaded only during local `vite` dev, not during `vite build` on Vercel
      const { apiApp } = await import('./server/app.js');
      server.middlewares.use((req, res, next) => {
        if (req.url?.startsWith('/api')) {
          (
            apiApp as unknown as (
              req: unknown,
              res: unknown,
              next: () => void
            ) => void
          )(req, res, next);
          return;
        }
        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), xcorePostgisApiPlugin()],
  server: {
    port: 5173,
    host: '0.0.0.0',
    allowedHosts: true,
    cors: true,
    fs: {
      strict: false,
    },
  },
});
