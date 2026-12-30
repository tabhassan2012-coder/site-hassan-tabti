/* Administration : listes et formulaires construits à partir de lib/sections.js. */
const $ = (id) => document.getElementById(id);
let config = null;
let courante = null;

/* ---------- Outils ---------- */

/** Crée un élément. Les textes passent toujours par textContent, jamais par du HTML. */
function creer(balise, attributs = {}, ...enfants) {
  const el = document.createElement(balise);
  for (const [cle, valeur] of Object.entries(attributs)) {
    if (cle.startsWith('on')) el.addEventListener(cle.slice(2), valeur);
    else if (valeur === true) el.setAttribute(cle, '');
    else if (valeur !== false && valeur != null) el.setAttribute(cle, valeur);
  }
  el.append(...enfants.filter((x) => x != null));
  return el;
}

class ErreurApi extends Error {
  constructor({ erreur, champ }, statut) {
    super(erreur || 'Une erreur est survenue. Réessayez.');
    this.champ = champ;
    this.statut = statut;
  }
}

async function api(methode, chemin, corps) {
  const binaire = corps instanceof Blob;
  let reponse;
  try {
    reponse = await fetch(`/api/admin/${chemin}`, {
      method: methode,
      headers: corps ? { 'Content-Type': binaire ? 'application/octet-stream' : 'application/json' } : {},
      body: corps && (binaire ? corps : JSON.stringify(corps)),
    });
  } catch {
    throw new ErreurApi({ erreur: 'Connexion au serveur impossible. Vérifiez votre connexion Internet.' }, 0);
  }
  const donnees = await reponse.json().catch(() => ({}));
  if (!reponse.ok) {
    const e = new ErreurApi(donnees, reponse.status);
    if (reponse.status === 401 && config) afficherConnexion(e.message);
    throw e;
  }
  return donnees;
}

let minuterie;
function annoncer(texte) {
  clearTimeout(minuterie);
  $('message').textContent = texte;
  minuterie = setTimeout(() => { $('message').textContent = ''; }, 4000);
}
const signaler = (action) => async (...args) => {
  try { await action(...args); } catch (e) { annoncer(e.message); }
};

/* ---------- Connexion ---------- */

function afficherConnexion(erreur) {
  config = null;
  if ($('fenetre').open) $('fenetre').close();
  $('application').hidden = true;
  $('connexion').hidden = false;
  const zone = $('form-connexion').querySelector('.erreur');
  zone.textContent = erreur ?? '';
  zone.hidden = !erreur;
  $('form-connexion').mot_de_passe.focus();
}

async function demarrer() {
  try {
    config = await api('GET', 'sections');
  } catch (e) {
    afficherConnexion(e.statut === 401 ? null : e.message);
    return;
  }
  $('connexion').hidden = true;
  $('application').hidden = false;
  $('essai').hidden = !config.essai;
  const menus = Map.groupBy
    ? Map.groupBy(Object.entries(config.sections), ([, s]) => s.menu)
    : Object.entries(config.sections).reduce((m, x) => m.set(x[1].menu, [...(m.get(x[1].menu) ?? []), x]), new Map());
  const lien = (cle, titre) => creer('a', { href: `#${cle}` }, titre);
  $('menu').replaceChildren(
    ...[...menus].flatMap(([menu, sections]) => [creer('h2', {}, menu), ...sections.map(([cle, s]) => lien(cle, s.titre))]),
    creer('h2', {}, 'Compte'),
    lien('mot-de-passe', 'Mot de passe'),
  );
  await naviguer();
}

$('form-connexion').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const formulaire = ev.currentTarget;
  const bouton = formulaire.querySelector('button');
  bouton.disabled = true;
  try {
    await api('POST', 'connexion', { mot_de_passe: formulaire.mot_de_passe.value });
    formulaire.reset();
    await demarrer();
  } catch (e) {
    afficherConnexion(e.message);
  } finally {
    bouton.disabled = false;
  }
});
$('deconnexion').addEventListener('click', signaler(async () => {
  await api('POST', 'deconnexion');
  afficherConnexion();
}));

/* ---------- Navigation ---------- */

$('ouvrir-menu').addEventListener('click', () => basculerMenu());
function basculerMenu(ouvert) {
  $('ouvrir-menu').setAttribute('aria-expanded', String($('menu').classList.toggle('ouvert', ouvert)));
}

const naviguer = signaler(async () => {
  if (!config) return;
  const cle = location.hash.slice(1);
  courante = cle === 'mot-de-passe' || Object.hasOwn(config.sections, cle) ? cle : 'supports';
  basculerMenu(false);
  for (const a of $('menu').querySelectorAll('a')) {
    if (a.hash === `#${courante}`) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  if (courante === 'mot-de-passe') afficherMotDePasse();
  else if (config.sections[courante].unique) await afficherFiche(courante);
  else await afficherListe(courante);
  scrollTo(0, 0);
});
addEventListener('hashchange', naviguer);

/* ---------- Champs de formulaire ---------- */

function champFichier(champ, valeur) {
  const image = champ.type === 'image';
  let actuel = valeur ?? '';
  const depuisBase = () => actuel.startsWith('/fichiers/');
  const ligne = creer('div', { class: 'fichier__actuel' });
  const formats = image ? ['jpg', 'jpeg', 'png', 'webp'] : config.extensions;
  const envoi = creer('input', { type: 'file', accept: formats.map((x) => `.${x}`).join(','), 'aria-label': `${champ.libelle} : choisir un fichier` });
  const lien = creer('input', { type: 'url', name: champ.nom, placeholder: 'https://…', value: depuisBase() ? '' : actuel });
  const montrer = () => {
    ligne.hidden = !depuisBase();
    if (depuisBase()) {
      ligne.replaceChildren(
        creer('a', { href: actuel, target: '_blank', rel: 'noopener' }, decodeURIComponent(actuel.split('/').pop())),
        creer('button', { type: 'button', class: 'bouton bouton--petit bouton--danger', onclick: () => { actuel = ''; montrer(); } }, 'Retirer'),
      );
    }
  };
  montrer();
  return {
    element: creer('fieldset', { class: 'fichier' },
      creer('legend', {}, champ.libelle), ligne,
      creer('label', {}, `Envoyer un fichier (${Math.round(config.tailleMax / 1048576)} Mo maximum)`, envoi),
      creer('label', {}, 'ou coller un lien', lien),
      champ.aide ? creer('span', { class: 'aide' }, champ.aide) : null),
    async lire(progression) {
      const fichier = envoi.files[0];
      if (fichier) {
        actuel = await envoyer(fichier, progression);
        envoi.value = '';
        lien.value = '';
        montrer();
        return actuel;
      }
      return lien.value.trim() || (depuisBase() ? actuel : '');
    },
  };
}

async function envoyer(fichier, progression) {
  const { id, partie } = await api('POST', 'fichiers', { nom: fichier.name, taille: fichier.size });
  const total = Math.ceil(fichier.size / partie);
  for (let i = 0; i < total; i += 1) {
    progression(`Envoi du fichier : ${Math.round((i / total) * 100)} %`);
    await api('PUT', `fichiers/${id}/${i}`, fichier.slice(i * partie, (i + 1) * partie));
  }
  return (await api('POST', `fichiers/${id}/fin`)).url;
}

function champSimple(champ, valeur) {
  if (champ.type === 'booleen') {
    const coche = creer('input', { type: 'checkbox', name: champ.nom, checked: valeur !== false });
    return {
      element: creer('label', { class: 'case' }, coche, creer('span', {}, champ.libelle),
        champ.aide ? creer('span', { class: 'aide' }, champ.aide) : null),
      lire: async () => coche.checked,
    };
  }
  const attributs = { name: champ.nom, required: champ.requis };
  let saisie;
  if (champ.type === 'choix') {
    saisie = creer('select', attributs, ...Object.entries(champ.options).map(([v, t]) => creer('option', { value: v }, t)));
    if (valeur != null) saisie.value = String(valeur);
  } else if (champ.type === 'long' || champ.type === 'lignes') {
    saisie = creer('textarea', { ...attributs, rows: champ.type === 'long' ? 7 : 4 });
    saisie.value = valeur ?? '';
  } else {
    const type = { nombre: 'number', url: 'url', email: 'email', motdepasse: 'password' }[champ.type] ?? 'text';
    saisie = creer('input', { ...attributs, type, min: champ.min, max: champ.max, minlength: champ.minlength, autocomplete: champ.autocomplete ?? 'off' });
    saisie.value = valeur ?? '';
  }
  return {
    element: creer('label', {}, champ.libelle + (champ.requis ? ' *' : ''), saisie,
      champ.aide ? creer('span', { class: 'aide' }, champ.aide) : null),
    lire: async () => saisie.value,
  };
}

/** Formulaire générique. `enregistrer` reçoit les valeurs saisies. */
function formulaire(champs, valeurs, enregistrer, annuler) {
  const controles = champs.map((c) => [c.nom, ['fichier', 'image'].includes(c.type) ? champFichier(c, valeurs[c.nom]) : champSimple(c, valeurs[c.nom])]);
  const erreur = creer('p', { class: 'erreur', role: 'alert', hidden: true });
  const bouton = creer('button', { type: 'submit', class: 'bouton' }, 'Enregistrer');
  return creer('form', {
    class: 'formulaire',
    async onsubmit(ev) {
      ev.preventDefault();
      const form = ev.currentTarget;
      bouton.disabled = true;
      erreur.hidden = true;
      form.querySelectorAll('[aria-invalid]').forEach((x) => x.removeAttribute('aria-invalid'));
      try {
        const saisie = {};
        for (const [nom, controle] of controles) saisie[nom] = await controle.lire((t) => { bouton.textContent = t; });
        bouton.textContent = 'Enregistrement…';
        await enregistrer(saisie, form);
      } catch (e) {
        erreur.textContent = e.message;
        erreur.hidden = false;
        const fautif = e.champ && form.elements[e.champ];
        fautif?.setAttribute('aria-invalid', 'true');
        (fautif || erreur).scrollIntoView({ block: 'center' });
      } finally {
        bouton.disabled = false;
        bouton.textContent = 'Enregistrer';
      }
    },
  }, ...controles.map(([, c]) => c.element), erreur,
  creer('div', { class: 'formulaire__actions' },
    annuler ? creer('button', { type: 'button', class: 'bouton bouton--secondaire', onclick: annuler }, 'Annuler') : null, bouton));
}

const ENREGISTRE = 'Enregistré et affiché sur le site.';
const entete = (titre, ...actions) => creer('div', { class: 'rubrique__entete' }, creer('h1', {}, titre), ...actions);

/* ---------- Fiches uniques ---------- */

async function afficherFiche(cle) {
  const s = config.sections[cle];
  const [valeurs] = await api('GET', `contenu/${cle}`);
  if (cle !== courante) return;
  $('rubrique').replaceChildren(entete(s.titre), creer('div', { class: 'carte' },
    formulaire(s.champs, valeurs, async (saisie) => {
      await api('POST', `contenu/${cle}`, saisie);
      annoncer(ENREGISTRE);
      await afficherFiche(cle);
    })));
}

function afficherMotDePasse() {
  const champs = [
    { nom: 'actuel', libelle: 'Mot de passe actuel', type: 'motdepasse', requis: true, autocomplete: 'current-password' },
    { nom: 'nouveau', libelle: 'Nouveau mot de passe', type: 'motdepasse', requis: true, minlength: 10, autocomplete: 'new-password', aide: 'Au moins 10 caractères.' },
    { nom: 'confirmation', libelle: 'Confirmer le nouveau mot de passe', type: 'motdepasse', requis: true, autocomplete: 'new-password' },
  ];
  $('rubrique').replaceChildren(entete('Mot de passe'), creer('div', { class: 'carte' },
    formulaire(champs, {}, async (saisie, form) => {
      if (saisie.nouveau !== saisie.confirmation) throw new ErreurApi({ erreur: 'Les deux nouveaux mots de passe sont différents.', champ: 'confirmation' });
      await api('POST', 'mot-de-passe', saisie);
      form.reset();
      annoncer('Mot de passe modifié. Les autres appareils sont déconnectés.');
    })));
}

/* ---------- Listes ---------- */

const libelleDe = (section, ligne, nom) => {
  const champ = section.champs.find((c) => c.nom === nom);
  const v = ligne[nom];
  return champ?.options?.[v] ?? String(v ?? '').split('\n').join(', ');
};

/** Groupes possibles pour une rubrique rattachée à une autre : [{ id, nom }]. */
async function lireParents(s) {
  if (!s.parent) return null;
  const sp = config.sections[s.parent.section];
  const lignes = await api('GET', `contenu/${s.parent.section}`);
  if (!sp.parent) return lignes.map((l) => ({ id: l.id, nom: l[sp.etiquette] }));
  const grands = await lireParents(sp);
  return grands.flatMap((g) => lignes.filter((l) => l[sp.parent.colonne] === g.id).map((l) => ({ id: l.id, nom: `${g.nom} › ${l[sp.etiquette]}` })));
}

async function afficherListe(cle) {
  const s = config.sections[cle];
  const [lignes, parents] = await Promise.all([api('GET', `contenu/${cle}`), lireParents(s)]);
  if (cle !== courante) return;

  const recharger = () => afficherListe(cle);
  const editer = (ligne) => ouvrirFormulaire(cle, ligne, parents, recharger);
  const boutonAjouter = (valeurs, texte, petit) => creer('button', {
    type: 'button', class: `bouton${petit ? ' bouton--petit bouton--secondaire' : ''}`, onclick: () => editer(valeurs),
  }, texte);

  const interrupteur = s.champs.find((c) => c.bascule);
  const basculer = (l) => signaler(async () => {
    const valeur = !l[interrupteur.nom];
    await api('PUT', `contenu/${cle}/${l.id}/${interrupteur.nom}`, { valeur });
    annoncer(valeur ? 'Lien activé sur le site.' : 'Lien désactivé sur le site.');
    await recharger();
    $('rubrique').querySelector(`[data-bascule="${l.id}"]`)?.focus();
  });

  const liste = (elements) => {
    if (!elements.length) return creer('p', { class: 'vide' }, 'Rien pour le moment.');
    const deplacer = (i, pas) => signaler(async () => {
      const ids = elements.map((l) => l.id);
      [ids[i], ids[i + pas]] = [ids[i + pas], ids[i]];
      await api('PUT', `contenu/${cle}/ordre`, { ids });
      await recharger();
    });
    return creer('ul', { class: 'elements' }, ...elements.map((l, i) => {
      const nom = libelleDe(s, l, s.etiquette);
      const precisions = [s.precision && libelleDe(s, l, s.precision), s.fichier && (l[s.fichier] ? 'fichier en ligne' : 'sans fichier'),
        interrupteur && l[s.fichier] && !l[interrupteur.nom] && interrupteur.bascule.inactif].filter(Boolean);
      const bouton = (texte, aide, onclick, options = {}) =>
        creer('button', { type: 'button', class: `bouton bouton--petit bouton--${options.style ?? 'secondaire'}`, 'aria-label': `${aide} : ${nom}`, title: aide, disabled: options.inactif, 'data-bascule': options.bascule, onclick }, texte);
      return creer('li', {},
        creer('div', { class: 'elements__texte' }, creer('strong', {}, nom), creer('span', {}, precisions.join(' · '))),
        creer('div', { class: 'elements__actions' },
          s.tri ? null : bouton('↑', 'Monter', deplacer(i, -1), { inactif: i === 0 }),
          s.tri ? null : bouton('↓', 'Descendre', deplacer(i, 1), { inactif: i === elements.length - 1 }),
          interrupteur && l[s.fichier]
            ? ((texte) => bouton(texte, texte, basculer(l), { bascule: l.id }))(interrupteur.bascule[l[interrupteur.nom] ? 'desactiver' : 'activer'])
            : null,
          bouton('Modifier', 'Modifier', () => editer(l)),
          bouton('Supprimer', 'Supprimer', () => confirmerSuppression(cle, l, nom, recharger), { style: 'danger' })));
    }));
  };

  if (!parents) {
    $('rubrique').replaceChildren(entete(s.titre, boutonAjouter({}, s.ajouter)), liste(lignes));
    return;
  }
  if (!parents.length) {
    const sp = config.sections[s.parent.section];
    $('rubrique').replaceChildren(entete(s.titre), creer('p', { class: 'vide' },
      `Commencez par la rubrique « ${sp.titre} » : `, creer('a', { href: `#${s.parent.section}` }, sp.ajouter.toLowerCase()), '.'));
    return;
  }
  $('rubrique').replaceChildren(entete(s.titre, boutonAjouter({}, s.ajouter)), ...parents.map((p) =>
    creer('section', { class: 'groupe' },
      creer('div', { class: 'groupe__entete' }, creer('h2', {}, p.nom), boutonAjouter({ [s.parent.colonne]: p.id }, 'Ajouter ici', true)),
      liste(lignes.filter((l) => l[s.parent.colonne] === p.id)))));
}

function ouvrirFormulaire(cle, ligne, parents, apres) {
  const s = config.sections[cle];
  const champs = parents
    ? [{ nom: s.parent.colonne, libelle: s.parent.libelle, type: 'choix', requis: true, options: Object.fromEntries(parents.map((p) => [p.id, p.nom])) }, ...s.champs]
    : s.champs;
  const fenetre = $('fenetre');
  fenetre.replaceChildren(
    creer('h2', { id: 'fenetre-titre' }, ligne.id ? `Modifier : ${ligne[s.etiquette]}` : s.ajouter),
    formulaire(champs, ligne, async (saisie) => {
      await api(ligne.id ? 'PUT' : 'POST', `contenu/${cle}${ligne.id ? `/${ligne.id}` : ''}`, saisie);
      fenetre.close();
      annoncer(ENREGISTRE);
      await signaler(apres)();
    }, () => fenetre.close()));
  fenetre.showModal();
}

function confirmerSuppression(cle, ligne, nom, apres) {
  const fenetre = $('fenetre');
  fenetre.replaceChildren(
    creer('h2', { id: 'fenetre-titre' }, `Supprimer « ${nom} » ?`),
    creer('p', {}, `${config.sections[cle].suppression ?? ''} Cette action est définitive.`.trim()),
    creer('div', { class: 'formulaire__actions' },
      creer('button', { type: 'button', class: 'bouton bouton--secondaire', onclick: () => fenetre.close() }, 'Annuler'),
      creer('button', {
        type: 'button', class: 'bouton bouton--danger',
        onclick: signaler(async () => {
          fenetre.close();
          await api('DELETE', `contenu/${cle}/${ligne.id}`);
          annoncer('Supprimé.');
          await apres();
        }),
      }, 'Supprimer')));
  fenetre.showModal();
}

demarrer();
