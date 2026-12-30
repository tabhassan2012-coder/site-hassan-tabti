# Site académique - Hamid El Bourakkadi

Site dynamique : tout le contenu est dans une base PostgreSQL et se modifie depuis
une administration protégée par mot de passe, à l'adresse `/admin`.

## Mettre en ligne sur Vercel (gratuit)

1. Envoyez le contenu de ce dossier dans un dépôt GitHub (sans `node_modules`).
2. Sur https://vercel.com/new, importez le dépôt. **Framework Preset : Other**.
3. Dans **Environment Variables**, ajoutez `ADMIN_PASSWORD` : votre mot de passe
   d'administration, 10 caractères au moins. Cliquez sur **Deploy**.
4. Dans le projet, ouvrez **Storage → Create Database → Neon (Postgres)**, choisissez
   l'offre gratuite et reliez la base au projet. Vercel ajoute seul `DATABASE_URL`.
5. **Deployments → ⋯ → Redeploy**, pour que le site prenne la base en compte.

Les tables et le contenu de départ sont créés à la première visite.

## Utiliser l'administration

| Menu | Rubriques |
|---|---|
| Accueil | Identité, photo, biographie, statuts, domaines, profils, coordonnées |
| Enseignement | Niveaux, puis matières, puis cours, TD, TP et corrigés |
| Recherche | Publications (citation et BibTeX automatiques) |
| CV | Présentation, affichage du bouton « Télécharger le CV », expérience, enseignement et vacations, examens nationaux, formation, compétences, langues |
| Compte | Changement du mot de passe |

- Les fichiers (25 Mo maximum) sont enregistrés dans la base. Pour un fichier plus lourd,
  collez un lien, par exemple Google Drive.
- **Bloquer un téléchargement :** dans « Cours, TD et TP », cliquez sur **Désactiver le lien**. Le titre
  reste affiché, mais le fichier ne s'ouvre plus, même avec son ancienne adresse. Pour un lien externe
  (Google Drive…), retirez aussi le partage sur ce service.
- **Bouton du CV :** dans « Présentation et téléchargement », cochez ou décochez la case, puis enregistrez.
- **Enseignement et vacations**, **Activités liées aux examens nationaux** : chaque onglet apparaît sur la page CV
  dès que sa rubrique contient un élément.
- Une modification apparaît sur le site dès que la page publique est rechargée.
- Pour modifier le site en ligne, ouvrez `/admin` sur l'adresse du site en ligne. L'administration
  lancée sur votre ordinateur utilise une base d'essai séparée.
- **Mot de passe oublié :** changez `ADMIN_PASSWORD` dans Vercel et redéployez.
  La nouvelle valeur remplace le mot de passe choisi dans l'administration.

## Essayer sur votre ordinateur

Il faut Node.js 20 ou plus récent. Aucune base à installer : une base d'essai est créée
dans `.donnees/`.

```bash
npm install
npm run dev
```

Site : http://localhost:3000 - administration : http://localhost:3000/admin
(mot de passe d'essai : `motdepasse-local`). Tests automatiques : `npm test`.

## Organisation du code

| Fichier | Rôle |
|---|---|
| `public/` | Pages, styles et scripts du navigateur |
| `api/index.js` | Point d'entrée sur Vercel |
| `lib/base.js` | Connexion, création des tables, contenu de départ |
| `lib/sections.js` | Rubriques et champs de l'administration |
| `lib/routes.js` | Adresses de l'API |
| `lib/securite.js` | Mot de passe, sessions, limite de tentatives |
| `lib/fichiers.js` | Envoi et téléchargement des fichiers |

Le titre et la description pour Google restent en haut de chaque page de `public/`.
