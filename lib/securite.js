// Connexion à l'administration : mot de passe, sessions et limite de tentatives.
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { ErreurHttp } from './base.js';

const DUREE_SESSION_H = 8;
const MAX_ECHECS = 8; // par adresse IP et par quart d'heure
export const LONGUEUR_MIN = 10;

const sha = (texte) => createHash('sha256').update(texte).digest('hex');
const hacher = async (mdp, sel) => (await promisify(scrypt)(mdp, sel, 64)).toString('hex');
const egaux = (a, b) => timingSafeEqual(Buffer.from(sha(a)), Buffer.from(sha(b)));

function motDePasseEnv() {
  const mdp = process.env.ADMIN_PASSWORD ?? '';
  if (mdp.length < LONGUEUR_MIN) {
    throw new ErreurHttp(503, `L'administration n'est pas configurée : la variable ADMIN_PASSWORD doit contenir au moins ${LONGUEUR_MIN} caractères.`);
  }
  return mdp;
}

/**
 * Le mot de passe choisi dans l'administration remplace ADMIN_PASSWORD.
 * Si l'on change ensuite ADMIN_PASSWORD, c'est elle qui s'applique à nouveau :
 * c'est la solution en cas d'oubli.
 */
async function verifier(base, mdp) {
  const env = motDePasseEnv();
  const [acces] = await base.requete('SELECT * FROM acces WHERE id = 1');
  if (acces && egaux(acces.empreinte_env, await hacher(env, acces.sel))) {
    return egaux(await hacher(mdp, acces.sel), acces.empreinte);
  }
  return egaux(mdp, env);
}

const cookie = (requete, valeur, duree) => {
  const local = ['localhost', '127.0.0.1'].includes(new URL(requete.url).hostname);
  return `session=${valeur}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${duree}${local ? '' : '; Secure'}`;
};
const jetonDe = (requete) => /(?:^|;\s*)session=([a-f0-9]{64})/.exec(requete.headers.get('cookie') ?? '')?.[1];

async function creerSession(base, requete) {
  const jeton = randomBytes(32).toString('hex');
  await base.requete(`INSERT INTO sessions (jeton, expire_le) VALUES ($1, now() + interval '${DUREE_SESSION_H} hours')`, [sha(jeton)]);
  return cookie(requete, jeton, DUREE_SESSION_H * 3600);
}

export async function connecter(base, requete, mdp) {
  const ip = (requete.headers.get('x-forwarded-for') ?? 'local').split(',')[0].trim().slice(0, 64);
  motDePasseEnv();
  await base.requete("DELETE FROM tentatives WHERE le < now() - interval '15 minutes'");
  await base.requete('DELETE FROM sessions WHERE expire_le < now()');
  // L'essai est compté avant la vérification, pour que des requêtes simultanées ne contournent pas la limite.
  await base.requete('INSERT INTO tentatives (ip) VALUES ($1)', [ip]);
  const [{ n }] = await base.requete('SELECT count(*)::int AS n FROM tentatives WHERE ip = $1', [ip]);
  if (n > MAX_ECHECS) throw new ErreurHttp(429, 'Trop de tentatives. Réessayez dans 15 minutes.');
  if (typeof mdp !== 'string' || mdp.length > 200 || !(await verifier(base, mdp))) {
    throw new ErreurHttp(401, 'Mot de passe incorrect.');
  }
  await base.requete('DELETE FROM tentatives WHERE ip = $1', [ip]);
  return creerSession(base, requete);
}

export async function deconnecter(base, requete) {
  await base.requete('DELETE FROM sessions WHERE jeton = $1', [sha(jetonDe(requete) ?? '')]);
  return cookie(requete, '', 0);
}

export async function sessionValide(base, requete) {
  const jeton = jetonDe(requete);
  return Boolean(jeton && (await base.requete('SELECT 1 FROM sessions WHERE jeton = $1 AND expire_le > now()', [sha(jeton)])).length);
}

export async function exigerSession(base, requete) {
  if (!(await sessionValide(base, requete))) throw new ErreurHttp(401, 'Votre session a expiré. Reconnectez-vous.');
}

export async function changerMotDePasse(base, requete, { actuel, nouveau }) {
  if (typeof actuel !== 'string' || !(await verifier(base, actuel))) throw new ErreurHttp(400, 'Le mot de passe actuel est incorrect.', 'actuel');
  if (typeof nouveau !== 'string' || nouveau.length < LONGUEUR_MIN || nouveau.length > 200) {
    throw new ErreurHttp(400, `Le nouveau mot de passe doit contenir au moins ${LONGUEUR_MIN} caractères.`, 'nouveau');
  }
  const sel = randomBytes(16).toString('hex');
  const valeurs = [sel, await hacher(nouveau, sel), await hacher(motDePasseEnv(), sel)];
  await base.requete(`INSERT INTO acces (id, sel, empreinte, empreinte_env) VALUES (1, $1, $2, $3)
    ON CONFLICT (id) DO UPDATE SET sel = $1, empreinte = $2, empreinte_env = $3`, valeurs);
  await base.requete('DELETE FROM sessions'); // déconnecte les autres appareils
  return creerSession(base, requete);
}

/** Refuse les modifications demandées depuis un autre site. */
export function exigerMemeOrigine(requete) {
  const origine = requete.headers.get('origin');
  const hote = requete.headers.get('x-forwarded-host') ?? requete.headers.get('host') ?? new URL(requete.url).host;
  if (origine && new URL(origine).host !== hote) throw new ErreurHttp(403, 'Requête refusée.');
}
