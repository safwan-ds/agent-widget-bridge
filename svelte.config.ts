import type { SvelteConfig } from '@sveltejs/vite-plugin-svelte';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

// Plain Svelte + Vite (no Kit): vitePreprocess is enough for TS in <script lang="ts">
export default {
  preprocess: vitePreprocess(),
} satisfies SvelteConfig;
