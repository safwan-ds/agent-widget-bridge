import {defineConfig} from 'vite';
import {svelte} from '@sveltejs/vite-plugin-svelte';

// base is the single source of truth for GitHub Pages deploy path.
// Update here if the repo name changes; no CLI --base flag needed.
export default defineConfig({
    plugins: [svelte()],
    base: '/agent-widget-bridge/',
    server: {
        port: 5180,
        strictPort: true,
    },
    preview: {
        port: 5180,
    },
    build: {
        target: 'es2022',
        chunkSizeWarningLimit: 1000,
    },
});