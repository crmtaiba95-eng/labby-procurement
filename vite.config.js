import { defineConfig } from 'vite';
import { visualizer } from 'rollup-plugin-visualizer';

const isGitHubPages = process.env.GITHUB_ACTIONS === 'true';

export default defineConfig(({ mode }) => ({
  /*
   * GitHub Pages ينشر المشروع داخل:
   * /labby-procurement/
   *
   * أما التشغيل المحلي وCloudflare وVercel فتستخدم:
   * /
   */
  base: isGitHubPages ? '/labby-procurement/' : '/',

  server: {
    host: '0.0.0.0',
    port: 4173,
    strictPort: false,
    allowedHosts: true
  },

  preview: {
    host: '0.0.0.0',
    port: 4173,
    strictPort: false
  },

  plugins:
    mode === 'analyze'
      ? [
          visualizer({
            filename: 'dist/stats.html',
            gzipSize: true,
            brotliSize: true,
            open: false
          })
        ]
      : [],

  build: {
    target: 'es2020',
    sourcemap: false,
    cssCodeSplit: true,
    assetsInlineLimit: 4096,
    chunkSizeWarningLimit: 250,

    rollupOptions: {
      output: {
        entryFileNames: 'assets/[name]-[hash].js',
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]'
      }
    }
  }
}));
