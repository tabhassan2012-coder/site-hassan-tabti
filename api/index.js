// Point d'entrée unique sur Vercel : toute la logique est dans lib/.
import { traiter } from '../lib/routes.js';

export default { fetch: traiter };
