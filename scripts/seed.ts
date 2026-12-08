// Popula o catálogo de figuras políticas e cria os índices.
// Uso: npm run seed  (usa o .env se existir; senão, as variáveis de ambiente)
import "./env";
import { getClient, getDb } from "../src/lib/db";
import { cleanDisplayName, normalizeName } from "../src/lib/normalize";
import seed from "../src/data/politicians.seed.json";
import { findParty } from "../src/data/parties";

interface SeedEntry {
  name: string;
  party?: string;
  uf?: string;
  photoUrl?: string;
}

async function main() {
  const db = await getDb(); // getDb() já garante os índices
  const col = db.collection("politicians");
  const now = new Date();

  // Todo partido do seed precisa estar na lista do TSE (src/data/parties.ts).
  const invalid = (seed as SeedEntry[]).filter((p) => p.party && !findParty(p.party));
  if (invalid.length) {
    throw new Error(
      `Partidos fora da lista do TSE no seed: ${invalid.map((p) => `${p.name} (${p.party})`).join(", ")}`,
    );
  }

  // Nomes que o admin já mesclou em outra figura (guardados em `aliases`) não voltam a ser criados.
  const merged = new Set(
    (await col.find({ aliases: { $exists: true } }, { projection: { aliases: 1 } }).toArray()).flatMap(
      (d) => (d.aliases as string[] | undefined) ?? [],
    ),
  );
  const entries = (seed as SeedEntry[]).filter((p) => !merged.has(normalizeName(p.name)));

  const ops = entries.map((p) => {
    const set: Record<string, unknown> = { name: cleanDisplayName(p.name), source: "seed" };
    if (p.party) set.party = findParty(p.party)!.sigla;
    if (p.uf) set.uf = p.uf;
    if (p.photoUrl) set.photoUrl = p.photoUrl;
    return {
      updateOne: {
        filter: { normalizedName: normalizeName(p.name) },
        update: { $set: set, $setOnInsert: { createdAt: now } },
        upsert: true,
      },
    };
  });

  const result = await col.bulkWrite(ops);
  console.log(
    `Seed concluído: ${result.upsertedCount} inseridos, ${result.modifiedCount} atualizados (${ops.length} no total).`,
  );
  await (await getClient()).close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
