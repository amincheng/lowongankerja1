import { defineConfig } from 'vite';
import { loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    server: {
      proxy: { '/api': { target: 'http://localhost:' + (process.env.PORT || env.PORT || 3001) } }
    }
  };
});
