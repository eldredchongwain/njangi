// Copies the web app into www/ for the iOS and Android apps.
import { cpSync, mkdirSync, rmSync } from 'node:fs';
rmSync('www', { recursive: true, force: true });
mkdirSync('www', { recursive: true });
for (const f of ['index.html', 'app.js', 'i18n.js', 'config.js', 'icon.svg', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png', 'manifest.webmanifest', 'sw.js']) cpSync(f, `www/${f}`);
cpSync('vendor', 'www/vendor', { recursive: true });
console.log('www/ ready');
