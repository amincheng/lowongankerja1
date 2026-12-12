import { defineConfig } from 'vite';
import { loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const api = { target: 'http://localhost:' + (process.env.PORT || env.PORT || 3001) };
  return {
    server: {
      proxy: { '/api': api, '/media': api }
    }
  };
});
