import { apiApp } from './app.js';

const PORT = Number(process.env.API_PORT || 4000);

apiApp.listen(PORT, () => {
  console.log(`[Xcore API] Standalone server listening on http://localhost:${PORT}`);
});
