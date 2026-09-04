import { mount } from 'svelte';
import App from './App.svelte';
import './lib/markdown.css';

const root = document.getElementById('app');
if (!root) throw new Error('#app missing — check index.html:16');
const app = mount(App, {
  target: root,
});

export default app;
