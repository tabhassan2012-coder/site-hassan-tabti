// Description des rubriques de l'administration.
// Cette liste sert à la fois aux formulaires, à la validation et aux requêtes SQL :
// pour ajouter un champ, ajoutez la colonne dans lib/base.js et une ligne ici.
//
// Types de champ : texte, long, lignes (une valeur par ligne), nombre, choix, url, fichier, image, email,
// booleen (case à cocher ; `bascule` donne les libellés du bouton direct dans la liste)

export const TYPES_SUPPORT = {
  cours: 'Cours (PDF)', diaporama: 'Diaporama', td: 'TD', td_corrige: 'Corrigé de TD',
  tp: 'TP', tp_corrige: 'Corrigé de TP', autre: 'Autre document',
};
const TYPES_PUBLICATION = {
  article: 'Article de revue', conference: 'Conférence', chapitre: "Chapitre d'ouvrage", these: 'Thèse', autre: 'Autre',
};
const details = { nom: 'details', libelle: 'Détails', type: 'lignes', aide: 'Un élément par ligne.' };

export const SECTIONS = {
  profil: {
    menu: 'Accueil', titre: 'Identité et biographie', table: 'parametres', unique: true,
    champs: [
      { nom: 'nom', libelle: 'Nom complet', type: 'texte', requis: true },
      { nom: 'titre', libelle: 'Titre', type: 'texte', requis: true },
      { nom: 'sous_titre', libelle: 'Fonction', type: 'texte' },
      { nom: 'photo', libelle: 'Photo', type: 'image', aide: 'Image carrée de préférence (JPG, PNG ou WebP).' },
      { nom: 'biographie', libelle: 'Biographie', type: 'long', aide: 'Laissez une ligne vide entre deux paragraphes.' },
    ],
  },
  statuts: {
    menu: 'Accueil', titre: 'Statuts', ajouter: 'Ajouter un statut', table: 'statuts', etiquette: 'intitule', precision: 'detail',
    champs: [
      { nom: 'intitule', libelle: 'Intitulé', type: 'texte', requis: true },
      { nom: 'detail', libelle: 'Détail', type: 'texte' },
    ],
  },
  domaines: {
    menu: 'Accueil', titre: 'Domaines', ajouter: 'Ajouter un domaine', table: 'domaines', etiquette: 'libelle', precision: 'categorie',
    champs: [
      { nom: 'categorie', libelle: 'Catégorie', type: 'choix', requis: true, options: { recherche: 'Recherche', enseignement: 'Enseignement' } },
      { nom: 'libelle', libelle: 'Domaine', type: 'texte', requis: true },
    ],
  },
  liens: {
    menu: 'Accueil', titre: 'Profils académiques', ajouter: 'Ajouter un profil', table: 'liens', etiquette: 'nom', precision: 'url',
    champs: [
      { nom: 'nom', libelle: 'Nom', type: 'texte', requis: true },
      { nom: 'url', libelle: 'Adresse du profil', type: 'url', aide: 'Sans adresse, le profil apparaît grisé sur le site.' },
      { nom: 'icone', libelle: 'Icône', type: 'choix', requis: true, options: { scholar: 'Google Scholar', orcid: 'ORCID', scopus: 'Scopus', linkedin: 'LinkedIn', document: 'Autre' } },
    ],
  },
  coordonnees: {
    menu: 'Accueil', titre: 'Coordonnées', table: 'parametres', unique: true,
    champs: [
      { nom: 'email', libelle: 'Adresse e-mail', type: 'email', aide: 'Nécessaire pour activer le formulaire de contact. Elle sera visible sur le site.' },
      { nom: 'institution', libelle: 'Institution', type: 'texte' },
      { nom: 'departement', libelle: 'Département', type: 'texte' },
      { nom: 'bureau', libelle: 'Bureau', type: 'texte' },
      { nom: 'adresse', libelle: 'Adresse postale', type: 'texte' },
      { nom: 'horaires', libelle: 'Permanences', type: 'texte' },
    ],
  },
  niveaux: {
    menu: 'Enseignement', titre: 'Niveaux', ajouter: 'Ajouter un niveau', table: 'niveaux', etiquette: 'nom', precision: 'description',
    suppression: 'Ses matières et tous leurs supports seront supprimés aussi.',
    champs: [
      { nom: 'nom', libelle: 'Nom du niveau', type: 'texte', requis: true, aide: 'Par exemple : BTS - 1re année.' },
      { nom: 'description', libelle: 'Description', type: 'texte' },
    ],
  },
  matieres: {
    menu: 'Enseignement', titre: 'Matières', ajouter: 'Ajouter une matière', table: 'matieres', etiquette: 'titre', precision: 'description',
    parent: { section: 'niveaux', colonne: 'niveau_id', libelle: 'Niveau' },
    suppression: 'Tous ses supports (cours, TD, TP) seront supprimés aussi.',
    champs: [
      { nom: 'titre', libelle: 'Matière', type: 'texte', requis: true },
      { nom: 'description', libelle: 'Description', type: 'texte' },
    ],
  },
  supports: {
    menu: 'Enseignement', titre: 'Cours, TD et TP', ajouter: 'Ajouter un support', table: 'supports', etiquette: 'titre', precision: 'type', fichier: 'fichier',
    parent: { section: 'matieres', colonne: 'matiere_id', libelle: 'Matière' },
    champs: [
      { nom: 'type', libelle: 'Type', type: 'choix', requis: true, options: TYPES_SUPPORT },
      { nom: 'titre', libelle: 'Titre', type: 'texte', requis: true },
      { nom: 'fichier', libelle: 'Fichier', type: 'fichier', aide: 'Sans fichier, le support s’affiche « bientôt disponible ».' },
      {
        nom: 'telechargeable', libelle: 'Lien de téléchargement activé', type: 'booleen',
        aide: 'Désactivé, le titre reste affiché sur le site, mais le fichier ne peut plus être ouvert.',
        bascule: { activer: 'Activer le lien', desactiver: 'Désactiver le lien', inactif: 'téléchargement désactivé' },
      },
    ],
  },
  publications: {
    menu: 'Recherche', titre: 'Publications', ajouter: 'Ajouter une publication', table: 'publications', etiquette: 'titre', precision: 'annee', fichier: 'pdf',
    tri: 'annee DESC, position, id', // classées par année sur le site
    champs: [
      { nom: 'type', libelle: 'Type', type: 'choix', requis: true, options: TYPES_PUBLICATION },
      { nom: 'annee', libelle: 'Année', type: 'nombre', requis: true, min: 1950, max: 2100 },
      { nom: 'titre', libelle: 'Titre', type: 'texte', requis: true },
      { nom: 'auteurs', libelle: 'Auteurs', type: 'lignes', requis: true, aide: 'Un auteur par ligne, dans l’ordre.' },
      { nom: 'lieu', libelle: 'Revue, conférence ou université', type: 'texte' },
      { nom: 'ville', libelle: 'Ville et pays (conférence)', type: 'texte' },
      { nom: 'volume', libelle: 'Volume', type: 'texte' },
      { nom: 'numero', libelle: 'Numéro', type: 'texte' },
      { nom: 'pages', libelle: 'Pages', type: 'texte' },
      { nom: 'doi', libelle: 'DOI', type: 'doi', aide: 'Par exemple : 10.1000/xyz123.' },
      { nom: 'url', libelle: 'Lien', type: 'url' },
      { nom: 'pdf', libelle: 'PDF', type: 'fichier' },
      { nom: 'resume', libelle: 'Résumé', type: 'long' },
      { nom: 'cle', libelle: 'Clé BibTeX', type: 'cle', aide: 'Facultative : créée automatiquement si elle est vide.' },
    ],
  },
  cv: {
    menu: 'CV', titre: 'Présentation et téléchargement', table: 'parametres', unique: true,
    champs: [
      { nom: 'cv_resume', libelle: 'Texte de présentation du CV', type: 'long' },
      { nom: 'cv_telechargeable', libelle: 'Afficher le bouton « Télécharger le CV (PDF) »', type: 'booleen' },
    ],
  },
  experiences: {
    menu: 'CV', titre: 'Expérience', ajouter: 'Ajouter une expérience', table: 'experiences', etiquette: 'poste', precision: 'periode',
    champs: [
      { nom: 'periode', libelle: 'Période', type: 'texte', requis: true },
      { nom: 'poste', libelle: 'Poste', type: 'texte', requis: true },
      { nom: 'lieu', libelle: 'Lieu', type: 'texte' },
      details,
    ],
  },
  vacations: {
    menu: 'CV', titre: 'Enseignement et vacations', ajouter: 'Ajouter un enseignement', table: 'vacations', etiquette: 'intitule', precision: 'periode',
    champs: [
      { nom: 'periode', libelle: 'Période', type: 'texte', requis: true },
      { nom: 'intitule', libelle: 'Intitulé', type: 'texte', requis: true, aide: 'Par exemple : Vacataire en bases de données.' },
      { nom: 'lieu', libelle: 'Établissement', type: 'texte' },
      details,
    ],
  },
  examens: {
    menu: 'CV', titre: 'Activités liées aux examens nationaux', ajouter: 'Ajouter une activité', table: 'examens', etiquette: 'intitule', precision: 'periode',
    champs: [
      { nom: 'periode', libelle: 'Période', type: 'texte', requis: true },
      { nom: 'intitule', libelle: 'Intitulé', type: 'texte', requis: true, aide: 'Par exemple : Correction des épreuves du BTS.' },
      { nom: 'lieu', libelle: 'Établissement', type: 'texte' },
      details,
    ],
  },
  formations: {
    menu: 'CV', titre: 'Formation', ajouter: 'Ajouter une formation', table: 'formations', etiquette: 'diplome', precision: 'periode',
    champs: [
      { nom: 'periode', libelle: 'Période', type: 'texte', requis: true },
      { nom: 'diplome', libelle: 'Diplôme', type: 'texte', requis: true },
      { nom: 'lieu', libelle: 'Établissement', type: 'texte' },
      details,
    ],
  },
  competences: {
    menu: 'CV', titre: 'Compétences', ajouter: 'Ajouter un groupe', table: 'competences', etiquette: 'groupe', precision: 'elements',
    champs: [
      { nom: 'groupe', libelle: 'Groupe', type: 'texte', requis: true, aide: 'Par exemple : Programmation.' },
      { nom: 'elements', libelle: 'Compétences', type: 'lignes', requis: true, aide: 'Une compétence par ligne.' },
    ],
  },
  langues: {
    menu: 'CV', titre: 'Langues', ajouter: 'Ajouter une langue', table: 'langues', etiquette: 'langue', precision: 'niveau',
    champs: [
      { nom: 'langue', libelle: 'Langue', type: 'texte', requis: true },
      { nom: 'niveau', libelle: 'Niveau', type: 'texte' },
    ],
  },
};
