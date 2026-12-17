import { defineConfig, loadEnv } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { createAceStepMiddleware } from './server/aceStepProxy.js';

function acordaAiProxyPlugin(envToken) {
  return {
    name: 'acorda-ai-proxy',
    configureServer(server) {
      server.middlewares.use(createAceStepMiddleware(envToken));
    }
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [svelte(), acordaAiProxyPlugin(env.HF_TOKEN || '')]
  };
});
