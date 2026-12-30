// Base PostgreSQL embarquée, pour les essais sur ordinateur et les tests. Jamais utilisée en ligne.
import { PGlite } from '@electric-sql/pglite';

export async function baseLocale(dossier) {
  const db = await PGlite.create(dossier);
  const envelopper = (client) => ({
    requete: async (sql, valeurs = []) => (await client.query(sql, valeurs)).rows,
    script: (sql) => client.exec(sql),
  });
  return { ...envelopper(db), transaction: (fonction) => db.transaction((t) => fonction(envelopper(t))) };
}
