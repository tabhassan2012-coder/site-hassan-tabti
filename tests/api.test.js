// npm test - avec TEST_DATABASE_URL, les tests s'exécutent sur un vrai PostgreSQL (base vide dédiée !).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

process.env.ADMIN_PASSWORD = 'mot-de-passe-initial';
const { utiliserBase, ouvrir } = await import('../lib/base.js');
if (process.env.TEST_DATABASE_URL) process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
else utiliserBase(await (await import('../lib/base-locale.js')).baseLocale());
const { traiter } = await import('../lib/routes.js');
const { SECTIONS } = await import('../lib/sections.js');

let cookie = '';
async function appel(methode, chemin, corps, entetes = {}) {
  const brut = corps instanceof Uint8Array;
  const r = await traiter(new Request(`https://exemple.ma/api/index?chemin=${encodeURIComponent(chemin)}`, {
    method: methode, body: corps && (brut ? corps : JSON.stringify(corps)), headers: { host: 'exemple.ma', cookie, ...entetes },
  }));
  const c = r.headers.get('set-cookie');
  if (c) cookie = c.split(';')[0];
  return r;
}
const admin = async (m, c, corps) => {
  const r = await appel(m, `/api/admin/${c}`, corps);
  return { statut: r.status, ...(await r.json().then((x) => (Array.isArray(x) ? { lignes: x } : x))) };
};
async function site() {
  const fenetre = {};
  vm.runInNewContext(await (await appel('GET', '/api/contenu')).text(), { window: fenetre });
  return JSON.parse(JSON.stringify(fenetre));
}

test('le contenu de départ est celui du site statique', async () => {
  const { SITE, COURS, CV, PUBLICATIONS } = await site();
  const initial = await import('../lib/contenu-initial.js');
  const { description_seo, ...attendu } = initial.SITE;
  assert.deepEqual(SITE, attendu);
  assert.deepEqual(COURS, initial.COURS);
  assert.deepEqual(CV, { ...initial.CV, telechargeable: true, vacations: [], examens: [], competences: Object.entries(initial.CV.competences) });
  assert.deepEqual(PUBLICATIONS.map((p) => [p.id, p.auteurs]), initial.PUBLICATIONS.map((p) => [p.id, p.auteurs]));
});

test('les adresses /api utilisées par les pages existent et ne sont pas redirigées par Vercel', async () => {
  for (const page of ['index', 'enseignement', 'publications', 'cv', 'contact']) {
    const html = readFileSync(new URL(`../public/${page}.html`, import.meta.url), 'utf8');
    const adresses = [...html.matchAll(/src="(\/api\/[^"]+)"/g)].map((m) => m[1]);
    assert.equal(adresses.length, 1, page);
    assert.doesNotMatch(adresses[0], /\.js$|\.html$/);
    assert.equal((await appel('GET', adresses[0])).status, 200);
  }
});

test("sans session, l'administration est fermée", async () => {
  const essais = [['GET', 'sections'], ['GET', 'contenu/profil'], ['POST', 'contenu/niveaux', { nom: 'x' }], ['PUT', 'contenu/niveaux/1', { nom: 'x' }],
    ['DELETE', 'contenu/niveaux/1'], ['POST', 'fichiers', { nom: 'a.pdf', taille: 3 }], ['POST', 'mot-de-passe', {}]];
  for (const [m, c, corps] of essais) assert.equal((await admin(m, c, corps)).statut, 401, `${m} ${c}`);
  cookie = `session=${'a'.repeat(64)}`;
  assert.equal((await admin('GET', 'sections')).statut, 401);
});

test('connexion : refus, autre origine, puis succès', async () => {
  assert.equal((await admin('POST', 'connexion', { mot_de_passe: 'faux' })).statut, 401);
  const r = await appel('POST', '/api/admin/connexion', { mot_de_passe: 'mot-de-passe-initial' }, { origin: 'https://pirate.example' });
  assert.equal(r.status, 403);
  const ok = await appel('POST', '/api/admin/connexion', { mot_de_passe: 'mot-de-passe-initial' }, { origin: 'https://exemple.ma' });
  assert.equal(ok.status, 200);
  assert.match(ok.headers.get('set-cookie'), /HttpOnly; SameSite=Strict; .*Secure/);
});

test('chaque rubrique : ajout, modification, lecture, suppression', async () => {
  const exemples = { nombre: 2025, url: 'https://exemple.ma/x', fichier: 'https://exemple.ma/x.pdf', image: 'https://exemple.ma/x.png', email: 'a@b.ma', doi: 'https://doi.org/10.1000/xyz', cle: 'cle_test', booleen: false };
  for (const [cle, s] of Object.entries(SECTIONS)) {
    const valeurs = Object.fromEntries(s.champs.map((c) => [c.nom, exemples[c.type] ?? (c.options ? Object.keys(c.options)[0] : `Texte « é » <b>${c.nom}</b>`)]));
    if (s.parent) valeurs[s.parent.colonne] = (await admin('GET', `contenu/${s.parent.section}`)).lignes[0].id;
    if (s.unique) {
      const avant = (await admin('GET', `contenu/${cle}`)).lignes[0];
      assert.equal((await admin('POST', `contenu/${cle}`, valeurs)).statut, 200, cle);
      assert.equal((await admin('GET', `contenu/${cle}`)).lignes[0][s.champs[0].nom], valeurs[s.champs[0].nom]);
      assert.equal((await admin('POST', `contenu/${cle}`, avant)).statut, 200);
      assert.equal((await admin('DELETE', `contenu/${cle}/1`)).statut, 405);
      continue;
    }
    const { id, statut, erreur } = await admin('POST', `contenu/${cle}`, valeurs);
    assert.equal(statut, 200, `${cle} ${erreur}`);
    valeurs[s.etiquette] = Object.keys(s.champs.find((c) => c.nom === s.etiquette).options ?? { Modifié: 1 })[0];
    assert.equal((await admin('PUT', `contenu/${cle}/${id}`, valeurs)).statut, 200, cle);
    const lu = (await admin('GET', `contenu/${cle}`)).lignes.find((l) => l.id === id);
    assert.equal(lu[s.etiquette], valeurs[s.etiquette]);
    assert.equal((await admin('DELETE', `contenu/${cle}/${id}`)).statut, 200);
    assert.ok(!(await admin('GET', `contenu/${cle}`)).lignes.some((l) => l.id === id));
    for (const c of s.champs.filter((x) => x.requis)) {
      const r = await admin('POST', `contenu/${cle}`, { ...valeurs, [c.nom]: ' ' });
      assert.deepEqual([r.statut, r.champ], [400, c.nom], `${cle}.${c.nom}`);
    }
  }
  assert.equal((await admin('GET', 'contenu/sessions')).statut, 404);
  assert.equal((await admin('GET', 'contenu/constructor')).statut, 404);
  assert.equal((await admin('POST', 'contenu/liens', { nom: 'x', icone: 'orcid', url: 'javascript:alert(1)' })).statut, 400);
});

test('ordre des éléments', async () => {
  const ids = (await admin('GET', 'contenu/langues')).lignes.map((l) => l.id);
  await admin('PUT', 'contenu/langues/ordre', { ids: [...ids].reverse() });
  assert.deepEqual((await admin('GET', 'contenu/langues')).lignes.map((l) => l.id), [...ids].reverse());
});

test('fichier : envoi par morceaux, téléchargement, suppression en cascade', async () => {
  const contenu = new Uint8Array(7 * 1024 * 1024).map((_, i) => (i * 31) % 251);
  const { id, partie } = await admin('POST', 'fichiers', { nom: 'TD n°1 é.pdf', taille: contenu.length });
  await admin('PUT', `fichiers/${id}/0`, contenu.slice(0, partie));
  assert.equal((await admin('POST', `fichiers/${id}/fin`)).statut, 400, 'incomplet');
  await admin('PUT', `fichiers/${id}/1`, contenu.slice(partie, 2 * partie));
  await admin('PUT', `fichiers/${id}/2`, contenu.slice(2 * partie));
  const { url } = await admin('POST', `fichiers/${id}/fin`);
  assert.equal((await admin('PUT', `fichiers/${id}/0`, contenu.slice(0, 5))).statut, 404, 'verrouillé');

  const niveau = await admin('POST', 'contenu/niveaux', { nom: 'N' });
  const matiere = await admin('POST', 'contenu/matieres', { niveau_id: niveau.id, titre: 'M' });
  await admin('POST', 'contenu/supports', { matiere_id: matiere.id, type: 'td', titre: 'TD', fichier: url });
  assert.equal((await site()).COURS.at(-1).matieres[0].supports[0].fichier, url);

  const r = await appel('GET', url);
  assert.equal(r.headers.get('content-type'), 'application/pdf');
  assert.ok(Buffer.from(await r.arrayBuffer()).equals(Buffer.from(contenu)));

  await admin('DELETE', `contenu/niveaux/${niveau.id}`);
  assert.equal((await appel('GET', url)).status, 404);
  assert.equal((await admin('POST', 'fichiers', { nom: 'page.html', taille: 3 })).statut, 400);
  assert.equal((await admin('POST', 'fichiers', { nom: 'a.pdf', taille: 9e8 })).statut, 400);
});

test('lien de téléchargement : désactivation et réactivation', async () => {
  const envoyer = async () => {
    const { id } = await admin('POST', 'fichiers', { nom: 'cours.pdf', taille: 3 });
    await admin('PUT', `fichiers/${id}/0`, new Uint8Array([1, 2, 3]));
    return (await admin('POST', `fichiers/${id}/fin`)).url;
  };
  const url = await envoyer();
  const matiere_id = (await admin('GET', 'contenu/matieres')).lignes[0].id;
  const valeurs = { matiere_id, type: 'cours', titre: 'Bloqué ?', fichier: url };
  const { id } = await admin('POST', 'contenu/supports', valeurs);
  const surLeSite = async () => (await site()).COURS.flatMap((n) => n.matieres).flatMap((m) => m.supports).find((s) => s.titre === 'Bloqué ?');
  const visiteur = async () => {
    const garde = cookie;
    cookie = '';
    const r = await appel('GET', url);
    cookie = garde;
    return r;
  };
  const chemin = `contenu/supports/${id}/telechargeable`;
  assert.equal((await visiteur()).status, 200, 'actif par défaut');
  assert.match((await visiteur()).headers.get('cache-control'), /no-store/);

  assert.equal((await admin('PUT', chemin, { valeur: false })).statut, 200);
  assert.deepEqual(await surLeSite(), { type: 'cours', titre: 'Bloqué ?', fichier: null, desactive: true });
  assert.ok(!(await (await appel('GET', '/api/contenu')).text()).includes(url));
  assert.equal((await visiteur()).status, 403);
  assert.equal((await appel('GET', url)).status, 200, "l'administrateur peut encore l'ouvrir");
  // Un enregistrement sans ce champ ne réactive pas le lien.
  await admin('PUT', `contenu/supports/${id}`, valeurs);
  assert.equal((await visiteur()).status, 403);

  assert.equal((await admin('PUT', chemin, { valeur: true })).statut, 200);
  assert.equal((await surLeSite()).fichier, url);
  assert.equal((await visiteur()).status, 200);

  assert.equal((await admin('PUT', chemin, { valeur: 'non' })).statut, 400);
  assert.equal((await admin('PUT', `contenu/supports/${id}/titre`, { valeur: true })).statut, 404);
  assert.equal((await admin('PUT', 'contenu/supports/999999/telechargeable', { valeur: true })).statut, 404);
  const garde = cookie;
  cookie = '';
  assert.equal((await admin('PUT', chemin, { valeur: false })).statut, 401);
  cookie = garde;
  await admin('DELETE', `contenu/supports/${id}`);
});

test('bouton « Télécharger le CV » : affichage administrable', async () => {
  const [cv] = (await admin('GET', 'contenu/cv')).lignes;
  assert.equal((await admin('POST', 'contenu/cv', { ...cv, cv_telechargeable: false })).statut, 200);
  assert.equal((await site()).CV.telechargeable, false);
  assert.equal((await admin('POST', 'contenu/cv', { ...cv, cv_telechargeable: true })).statut, 200);
  assert.equal((await site()).CV.telechargeable, true);
});

test('CV : vacations et examens nationaux', async () => {
  for (const cle of ['vacations', 'examens']) {
    const { id } = await admin('POST', `contenu/${cle}`, { periode: '2025', intitule: 'Essai', lieu: 'Taza', details: 'un\ndeux' });
    assert.deepEqual((await site()).CV[cle], [{ periode: '2025', intitule: 'Essai', lieu: 'Taza', details: ['un', 'deux'] }]);
    await admin('DELETE', `contenu/${cle}/${id}`);
    assert.deepEqual((await site()).CV[cle], []);
  }
});

test('les tirets longs de la base sont affichés comme de simples tirets', async () => {
  const url = 'https://exemple.ma/a\u2014b';
  const { id } = await admin('POST', 'contenu/liens', { nom: 'A \u2014 B \u2013 C', icone: 'orcid', url });
  assert.deepEqual((await site()).SITE.liens.at(-1), { nom: 'A - B - C', url, icone: 'orcid' });
  await admin('DELETE', `contenu/liens/${id}`);
});

test('base déjà en ligne : les nouvelles colonnes sont ajoutées sans perte', { skip: Boolean(process.env.TEST_DATABASE_URL) }, async () => {
  const { baseLocale } = await import('../lib/base-locale.js');
  const actuelle = await ouvrir();
  const ancienne = await baseLocale();
  utiliserBase(ancienne);
  await ouvrir();
  await ancienne.script("ALTER TABLE supports DROP COLUMN telechargeable; ALTER TABLE parametres DROP COLUMN cv_telechargeable; DROP TABLE vacations, examens; UPDATE parametres SET nom = 'Nom modifié'");
  const avant = (await ancienne.requete('SELECT count(*)::int AS n FROM supports'))[0].n;
  utiliserBase(ancienne);
  const { SITE, CV, COURS } = await site();
  assert.deepEqual([CV.vacations, CV.examens], [[], []]);
  assert.deepEqual([SITE.nom, CV.telechargeable], ['Nom modifié', true]);
  assert.equal(COURS.flatMap((n) => n.matieres).flatMap((m) => m.supports).length, avant);
  utiliserBase(actuelle);
});

test('mot de passe : changement, puis réinitialisation par ADMIN_PASSWORD', async () => {
  const ancien = cookie;
  assert.equal((await admin('POST', 'mot-de-passe', { actuel: 'faux', nouveau: 'nouveau-mot-de-passe' })).statut, 400);
  assert.equal((await admin('POST', 'mot-de-passe', { actuel: 'mot-de-passe-initial', nouveau: 'court' })).statut, 400);
  assert.equal((await admin('POST', 'mot-de-passe', { actuel: 'mot-de-passe-initial', nouveau: 'nouveau-mot-de-passe' })).statut, 200);
  assert.equal((await admin('GET', 'sections')).statut, 200);
  cookie = ancien;
  assert.equal((await admin('GET', 'sections')).statut, 401);
  assert.equal((await admin('POST', 'connexion', { mot_de_passe: 'mot-de-passe-initial' })).statut, 401);
  assert.equal((await admin('POST', 'connexion', { mot_de_passe: 'nouveau-mot-de-passe' })).statut, 200);
  process.env.ADMIN_PASSWORD = 'secours-secours';
  assert.equal((await admin('POST', 'connexion', { mot_de_passe: 'secours-secours' })).statut, 200);
  assert.equal((await admin('POST', 'deconnexion')).statut, 200);
  assert.equal((await admin('GET', 'sections')).statut, 401);
});

test('trop de tentatives : blocage', async () => {
  const r = await Promise.all(Array.from({ length: 12 }, () => admin('POST', 'connexion', { mot_de_passe: 'x' })));
  assert.equal(r.filter((x) => x.statut === 401).length <= 8, true);
  assert.equal((await admin('POST', 'connexion', { mot_de_passe: 'secours-secours' })).statut, 429);
  await (await ouvrir()).requete('DELETE FROM tentatives');
});

test('configuration absente : message clair', async () => {
  delete process.env.ADMIN_PASSWORD;
  assert.match((await admin('POST', 'connexion', { mot_de_passe: 'x' })).erreur, /ADMIN_PASSWORD/);
});
