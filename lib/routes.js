// Toutes les adresses servies par la fonction : contenu public, fichiers et administration.
import { ErreurHttp, ouvrir } from './base.js';
import { lireContenu } from './contenu.js';
import { SECTIONS } from './sections.js';
import { lister, enregistrer, supprimer, ordonner, basculer } from './administration.js';
import { commencer, ajouterPartie, terminer, telecharger, nettoyer, EXTENSIONS, TAILLE_MAX } from './fichiers.js';
import { connecter, deconnecter, exigerSession, sessionValide, exigerMemeOrigine, changerMotDePasse } from './securite.js';

const json = (corps, statut = 200, entetes = {}) =>
  Response.json(corps, { status: statut, headers: { 'Cache-Control': 'no-store', ...entetes } });

async function lireJson(requete) {
  const corps = await requete.json().catch(() => null);
  if (!corps || typeof corps !== 'object') throw new ErreurHttp(400, 'Requête invalide.');
  return corps;
}

// Les tirets longs déjà enregistrés dans la base s'affichent comme de simples tirets. Les adresses ne sont pas touchées.
const ADRESSES = new Set(['url', 'fichier', 'pdf', 'photo', 'email', 'doi']);
const tiretSimple = (cle, valeur) =>
  (typeof valeur === 'string' && !ADRESSES.has(cle) ? valeur.replace(/[\u2013\u2014]/g, '-') : valeur);

async function contenuPublic() {
  const contenu = await lireContenu(await ouvrir());
  const script = Object.entries(contenu).map(([nom, valeur]) => `window.${nom} = ${JSON.stringify(valeur, tiretSimple)};`).join('\n');
  return new Response(script, {
    headers: { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

function planDuSite(requete) {
  const hote = requete.headers.get('x-forwarded-host') ?? requete.headers.get('host') ?? new URL(requete.url).host;
  const urls = ['', 'enseignement', 'publications', 'cv', 'contact'].map((p) => `<url><loc>https://${encodeURI(hote)}/${p}</loc></url>`);
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join('')}</urlset>`,
    { headers: { 'Content-Type': 'application/xml' } });
}

async function administration(requete, methode, [action, a, b, c]) {
  if (methode !== 'GET') exigerMemeOrigine(requete);
  const base = await ouvrir();
  const route = `${methode} ${action}`;

  if (route === 'POST connexion') {
    const cookie = await connecter(base, requete, (await lireJson(requete)).mot_de_passe);
    await nettoyer(base);
    return json({ ok: true }, 200, { 'Set-Cookie': cookie });
  }
  if (route === 'POST deconnexion') return json({ ok: true }, 200, { 'Set-Cookie': await deconnecter(base, requete) });

  await exigerSession(base, requete);

  if (route === 'GET sections') return json({ sections: SECTIONS, extensions: EXTENSIONS, tailleMax: TAILLE_MAX, essai: !(process.env.DATABASE_URL || process.env.POSTGRES_URL) });
  if (route === 'POST mot-de-passe') {
    return json({ ok: true }, 200, { 'Set-Cookie': await changerMotDePasse(base, requete, await lireJson(requete)) });
  }
  if (action === 'fichiers') {
    if (methode === 'POST' && !a) return json(await commencer(base, await lireJson(requete)));
    if (!/^[0-9a-f-]{36}$/.test(a ?? '')) throw new ErreurHttp(404, 'Fichier introuvable.');
    if (methode === 'PUT' && /^\d{1,3}$/.test(b ?? '')) {
      await ajouterPartie(base, a, Number(b), requete);
      return json({ ok: true });
    }
    if (methode === 'POST' && b === 'fin') return json(await terminer(base, a));
  }
  if (action === 'contenu') {
    const id = /^\d{1,9}$/.test(b ?? '') ? Number(b) : 0;
    if (methode === 'GET') return json(await lister(base, a));
    if (methode === 'POST' && !b) return json(await enregistrer(base, a, 0, await lireJson(requete)));
    if (methode === 'PUT' && b === 'ordre') {
      await ordonner(base, a, (await lireJson(requete)).ids);
      return json({ ok: true });
    }
    if (methode === 'PUT' && id && c) {
      await basculer(base, a, id, c, (await lireJson(requete)).valeur);
      return json({ ok: true });
    }
    if (methode === 'PUT' && id) return json(await enregistrer(base, a, id, await lireJson(requete)));
    if (methode === 'DELETE' && id) {
      await supprimer(base, a, id);
      return json({ ok: true });
    }
  }
  throw new ErreurHttp(404, 'Adresse inconnue.');
}

export async function traiter(requete) {
  try {
    const url = new URL(requete.url);
    // Sur Vercel, vercel.json transmet l'adresse d'origine dans « chemin ».
    const chemin = url.searchParams.get('chemin') ?? url.pathname;
    const methode = requete.method === 'HEAD' ? 'GET' : requete.method;
    if (chemin.startsWith('/api/admin/')) return await administration(requete, methode, chemin.split('/').slice(3));
    if (methode !== 'GET') throw new ErreurHttp(405, 'Méthode non autorisée.');
    // Pas d'extension .js dans cette adresse : avec cleanUrls, Vercel la retire par une redirection.
    if (chemin === '/api/contenu') return await contenuPublic();
    if (chemin === '/sitemap.xml') return planDuSite(requete);
    if (chemin.startsWith('/fichiers/')) {
      const base = await ouvrir();
      return await telecharger(base, chemin, () => sessionValide(base, requete));
    }
    throw new ErreurHttp(404, 'Adresse inconnue.');
  } catch (e) {
    if (e instanceof ErreurHttp) return json({ erreur: e.message, champ: e.champ }, e.statut);
    console.error(e);
    return json({ erreur: 'Une erreur est survenue sur le serveur. Réessayez dans un instant.' }, 500);
  }
}
