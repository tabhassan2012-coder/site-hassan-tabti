// Contenu copié dans la base au tout premier démarrage. Ensuite, tout se modifie dans /admin.
export const SITE = {
  nom: "Hamid El Bourakkadi",
  titre: "Docteur en informatique",
  sous_titre: "Enseignant au cycle Brevet de Technicien Supérieur (BTS)",
  photo: null,
  statut: [
    {
      intitule: "Enseignant au cycle Brevet de Technicien Supérieur",
      detail: "[Établissement, ville] - formation des futurs techniciens supérieurs en informatique.",
    },
    { intitule: "Docteur en informatique", detail: "[Université, année de soutenance] - thèse : « [titre de la thèse] »." },
  ],
  biographie: [
    "Docteur en informatique, j'enseigne au cycle Brevet de Technicien Supérieur (BTS), où j'accompagne les étudiants dans l'apprentissage de la programmation, des bases de données et du développement d'applications.",
    "Mes travaux de recherche portent sur [vos domaines de recherche]. Je m'attache à faire le lien entre la recherche et l'enseignement, en proposant des supports de cours, des travaux dirigés et des travaux pratiques accessibles à tous mes étudiants.",
  ],
  domaines_recherche: ["[Domaine de recherche 1]", "[Domaine de recherche 2]", "[Domaine de recherche 3]"],
  domaines_enseignement: ["Algorithmique et programmation", "Bases de données", "Développement web", "Systèmes et réseaux"],
  liens: [
    { nom: "Google Scholar", url: null, icone: "scholar" },
    { nom: "ORCID", url: null, icone: "orcid" },
    { nom: "Scopus", url: null, icone: "scopus" },
    { nom: "LinkedIn", url: null, icone: "linkedin" },
  ],
  contact: {
    email: null,
    institution: "[Nom de l'établissement de rattachement]",
    departement: "Cycle Brevet de Technicien Supérieur - Filière informatique",
    bureau: "[Bâtiment, numéro de bureau]",
    adresse: "[Adresse postale de l'établissement]",
    horaires: "[Ex. : mardi et jeudi, 14 h - 16 h, sur rendez-vous]",
  },
  description_seo: "Site académique de Hamid El Bourakkadi, docteur en informatique et enseignant au cycle BTS : biographie, cours, publications, CV et contact.",
};
export const COURS = [
  {
    niveau: "BTS - 1re année",
    description: "Bases de la programmation et des systèmes d'information.",
    matieres: [
      {
        titre: "Algorithmique et programmation",
        description: "Variables, structures de contrôle, tableaux, fonctions et premiers programmes.",
        supports: [
          { type: "diaporama", titre: "Chapitre 1 - Introduction à l'algorithmique", fichier: null },
          { type: "cours", titre: "Polycopié de cours", fichier: null },
          { type: "td", titre: "TD 1 - Structures conditionnelles", fichier: null },
          { type: "td_corrige", titre: "Corrigé du TD 1", fichier: null },
          { type: "tp", titre: "TP 1 - Premiers programmes", fichier: null },
          { type: "tp_corrige", titre: "Corrigé du TP 1", fichier: null },
        ],
      },
      {
        titre: "Bases de données",
        description: "Modélisation, modèle relationnel et langage SQL.",
        supports: [
          { type: "diaporama", titre: "Le modèle relationnel", fichier: null },
          { type: "td", titre: "TD - Requêtes SQL", fichier: null },
          { type: "td_corrige", titre: "Corrigé du TD - Requêtes SQL", fichier: null },
          { type: "tp", titre: "TP - Création d'une base", fichier: null },
        ],
      },
    ],
  },
  {
    niveau: "BTS - 2e année",
    description: "Conception et développement d'applications.",
    matieres: [
      {
        titre: "Conception orientée objet (UML)",
        description: "Diagrammes de cas d'utilisation, de classes et de séquence.",
        supports: [
          { type: "diaporama", titre: "Diagrammes de cas d'utilisation", fichier: null },
          { type: "td", titre: "TD - Étude de cas : le GAB", fichier: null },
          { type: "td_corrige", titre: "Corrigé du TD - le GAB", fichier: null },
        ],
      },
      {
        titre: "Développement web",
        description: "HTML, CSS, PHP et introduction au framework Laravel.",
        supports: [
          { type: "cours", titre: "Cours - Le langage PHP", fichier: null },
          { type: "tp", titre: "TP - Formulaires et sessions", fichier: null },
          { type: "tp_corrige", titre: "Corrigé du TP", fichier: null },
        ],
      },
    ],
  },
];
export const PUBLICATIONS = [
  {
    id: "elbourakkadi_article_modele",
    type: "article",
    annee: 2024,
    titre: "[Titre de votre article de revue]",
    auteurs: ["Hamid El Bourakkadi", "[Co-auteur]"],
    lieu: "[Nom de la revue]",
    volume: "[vol.]",
    numero: "[n°]",
    pages: "[pp.]",
    doi: null,
    url: null,
    pdf: null,
    resume: null,
  },
  {
    id: "elbourakkadi_conference_modele",
    type: "conference",
    annee: 2022,
    titre: "[Titre de votre communication]",
    auteurs: ["Hamid El Bourakkadi", "[Co-auteur]"],
    lieu: "[Nom de la conférence]",
    ville: "[Ville, pays]",
    pages: null,
    doi: null,
    url: null,
    pdf: null,
    resume: null,
  },
  {
    id: "elbourakkadi_these",
    type: "these",
    annee: 2020,
    titre: "[Titre de la thèse de doctorat]",
    auteurs: ["Hamid El Bourakkadi"],
    lieu: "[Université]",
    directeur: "[Directeur de thèse]",
    doi: null,
    url: null,
    pdf: null,
    resume: null,
  },
];
export const CV = {
  resume: "Docteur en informatique et enseignant au cycle Brevet de Technicien Supérieur. J'associe l'enseignement de l'informatique à une activité de recherche, avec le souci de produire des supports pédagogiques clairs et utiles.",
  experience: [
    {
      periode: "[Année] - aujourd'hui",
      poste: "Enseignant au cycle Brevet de Technicien Supérieur",
      lieu: "[Établissement, ville]",
      details: [
        "Enseignement de l'algorithmique, de la programmation et des bases de données.",
        "Encadrement des projets de fin d'études et des stages des étudiants.",
        "Préparation des supports de cours, TD et TP avec corrigés.",
      ],
    },
  ],
  formation: [
    {
      periode: "[Année]",
      diplome: "Doctorat en informatique",
      lieu: "[Université]",
      details: ["Thèse : « [titre de la thèse] »", "Sous la direction de [directeur de thèse]"],
    },
    { periode: "[Année]", diplome: "[Master / diplôme d'ingénieur]", lieu: "[Établissement]", details: [] },
  ],
  competences: {
    "Programmation": ["Python", "Java", "C", "PHP"],
    "Web": ["HTML / CSS", "JavaScript", "Laravel"],
    "Données": ["SQL", "MySQL", "Modélisation UML / Merise"],
    "Recherche": ["[Compétence de recherche 1]", "[Compétence de recherche 2]"],
  },
  langues: [
    { langue: "[Langue]", niveau: "Langue maternelle" },
    { langue: "Français", niveau: "Courant" },
    { langue: "Anglais", niveau: "[Niveau]" },
  ],
};
