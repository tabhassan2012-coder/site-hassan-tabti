// Lecture et modification des rubriques décrites dans lib/sections.js.
import { ErreurHttp } from './base.js';
import { SECTIONS } from './sections.js';
import { CHEMIN, nettoyer } from './fichiers.js';

const LONGUEURS = { long: 20_000, lignes: 10_000 };

function valider(champ, brut) {
  const refuser = (message) => { throw new ErreurHttp(400, `${champ.libelle} : ${message}`, champ.nom); };
  if (champ.type === 'booleen') {
    if (brut === undefined) return undefined; // champ absent : la valeur enregistrée ne change pas
    return typeof brut === 'boolean' ? brut : refuser('valeur invalide.');
  }
  let v = String(brut ?? '').replace(/\r\n/g, '\n').replaceAll('\u0000', '').trim();
  if (!v) return champ.requis ? refuser('ce champ est obligatoire.') : null;
  if (v.length > (LONGUEURS[champ.type] ?? 1000)) refuser('le texte est trop long.');
  const adresseWeb = () => /^https?:\/\/\S+$/i.test(v) && URL.canParse(v);
  switch (champ.type) {
    case 'nombre': {
      const n = Number(v);
      if (!Number.isInteger(n) || n < champ.min || n > champ.max) refuser(`indiquez un nombre entre ${champ.min} et ${champ.max}.`);
      return n;
    }
    case 'choix':
      if (!Object.hasOwn(champ.options, v)) refuser('choix inconnu.');
      return v;
    case 'url':
      if (!adresseWeb()) refuser("l'adresse doit commencer par https:// ou http://.");
      return v;
    case 'fichier':
    case 'image':
      if (!CHEMIN.test(v) && !adresseWeb()) refuser('choisissez un fichier ou collez un lien commençant par https://.');
      return v;
    case 'email':
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) refuser("cette adresse e-mail n'est pas valide.");
      return v;
    case 'doi':
      v = v.replace(/^(https?:\/\/(dx\.)?doi\.org\/|doi:\s*)/i, '');
      if (!/^10\.\S+\/\S+$/.test(v)) refuser('un DOI commence par « 10. », par exemple 10.1000/xyz123.');
      return v;
    case 'cle':
      if (!/^[\w:.-]+$/.test(v)) refuser('utilisez seulement des lettres sans accent, des chiffres, _ et -.');
      return v;
    default:
      return v;
  }
}

function section(nom) {
  if (!Object.hasOwn(SECTIONS, nom)) throw new ErreurHttp(404, 'Rubrique inconnue.');
  return SECTIONS[nom];
}
const champsFichier = (s) => s.champs.filter((c) => ['fichier', 'image'].includes(c.type)).map((c) => c.nom);

export async function lister(base, nom) {
  const s = section(nom);
  const colonnes = ['id', ...(s.parent ? [s.parent.colonne] : []), ...s.champs.map((c) => c.nom)].join(', ');
  return base.requete(`SELECT ${colonnes} FROM ${s.table} ORDER BY ${s.tri ?? (s.unique ? 'id' : 'position, id')}`);
}

export async function enregistrer(base, nom, id, saisie) {
  const s = section(nom);
  if (s.unique) id = 1;
  const ligne = Object.fromEntries(s.champs.map((c) => [c.nom, valider(c, saisie[c.nom])]).filter(([, v]) => v !== undefined));
  if (s.parent) {
    ligne[s.parent.colonne] = Number.parseInt(saisie[s.parent.colonne], 10) || 0;
    const parent = await base.requete(`SELECT 1 FROM ${section(s.parent.section).table} WHERE id = $1`, [ligne[s.parent.colonne]]);
    if (!parent.length) throw new ErreurHttp(400, `${s.parent.libelle} : ce champ est obligatoire.`, s.parent.colonne);
  }
  const cles = Object.keys(ligne);
  const valeurs = Object.values(ligne);
  try {
    if (!id) {
      const [cree] = await base.requete(
        `INSERT INTO ${s.table} (${cles.join(', ')}, position)
         VALUES (${cles.map((_, i) => `$${i + 1}`).join(', ')}, (SELECT coalesce(max(position), -1) + 1 FROM ${s.table})) RETURNING id`, valeurs);
      return cree;
    }
    const [avant] = await base.requete(`SELECT * FROM ${s.table} WHERE id = $1`, [id]);
    if (!avant) throw new ErreurHttp(404, "Cet élément n'existe plus.");
    await base.requete(`UPDATE ${s.table} SET ${cles.map((c, i) => `${c} = $${i + 1}`).join(', ')} WHERE id = $${cles.length + 1}`, [...valeurs, id]);
    await nettoyer(base, champsFichier(s).filter((c) => avant[c] !== ligne[c]).map((c) => avant[c]));
    return { id };
  } catch (e) {
    if (e.code === '23505') throw new ErreurHttp(400, 'Clé BibTeX : cette clé est déjà utilisée.', 'cle');
    throw e;
  }
}

/** Active ou désactive un seul champ booléen, sans toucher au reste de l'élément. */
export async function basculer(base, nom, id, champ, valeur) {
  const s = section(nom);
  const c = s.champs.find((x) => x.nom === champ && x.type === 'booleen');
  if (!c) throw new ErreurHttp(404, 'Adresse inconnue.');
  if (typeof valeur !== 'boolean') throw new ErreurHttp(400, `${c.libelle} : valeur invalide.`);
  const modifie = await base.requete(`UPDATE ${s.table} SET ${c.nom} = $1 WHERE id = $2 RETURNING id`, [valeur, id]);
  if (!modifie.length) throw new ErreurHttp(404, "Cet élément n'existe plus.");
}

export async function supprimer(base, nom, id) {
  const s = section(nom);
  if (s.unique) throw new ErreurHttp(405, 'Cette rubrique ne peut pas être supprimée.');
  // Fichiers rattachés, y compris ceux des supports supprimés en cascade.
  const sousRequete = {
    supports: 'SELECT fichier AS f FROM supports WHERE id = $1',
    matieres: 'SELECT fichier AS f FROM supports WHERE matiere_id = $1',
    niveaux: 'SELECT fichier AS f FROM supports s JOIN matieres m ON m.id = s.matiere_id WHERE m.niveau_id = $1',
    publications: 'SELECT pdf AS f FROM publications WHERE id = $1',
  }[nom];
  const fichiers = sousRequete ? await base.requete(sousRequete, [id]) : [];
  await base.requete(`DELETE FROM ${s.table} WHERE id = $1`, [id]);
  await nettoyer(base, fichiers.map((l) => l.f));
}

export async function ordonner(base, nom, ids) {
  const s = section(nom);
  if (s.unique || !Array.isArray(ids) || ids.length > 1000 || !ids.every(Number.isInteger)) throw new ErreurHttp(400, 'Ordre invalide.');
  // Les positions ne servent qu’à trier les éléments d’un même groupe.
  await base.requete(`UPDATE ${s.table} t SET position = o.rang
    FROM unnest($1::int[]) WITH ORDINALITY AS o(id, rang) WHERE t.id = o.id`, [ids]);
}
