// Serveur de test sur votre ordinateur : npm run dev
// Sans DATABASE_URL, une base PostgreSQL embarquée (PGlite) est créée dans .donnees/.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { utiliserBase } from './lib/base.js';
import { traiter } from './lib/routes.js';

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC = fileURLToPath(new URL('./public/', import.meta.url));
const MIME = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.txt': 'text/plain' };

if (!process.env.ADMIN_PASSWORD) {
  process.env.ADMIN_PASSWORD = 'motdepasse-local';
  console.log('Mot de passe d’administration (test local) : motdepasse-local');
}
if (!process.env.DATABASE_URL && !process.env.POSTGRES_URL) {
  const { baseLocale } = await import('./lib/base-locale.js');
  utiliserBase(await baseLocale('.donnees'));
}

createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  if (/^\/(api|fichiers)\/|^\/sitemap\.xml$/.test(url.pathname)) {
    const corps = ['GET', 'HEAD'].includes(req.method) ? undefined : Readable.toWeb(req);
    const reponse = await traiter(new Request(url, { method: req.method, headers: req.headers, body: corps, duplex: 'half' }));
    res.writeHead(reponse.status, Object.fromEntries(reponse.headers));
    if (reponse.body) Readable.fromWeb(reponse.body).pipe(res);
    else res.end();
    return;
  }
  let fichier = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, '');
  if (fichier.endsWith('/')) fichier += 'index';
  if (!extname(fichier)) fichier += '.html';
  try {
    const contenu = await readFile(join(PUBLIC, fichier));
    res.writeHead(200, { 'Content-Type': `${MIME[extname(fichier)] ?? 'application/octet-stream'}; charset=utf-8` });
    res.end(contenu);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Page introuvable.');
  }
}).listen(PORT, () => console.log(`Site : http://localhost:${PORT}\nAdministration : http://localhost:${PORT}/admin`));
