// GitHub Pages has no SPA routing: serve the app for unknown paths and skip Jekyll processing.
import { copyFileSync, writeFileSync } from 'node:fs'
copyFileSync('dist/index.html', 'dist/404.html')
writeFileSync('dist/.nojekyll', '')
console.log('pages fallback ready: 404.html and .nojekyll')
