/* Construit le contenu des pages à partir des données de la base, fournies par /api/contenu. */
(() => {
  const { SITE, COURS, PUBLICATIONS, CV } = window;
  if (!SITE) {
    document.getElementById('contenu').innerHTML =
      '<p class="conteneur section">Le site est momentanément indisponible. Réessayez dans un instant.</p>';
    return;
  }

  const TYPES_SUPPORT = {
    diaporama: 'Diaporama', cours: 'Cours (PDF)', td: 'TD', td_corrige: 'Corrigé de TD',
    tp: 'TP', tp_corrige: 'Corrigé de TP', autre: 'Document',
  };
  const TYPES_PUBLICATION = {
    article: 'Article de revue', conference: 'Conférence', chapitre: "Chapitre d'ouvrage",
    these: 'Thèse', autre: 'Autre',
  };
  const ICONES = {
    scholar: '<path d="M12 3 1 9l11 6 9-4.9V17h2V9L12 3Zm-6 9.2V16c0 1.7 2.7 3 6 3s6-1.3 6-3v-3.8l-6 3.3-6-3.3Z"/>',
    orcid: '<circle cx="12" cy="12" r="10"/><path d="M8 10v7M8 7v.01M11 10h2.5a3.5 3.5 0 0 1 0 7H11v-7Z" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/>',
    scopus: '<path d="M4 4h16v16H4z" opacity=".15"/><path d="M15.5 8.5c-.8-.9-2-1.5-3.4-1.5-2 0-3.4 1.1-3.4 2.6 0 3.4 6.9 1.9 6.9 5.1 0 1.6-1.5 2.8-3.6 2.8-1.6 0-3-.6-3.9-1.7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    linkedin: '<path d="M4 9h3v11H4zM5.5 3.5a1.75 1.75 0 1 1 0 3.5 1.75 1.75 0 0 1 0-3.5ZM10 9h2.9v1.5c.5-.9 1.7-1.8 3.4-1.8 3.2 0 3.7 2 3.7 4.7V20h-3v-5.8c0-1.4 0-3.1-1.9-3.1s-2.1 1.4-2.1 3V20h-3z"/>',
    document: '<path d="M6 2h9l5 5v15H6z" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M14 2v6h6" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  };

  /* Outils */
  const e = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const liste = (tableau, gabarit) => (tableau ?? []).map(gabarit).join('');
  const icone = (nom) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONES[nom] ?? ICONES.document}</svg>`;
  const externe = (url, texte, classe = '') =>
    `<a${classe && ` class="${classe}"`} href="${e(url)}" target="_blank" rel="noopener">${texte}</a>`;
  const puces = (t) => (t?.length ? `<ul>${liste(t, (d) => `<li>${e(d)}</li>`)}</ul>` : '');
  /* Remplit l'élément s'il existe sur la page courante. */
  const remplir = (id, html) => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = html();
  };

  /* Publications */
  const publications = [...PUBLICATIONS].sort((a, b) => b.annee - a.annee);

  const citation = (p) => {
    const parts = [`${(p.auteurs ?? []).join(', ')} (${p.annee ?? 's.d.'}).`, `« ${p.titre} ».`];
    if (p.lieu) {
      let detail = p.lieu;
      if (p.type === 'these') detail = `Thèse de doctorat, ${p.lieu}`;
      if (p.type === 'conference') detail = `In : ${p.lieu}${p.ville ? `, ${p.ville}` : ''}`;
      if (p.volume) detail += `, ${p.volume}`;
      if (p.numero) detail += `, n° ${p.numero}`;
      if (p.pages) detail += `, p. ${p.pages}`;
      parts.push(`${detail}.`);
    }
    return parts.join(' ');
  };

  const bibtex = (p) => {
    const [type, champLieu] = {
      article: ['article', 'journal'],
      conference: ['inproceedings', 'booktitle'],
      chapitre: ['incollection', 'booktitle'],
      these: ['phdthesis', 'school'],
    }[p.type] ?? ['misc', 'howpublished'];
    const champs = [
      ['author', (p.auteurs ?? []).join(' and ')], ['title', p.titre], [champLieu, p.lieu],
      ['address', p.ville], ['year', p.annee], ['volume', p.volume], ['number', p.numero],
      ['pages', p.pages], ['doi', p.doi], ['url', p.url],
    ].filter(([, v]) => v).map(([cle, v]) => `  ${cle.padEnd(9)} = {${v}}`);
    return `@${type}{${p.id},\n${champs.join(',\n')}\n}`;
  };

  const badge = (p) => `<span class="badge badge--${e(p.type)}">${e(TYPES_PUBLICATION[p.type] ?? p.type)}</span>`;

  /* Éléments communs */
  document.querySelectorAll('[data-site]').forEach((el) => {
    el.textContent = SITE[el.dataset.site];
  });
  remplir('pied-annee', () => new Date().getFullYear());
  remplir('pied-liens', () => liste(SITE.liens.filter((l) => l.url), (l) => externe(l.url, e(l.nom))));

  /* Accueil */
  remplir('statuts', () => liste(SITE.statut, (s) =>
    `<li><strong>${e(s.intitule)}</strong><span>${e(s.detail)}</span></li>`));
  remplir('photo', () => (SITE.photo
    ? `<img class="photo" src="${e(SITE.photo)}" alt="Photo de ${e(SITE.nom)}" width="160" height="160">`
    : '<div class="photo photo--initiales" aria-hidden="true">HT</div>'));
  remplir('liens-pro', () => liste(SITE.liens, (l) => {
    const contenu = `${icone(l.icone)} ${e(l.nom)}`;
    return `<li>${l.url ? externe(l.url, contenu)
      : `<span class="lien-inactif" title="Profil bientôt disponible">${contenu}</span>`}</li>`;
  }));
  remplir('biographie', () => liste(SITE.biographie, (p) => `<p>${e(p)}</p>`));
  remplir('domaines-recherche', () => liste(SITE.domaines_recherche, (d) => `<li>${e(d)}</li>`));
  remplir('domaines-enseignement', () => liste(SITE.domaines_enseignement, (d) => `<li>${e(d)}</li>`));
  remplir('dernieres-pubs', () => liste(publications.slice(0, 3), (p) => `<li>${badge(p)}<p>${e(citation(p))}</p></li>`));
  const recentes = document.getElementById('section-recentes');
  if (recentes) recentes.hidden = !publications.length;

  /* Enseignement */
  remplir('sommaire', () => (COURS.length > 1
    ? liste(COURS, (n, i) => `<a href="#niveau-${i}">${e(n.niveau)}</a>`) : ''));
  const support = (s) => `
    <li data-support="${e(s.type)}">
      <span class="pastille pastille--${e(s.type)}">${e(TYPES_SUPPORT[s.type] ?? 'Document')}</span>
      ${s.fichier ? externe(s.fichier, e(s.titre))
        : `<span>${e(s.titre)} <em class="bientot">${s.desactive ? 'téléchargement désactivé' : 'bientôt disponible'}</em></span>`}
    </li>`;
  const matiere = (m) => `
    <details class="matiere" open>
      <summary>
        <span class="matiere__titre">${e(m.titre)}</span>
        <span class="matiere__compte">${m.supports.length} support${m.supports.length > 1 ? 's' : ''}</span>
      </summary>
      ${m.description ? `<p class="discret">${e(m.description)}</p>` : ''}
      <ul class="supports">${liste(m.supports, support)}</ul>
    </details>`;
  remplir('niveaux', () => liste(COURS, (n, i) => `
    <div class="niveau" id="niveau-${i}">
      <h2>${e(n.niveau)}</h2>
      ${n.description ? `<p class="discret">${e(n.description)}</p>` : ''}
      <div class="grille-matieres">${liste(n.matieres, matiere)}</div>
    </div>`));

  /* Publications */
  const uniques = (cle) => [...new Set(publications.map((p) => p[cle]))];
  remplir('filtre-annee', () => '<option value="">Toutes</option>'
    + liste(uniques('annee'), (a) => `<option value="${e(a)}">${e(a)}</option>`));
  remplir('filtre-type', () => '<option value="">Tous</option>'
    + liste(uniques('type'), (t) => `<option value="${e(t)}">${e(TYPES_PUBLICATION[t] ?? t)}</option>`));
  remplir('liste-publications', () => liste(publications, (p) => {
    const petit = 'bouton bouton--petit';
    const lien = p.doi ? externe(`https://doi.org/${p.doi}`, 'DOI', `${petit} bouton--secondaire`)
      : p.url ? externe(p.url, 'Lien', `${petit} bouton--secondaire`) : '';
    const recherche = [p.titre, ...(p.auteurs ?? []), p.lieu ?? ''].join(' ').toLowerCase();
    const bib = bibtex(p);
    return `
    <li class="publication" data-annee="${e(p.annee)}" data-type="${e(p.type)}" data-texte="${e(recherche)}">
      <div class="publication__annee">${e(p.annee)}</div>
      <div class="publication__corps">
        ${badge(p)}
        <h2 class="publication__titre">${e(p.titre)}</h2>
        <p class="publication__auteurs">${e((p.auteurs ?? []).join(', '))}</p>
        ${p.lieu ? `<p class="publication__lieu">${e(citation(p))}</p>` : ''}
        ${p.resume ? `<details class="resume"><summary>Résumé</summary><p>${e(p.resume)}</p></details>` : ''}
        <div class="publication__actions">
          ${p.pdf ? externe(p.pdf, 'PDF', petit) : ''}
          ${lien}
          <button type="button" class="${petit} bouton--secondaire" data-bibtex-toggle aria-expanded="false">BibTeX</button>
          <a class="${petit} bouton--lien" download="${e(p.id)}.bib" href="data:application/x-bibtex;charset=utf-8,${encodeURIComponent(bib)}">Télécharger .bib</a>
        </div>
        <div class="bibtex" hidden>
          <pre><code>${e(bib)}</code></pre>
          <button type="button" class="${petit}" data-copier>Copier</button>
        </div>
      </div>
    </li>`;
  }));

  /* CV */
  const chronologie = (items, cle) => liste(items, (i) => `
    <li>
      <span class="chronologie__date">${e(i.periode)}</span>
      <h3>${e(i[cle])}</h3>
      <p class="discret">${e(i.lieu)}</p>
      ${puces(i.details)}
    </li>`);
  const { competences } = CV;
  remplir('cv-resume', () => e(CV.resume));
  remplir('liste-experience', () => chronologie(CV.experience, 'poste'));
  // Rubriques facultatives : l'onglet n'apparaît que si la rubrique contient au moins un élément.
  const facultatives = [['vacations', 'Enseignement et vacations'], ['examens', 'Activités liées aux examens nationaux']]
    .filter(([cle]) => CV[cle].length);
  for (const [cle] of facultatives) {
    remplir(`liste-${cle}`, () => chronologie(CV[cle], 'intitule'));
    const onglet = document.getElementById(`onglet-${cle}`);
    if (onglet) onglet.hidden = false;
  }
  remplir('liste-formation', () => chronologie(CV.formation, 'diplome'));
  remplir('liste-competences', () => liste(competences, ([groupe, l]) =>
    `<div class="carte"><h3>${e(groupe)}</h3><ul class="etiquettes">${liste(l, (c) => `<li>${e(c)}</li>`)}</ul></div>`));
  remplir('liste-langues', () => liste(CV.langues, (l) => `<tr><td>${e(l.langue)}</td><td>${e(l.niveau)}</td></tr>`));

  /* CV : version A4, visible seulement à l'impression / enregistrement en PDF */
  const lignes = (items, cle) => `<table>${liste(items, (i) => `
    <tr><td class="date">${e(i.periode)}</td><td><strong>${e(i[cle])}</strong>${i.lieu ? ` - <span class="lieu">${e(i.lieu)}</span>` : ''}${puces(i.details)}</td></tr>`)}</table>`;
  remplir('cv-impression', () => `
    <h1>${e(SITE.nom)}</h1>
    <p class="titre">${e(SITE.titre)} - ${e(SITE.sous_titre)}</p>
    <p class="coord">${e([SITE.contact.institution, SITE.contact.email, location.host].filter(Boolean).join(' · '))}</p>
    <p>${e(CV.resume)}</p>
    <h2>Expérience professionnelle</h2>${lignes(CV.experience, 'poste')}
    ${liste(facultatives, ([cle, titre]) => `<h2>${titre}</h2>${lignes(CV[cle], 'intitule')}`)}
    <h2>Formation</h2>${lignes(CV.formation, 'diplome')}
    <h2>Compétences</h2><table>${liste(competences, ([g, l]) => `<tr><td class="date">${e(g)}</td><td>${e(l.join(' · '))}</td></tr>`)}</table>
    <h2>Langues</h2><p>${e(CV.langues.map((l) => `${l.langue} (${l.niveau})`).join(' · '))}</p>
    ${publications.length ? `<h2>Publications</h2>${liste(publications, (p) => `<p class="pub">${e(citation(p))}</p>`)}` : ''}`);
  const boutonCv = document.getElementById('cv-pdf');
  if (boutonCv) {
    boutonCv.hidden = !CV.telechargeable;
    boutonCv.addEventListener('click', () => window.print());
  }
  if (document.getElementById('cv-impression')) {
    // Le titre de la page sert de nom de fichier au PDF.
    const titre = document.title;
    const nom = SITE.nom.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    window.addEventListener('beforeprint', () => { document.title = `CV-${nom}`; });
    window.addEventListener('afterprint', () => { document.title = titre; });
  }

  /* Contact */
  const c = SITE.contact;
  remplir('contact-email', () => (c.email
    ? `<p><a href="mailto:${e(c.email)}">${e(c.email)}</a></p>`
    : '<p class="discret">[Adresse e-mail professionnelle à renseigner]</p>'));
  remplir('contact-institution', () => `
    <p><strong>${e(c.institution)}</strong><br>${e(c.departement)}</p>
    <p>Bureau : ${e(c.bureau)}<br>${e(c.adresse)}</p>
    <p class="discret">Permanences : ${e(c.horaires)}</p>`);
  const formulaire = document.getElementById('form-contact');
  if (formulaire) {
    formulaire.dataset.email = c.email ?? '';
    formulaire.querySelector('[type="submit"]').disabled = !c.email;
  }
})();
