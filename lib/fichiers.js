// Fichiers (PDF, diaporamas, images) enregistrés dans la base, par morceaux de 3 Mo
// car Vercel limite chaque requête à 4,5 Mo.
import { randomUUID } from 'node:crypto';
import { ErreurHttp } from './base.js';

export const TAILLE_MAX = 25 * 1024 * 1024;
export const TAILLE_PARTIE = 3 * 1024 * 1024;
const TYPES = {
  pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp',
  ppt: 'application/vnd.ms-powerpoint', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  odt: 'application/vnd.oasis.opendocument.text', odp: 'application/vnd.oasis.opendocument.presentation',
  zip: 'application/zip', txt: 'text/plain; charset=utf-8', sql: 'text/plain; charset=utf-8',
};
export const EXTENSIONS = Object.keys(TYPES);
const UUID = '[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}';
export const CHEMIN = new RegExp(`^/fichiers/(${UUID})/[^/]+$`);
const COLONNES = [['supports', 'fichier'], ['publications', 'pdf'], ['parametres', 'photo']];

export async function commencer(base, { nom, taille }) {
  const propre = String(nom ?? '').normalize('NFC').replace(/[\\/\u0000-\u001f\u007f"<>]/g, '_').slice(-150);
  const mime = TYPES[propre.split('.').pop().toLowerCase()];
  if (!mime || !propre.includes('.')) throw new ErreurHttp(400, `Type de fichier non accepté. Formats possibles : ${EXTENSIONS.join(', ')}.`);
  if (!Number.isInteger(taille) || taille < 1) throw new ErreurHttp(400, 'Le fichier est vide.');
  if (taille > TAILLE_MAX) throw new ErreurHttp(400, `Le fichier dépasse ${TAILLE_MAX / 1048576} Mo. Mettez-le en ligne ailleurs (Google Drive…) et collez son lien.`);
  const id = randomUUID();
  await base.requete('INSERT INTO fichiers (id, nom, type_mime, taille) VALUES ($1, $2, $3, $4)', [id, propre, mime, taille]);
  return { id, partie: TAILLE_PARTIE };
}

export async function ajouterPartie(base, id, numero, requete) {
  const donnees = Buffer.from(await requete.arrayBuffer());
  if (!donnees.length || donnees.length > TAILLE_PARTIE || numero * TAILLE_PARTIE >= TAILLE_MAX) throw new ErreurHttp(400, 'Morceau de fichier invalide.');
  const ajoute = await base.requete(`INSERT INTO fichier_parties (fichier_id, numero, donnees)
    SELECT id, $2, $3 FROM fichiers WHERE id = $1 AND NOT complet
    ON CONFLICT (fichier_id, numero) DO UPDATE SET donnees = excluded.donnees RETURNING numero`, [id, numero, donnees]);
  if (!ajoute.length) throw new ErreurHttp(404, 'Fichier introuvable.');
}

export async function terminer(base, id) {
  const [f] = await base.requete(`UPDATE fichiers SET complet = true WHERE id = $1
    AND taille = (SELECT coalesce(sum(length(donnees)), 0) FROM fichier_parties WHERE fichier_id = $1) RETURNING nom`, [id]);
  if (!f) throw new ErreurHttp(400, "L'envoi du fichier est incomplet. Réessayez.");
  return { url: `/fichiers/${id}/${encodeURIComponent(f.nom)}` };
}

/** Rôle du fichier : support de cours ? et, si oui, tous ses liens sont-ils désactivés ? */
async function etatSupport(base, id) {
  const utilise = (table, colonne, condition = '') => `EXISTS (SELECT 1 FROM ${table} WHERE ${colonne} LIKE '/fichiers/' || $1::text || '/%'${condition})`;
  const ailleurs = COLONNES.filter(([t]) => t !== 'supports').map(([t, c]) => utilise(t, c));
  const [etat] = await base.requete(`SELECT ${utilise('supports', 'fichier')} AS support,
    ${[utilise('supports', 'fichier', ' AND telechargeable'), ...ailleurs].join(' OR ')} AS permis`, [id]);
  return { support: etat.support, bloque: etat.support && !etat.permis };
}

/** `estAdmin` : fonction appelée seulement si le lien est désactivé, pour laisser l'administrateur ouvrir le fichier. */
export async function telecharger(base, chemin, estAdmin) {
  const id = CHEMIN.exec(chemin)?.[1];
  const [f] = id ? await base.requete('SELECT nom, type_mime, taille FROM fichiers WHERE id = $1 AND complet', [id]) : [];
  if (!f) return new Response('Fichier introuvable.', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  const { support, bloque } = await etatSupport(base, id);
  if (bloque && !(await estAdmin())) {
    return new Response('Le téléchargement de ce document est désactivé.', { status: 403, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
  }
  let numero = 0;
  const flux = new ReadableStream({
    async pull(sortie) {
      const [p] = await base.requete('SELECT donnees FROM fichier_parties WHERE fichier_id = $1 AND numero = $2', [id, numero]);
      numero += 1;
      if (p) sortie.enqueue(new Uint8Array(p.donnees));
      else sortie.close();
    },
  });
  const affichable = /^(application\/pdf|image\/|text\/plain)/.test(f.type_mime);
  return new Response(flux, {
    headers: {
      'Content-Type': f.type_mime,
      'Content-Disposition': `${affichable ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(f.nom)}`,
      // Un support n'est pas gardé en cache : sa désactivation doit agir tout de suite.
      'Cache-Control': support ? 'private, no-store' : 'public, max-age=300, s-maxage=3600',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

/** Supprime les fichiers qui ne sont plus utilisés. Les envois récents en cours sont épargnés, sauf ceux de `anciens`. */
export async function nettoyer(base, anciens = []) {
  const ids = anciens.map((c) => CHEMIN.exec(c ?? '')?.[1]).filter(Boolean);
  const inutilise = COLONNES.map(([t, c]) => `NOT EXISTS (SELECT 1 FROM ${t} WHERE ${c} LIKE '/fichiers/' || f.id || '/%')`).join(' AND ');
  await base.requete(`DELETE FROM fichiers f WHERE (f.cree_le < now() - interval '1 day' OR f.id::text = ANY($1)) AND ${inutilise}`, [ids]);
}
