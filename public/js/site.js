document.addEventListener('DOMContentLoaded', () => {
  // Menu mobile
  const menu = document.querySelector('.menu-bouton');
  const nav = document.getElementById('navigation');
  if (menu && nav) {
    menu.addEventListener('click', () => {
      const ouvert = nav.classList.toggle('ouverte');
      menu.setAttribute('aria-expanded', String(ouvert));
    });
  }

  // Enseignement : filtre par type de support
  const filtres = document.querySelectorAll('[data-filtre-support]');
  filtres.forEach((bouton) => {
    bouton.addEventListener('click', () => {
      filtres.forEach((b) => b.classList.toggle('actif', b === bouton));
      const choix = bouton.dataset.filtreSupport;
      document.querySelectorAll('[data-support]').forEach((li) => {
        const type = li.dataset.support;
        const visible = choix === 'tous'
          || (choix === 'corrige' ? type.endsWith('_corrige') : type === choix);
        li.hidden = !visible;
      });
    });
  });

  // Publications : filtres année / type / texte
  const annee = document.getElementById('filtre-annee');
  const type = document.getElementById('filtre-type');
  const texte = document.getElementById('filtre-texte');
  if (annee && type && texte) {
    const params = new URLSearchParams(location.search);
    if (params.get('annee')) annee.value = params.get('annee');
    if (params.get('type')) type.value = params.get('type');

    const appliquer = () => {
      const q = texte.value.trim().toLowerCase();
      let n = 0;
      document.querySelectorAll('.publication').forEach((p) => {
        const ok = (!annee.value || p.dataset.annee === annee.value)
          && (!type.value || p.dataset.type === type.value)
          && (!q || p.dataset.texte.includes(q));
        p.hidden = !ok;
        if (ok) n++;
      });
      document.getElementById('nb-pubs').textContent = n;
      document.getElementById('aucune-pub').hidden = n > 0;
    };
    [annee, type].forEach((el) => el.addEventListener('change', appliquer));
    texte.addEventListener('input', appliquer);
    appliquer();
  }

  // BibTeX : afficher et copier
  document.querySelectorAll('[data-bibtex-toggle]').forEach((bouton) => {
    bouton.addEventListener('click', () => {
      const bloc = bouton.closest('.publication__corps').querySelector('.bibtex');
      bloc.hidden = !bloc.hidden;
      bouton.setAttribute('aria-expanded', String(!bloc.hidden));
    });
  });
  document.querySelectorAll('[data-copier]').forEach((bouton) => {
    bouton.addEventListener('click', async () => {
      const code = bouton.parentElement.querySelector('code').textContent;
      try {
        await navigator.clipboard.writeText(code);
        bouton.textContent = 'Copié ✓';
      } catch {
        bouton.textContent = 'Sélectionnez le texte';
      }
      setTimeout(() => { bouton.textContent = 'Copier'; }, 2000);
    });
  });

  // CV : onglets accessibles
  const onglets = [...document.querySelectorAll('[role="tab"]:not([hidden])')];
  const activer = (onglet) => {
    onglets.forEach((o) => {
      const actif = o === onglet;
      o.setAttribute('aria-selected', String(actif));
      o.tabIndex = actif ? 0 : -1;
      document.getElementById(o.getAttribute('aria-controls')).hidden = !actif;
    });
    onglet.focus();
  };
  onglets.forEach((onglet, i) => {
    onglet.addEventListener('click', () => activer(onglet));
    onglet.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') activer(onglets[(i + 1) % onglets.length]);
      if (e.key === 'ArrowLeft') activer(onglets[(i - 1 + onglets.length) % onglets.length]);
    });
  });

  // Contact : préparer un e-mail
  const form = document.getElementById('form-contact');
  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const donnees = new FormData(form);
      const sujet = `${donnees.get('objet')} - ${donnees.get('nom')}`;
      const corps = `${donnees.get('message')}\n\n${donnees.get('nom')}`;
      location.href = `mailto:${form.dataset.email}?subject=${encodeURIComponent(sujet)}&body=${encodeURIComponent(corps)}`;
    });
  }
});
