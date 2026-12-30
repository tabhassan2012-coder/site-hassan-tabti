// Connexion à PostgreSQL, création des tables et contenu de départ.
import pg from 'pg';
import { SITE, COURS, PUBLICATIONS, CV } from './contenu-initial.js';

export class ErreurHttp extends Error {
  constructor(statut, message, champ) {
    super(message);
    this.statut = statut;
    this.champ = champ;
  }
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS parametres (
  id integer PRIMARY KEY CHECK (id = 1),
  nom text NOT NULL, titre text NOT NULL, sous_titre text, photo text, biographie text,
  cv_resume text, email text, institution text, departement text, bureau text, adresse text, horaires text
);
CREATE TABLE IF NOT EXISTS statuts (
  id serial PRIMARY KEY, intitule text NOT NULL, detail text, position integer NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS domaines (
  id serial PRIMARY KEY, categorie text NOT NULL, libelle text NOT NULL, position integer NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS liens (
  id serial PRIMARY KEY, nom text NOT NULL, url text, icone text NOT NULL, position integer NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS niveaux (
  id serial PRIMARY KEY, nom text NOT NULL, description text, position integer NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS matieres (
  id serial PRIMARY KEY, niveau_id integer NOT NULL REFERENCES niveaux(id) ON DELETE CASCADE,
  titre text NOT NULL, description text, position integer NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS supports (
  id serial PRIMARY KEY, matiere_id integer NOT NULL REFERENCES matieres(id) ON DELETE CASCADE,
  type text NOT NULL, titre text NOT NULL, fichier text, position integer NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS publications (
  id serial PRIMARY KEY, type text NOT NULL, annee integer NOT NULL, titre text NOT NULL, auteurs text NOT NULL,
  lieu text, volume text, numero text, pages text, ville text, doi text, url text, pdf text, resume text,
  cle text UNIQUE, position integer NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS experiences (
  id serial PRIMARY KEY, periode text NOT NULL, poste text NOT NULL, lieu text, details text, position integer NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS vacations (
  id serial PRIMARY KEY, periode text NOT NULL, intitule text NOT NULL, lieu text, details text, position integer NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS examens (
  id serial PRIMARY KEY, periode text NOT NULL, intitule text NOT NULL, lieu text, details text, position integer NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS formations (
  id serial PRIMARY KEY, periode text NOT NULL, diplome text NOT NULL, lieu text, details text, position integer NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS competences (
  id serial PRIMARY KEY, groupe text NOT NULL, elements text NOT NULL, position integer NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS langues (
  id serial PRIMARY KEY, langue text NOT NULL, niveau text, position integer NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS fichiers (
  id uuid PRIMARY KEY, nom text NOT NULL, type_mime text NOT NULL, taille integer NOT NULL,
  complet boolean NOT NULL DEFAULT false, cree_le timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS fichier_parties (
  fichier_id uuid NOT NULL REFERENCES fichiers(id) ON DELETE CASCADE,
  numero integer NOT NULL, donnees bytea NOT NULL, PRIMARY KEY (fichier_id, numero));
CREATE TABLE IF NOT EXISTS acces (
  id integer PRIMARY KEY CHECK (id = 1), sel text NOT NULL, empreinte text NOT NULL, empreinte_env text NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (
  jeton text PRIMARY KEY, expire_le timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS tentatives (
  ip text NOT NULL, le timestamptz NOT NULL DEFAULT now());
`;

// Colonnes ajoutées après la première mise en ligne : [table, colonne, définition].
// Une base déjà remplie les reçoit au démarrage, sans perdre son contenu.
const AJOUTS = [
  ['supports', 'telechargeable', 'boolean NOT NULL DEFAULT true'],
  ['parametres', 'cv_telechargeable', 'boolean NOT NULL DEFAULT true'],
];
// Tables ajoutées après la première mise en ligne (créées par SCHEMA).
const TABLES_AJOUTEES = ['vacations', 'examens'];

let base = null; // { requete(sql, valeurs), script(sql), transaction(fonction) }
let prete = null;

/** Permet à local.js et aux tests de fournir une autre base (PGlite). */
export function utiliserBase(autre) {
  base = autre;
  prete = null;
}

function connecter() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!url) throw new ErreurHttp(503, "La base de données n'est pas configurée : la variable DATABASE_URL est absente.");
  const pool = new pg.Pool({ connectionString: url, max: 3, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 10_000 });
  pool.on('error', (e) => console.error('Connexion PostgreSQL perdue :', e.message));
  const envelopper = (client) => ({
    requete: async (sql, valeurs = []) => (await client.query(sql, valeurs)).rows,
    script: (sql) => client.query(sql),
  });
  return {
    ...envelopper(pool),
    async transaction(fonction) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const resultat = await fonction(envelopper(client));
        await client.query('COMMIT');
        return resultat;
      } catch (e) {
        await client.query('ROLLBACK').catch(() => {});
        throw e;
      } finally {
        client.release();
      }
    },
  };
}

async function aJour() {
  const attendues = [...AJOUTS, ...TABLES_AJOUTEES.map((t) => [t, 'id'])];
  const lignes = await base.requete(`SELECT 1 FROM unnest($1::text[], $2::text[]) AS a(tab, col)
    JOIN pg_attribute p ON p.attrelid = to_regclass(a.tab) AND p.attname = a.col AND NOT p.attisdropped`,
  [attendues.map(([t]) => t), attendues.map(([, c]) => c)]);
  return lignes.length === attendues.length;
}

async function preparer() {
  const [{ existe }] = await base.requete("SELECT to_regclass('parametres') IS NOT NULL AS existe");
  if (existe && (await base.requete('SELECT 1 FROM parametres')).length && await aJour()) return;
  await base.transaction(async (t) => {
    await t.requete('SELECT pg_advisory_xact_lock(727274)'); // un seul démarrage à la fois
    await t.script(SCHEMA);
    for (const [table, colonne, definition] of AJOUTS) await t.script(`ALTER TABLE ${table} ADD COLUMN IF NOT EXISTS ${colonne} ${definition}`);
    if (!(await t.requete('SELECT 1 FROM parametres')).length) await remplir(t);
  });
}

async function remplir(t) {
  const inserer = async (table, ligne) => {
    const cles = Object.keys(ligne);
    const [{ id }] = await t.requete(
      `INSERT INTO ${table} (${cles.join(', ')}) VALUES (${cles.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING id`,
      Object.values(ligne).map((v) => v ?? null),
    );
    return id;
  };
  const tous = async (table, lignes) => {
    for (const [position, ligne] of lignes.entries()) await inserer(table, { ...ligne, position });
  };
  const { contact } = SITE;
  await inserer('parametres', {
    id: 1, nom: SITE.nom, titre: SITE.titre, sous_titre: SITE.sous_titre, photo: SITE.photo,
    biographie: SITE.biographie.join('\n\n'), cv_resume: CV.resume, ...contact,
  });
  await tous('statuts', SITE.statut);
  await tous('domaines', [
    ...SITE.domaines_recherche.map((libelle) => ({ categorie: 'recherche', libelle })),
    ...SITE.domaines_enseignement.map((libelle) => ({ categorie: 'enseignement', libelle })),
  ]);
  await tous('liens', SITE.liens);
  for (const [i, n] of COURS.entries()) {
    const niveau_id = await inserer('niveaux', { nom: n.niveau, description: n.description, position: i });
    for (const [j, m] of n.matieres.entries()) {
      const matiere_id = await inserer('matieres', { niveau_id, titre: m.titre, description: m.description, position: j });
      await tous('supports', m.supports.map((s) => ({ matiere_id, ...s })));
    }
  }
  await tous('publications', PUBLICATIONS.map(({ id, auteurs, directeur, ...p }) => ({ ...p, cle: id, auteurs: auteurs.join('\n') })));
  await tous('experiences', CV.experience.map((e) => ({ ...e, details: e.details.join('\n') })));
  await tous('formations', CV.formation.map((f) => ({ ...f, details: f.details.join('\n') })));
  await tous('competences', Object.entries(CV.competences).map(([groupe, l]) => ({ groupe, elements: l.join('\n') })));
  await tous('langues', CV.langues);
}

/** Base prête à l'emploi (tables créées au premier appel). */
export async function ouvrir() {
  base ??= connecter();
  prete ??= preparer().catch((e) => { prete = null; throw e; });
  await prete;
  return base;
}
