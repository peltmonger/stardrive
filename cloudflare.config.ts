import { defineConfig } from 'cf/config';

export default defineConfig(({ mode }) => {
  // Keep the old opt-in dev command from silently building a production Worker.
  const isDev = mode === 'dev' || process.env.CLOUDFLARE_ENV === 'dev';
  return {
    worker: {
      name: isDev ? 'stardrive-dev' : 'stardrive',
      entrypoint: '@astrojs/cloudflare/entrypoints/server',
      compatibilityDate: '2026-05-27',
      compatibilityFlags: ['global_fetch_strictly_public', 'nodejs_compat', 'assets_navigation_has_no_effect'],
      assets: { notFoundHandling: '404-page' },
      workersDev: false,
      previewUrls: false,
      // Keep observability off in production unless its cost has been evaluated.
      observability: { enabled: isDev },
    },
  };
});
