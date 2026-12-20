import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

const caseStudies = Object.fromEntries(
  readdirSync(resolve(__dirname, 'case-studies'))
    .filter(file => file.endsWith('.html'))
    .map(file => [`case-${file.replace(/\.html$/, '')}`, resolve(__dirname, 'case-studies', file)])
);

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        home: resolve(__dirname, 'index.html'),
        projects: resolve(__dirname, 'projects.html'),
        ...caseStudies
      }
    }
  }
});
