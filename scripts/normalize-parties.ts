// Ajusta o partido das figuras políticas já cadastradas para a sigla oficial do TSE
// (ex.: "União" → "UNIÃO", "Republicanos" → "REPUBLICANOS").
// Valores que não correspondem a nenhum partido da lista são apenas listados, não alterados.
// Uso: npm run parties:normalize
import "./env";
import { getClient, getDb } from "../src/lib/db";
import { findParty } from "../src/data/parties";

async function main() {
  const col = (await getDb()).collection<{ name: string; party?: string }>("politicians");
  const docs = await col.find({ party: { $exists: true, $ne: "" } }, { projection: { name: 1, party: 1 } }).toArray();

  let fixed = 0;
  const unknown: string[] = [];
  for (const d of docs) {
    const party = findParty(d.party);
    if (!party) unknown.push(`${d.name} (${d.party})`);
    else if (party.sigla !== d.party) {
      await col.updateOne({ _id: d._id }, { $set: { party: party.sigla } });
      fixed++;
    }
  }

  console.log(`${docs.length} com partido · ${fixed} ajustados para a sigla oficial · ${unknown.length} fora da lista do TSE`);
  if (unknown.length) console.log("Revise no /admin:\n  " + unknown.join("\n  "));
  await (await getClient()).close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
