// Contenu public : reconstitue, depuis la base, les objets lus par public/js/rendu.js.
const lignes = (texte) => (texte ?? '').split('\n').map((l) => l.trim()).filter(Boolean);

// Lien désactivé dans l'administration : l'adresse du fichier n'est pas envoyée au navigateur.
const support = ({ type, titre, fichier, telechargeable }) =>
  (fichier && !telechargeable ? { type, titre, fichier: null, desactive: true } : { type, titre, fichier });

export async function lireContenu(base) {
  const lire = (table, tri = 'position, id') => base.requete(`SELECT * FROM ${table} ORDER BY ${tri}`);
  const [[p], statuts, domaines, liens, niveaux, matieres, supports, publications, experiences, formations, competences, langues, vacations, examens] =
    await Promise.all([
      lire('parametres', 'id'), lire('statuts'), lire('domaines'), lire('liens'), lire('niveaux'), lire('matieres'),
      lire('supports'), lire('publications', 'annee DESC, position, id'), lire('experiences'), lire('formations'),
      lire('competences'), lire('langues'), lire('vacations'), lire('examens'),
    ]);
  const domainesDe = (categorie) => domaines.filter((d) => d.categorie === categorie).map((d) => d.libelle);
  const { email, institution, departement, bureau, adresse, horaires } = p;
  const activites = (liste) => liste.map(({ periode, intitule, lieu, details }) => ({ periode, intitule, lieu, details: lignes(details) }));
  return {
    SITE: {
      nom: p.nom, titre: p.titre, sous_titre: p.sous_titre, photo: p.photo,
      statut: statuts.map(({ intitule, detail }) => ({ intitule, detail })),
      biographie: (p.biographie ?? '').split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean),
      domaines_recherche: domainesDe('recherche'),
      domaines_enseignement: domainesDe('enseignement'),
      liens: liens.map(({ nom, url, icone }) => ({ nom, url, icone })),
      contact: { email, institution, departement, bureau, adresse, horaires },
    },
    COURS: niveaux.map((n) => ({
      niveau: n.nom,
      description: n.description,
      matieres: matieres.filter((m) => m.niveau_id === n.id).map((m) => ({
        titre: m.titre,
        description: m.description,
        supports: supports.filter((s) => s.matiere_id === m.id).map(support),
      })),
    })),
    PUBLICATIONS: publications.map(({ id, cle, position, auteurs, ...reste }) => ({
      ...reste, id: cle || `publication${reste.annee}_${id}`, auteurs: lignes(auteurs),
    })),
    CV: {
      resume: p.cv_resume,
      telechargeable: p.cv_telechargeable,
      experience: experiences.map(({ periode, poste, lieu, details }) => ({ periode, poste, lieu, details: lignes(details) })),
      vacations: activites(vacations),
      examens: activites(examens),
      formation: formations.map(({ periode, diplome, lieu, details }) => ({ periode, diplome, lieu, details: lignes(details) })),
      // Liste de paires : deux groupes peuvent porter le même nom, et l'ordre est conservé.
      competences: competences.map((c) => [c.groupe, lignes(c.elements)]),
      langues: langues.map(({ langue, niveau }) => ({ langue, niveau })),
    },
  };
}
