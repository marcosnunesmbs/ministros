import "./env";
import { getClient, getDb } from "../src/lib/db";
import { allParliamentarians, getParliamentarian, getParliamentStatus, searchParliament } from "../src/lib/parliament";
import { syncPoliticiansWithParliament } from "../src/repositories/parliamentSync";
import { acceptTerms, createUser, deleteUserCascade, findUserByEmail, getTermsStatus, getUserById, listUsersForAdmin, listUsersPendingTermsNotice, markTermsNoticeOpened, markTermsNoticeSent } from "../src/repositories/users";
import { buildUserExport } from "../src/repositories/userData";
import { TERMS_HISTORY, TERMS_VERSION, hasAcceptedCurrentTerms, termsChangesSince } from "../src/lib/legal";
import { signTermsToken, verifyTermsToken } from "../src/lib/termsToken";
import { signSessionToken } from "../src/lib/session";
import { ObjectId } from "mongodb";
import { MINISTRIES } from "../src/data/ministries";
import { createOrGetPolitician, searchPoliticians, updatePolitician, deletePolitician, mergePoliticians, listPoliticiansForAdmin, countMissingFields, countUsage, getPoliticianById, getPoliticianStats, topMinistryByPolitician, existingNormalizedNames } from "../src/repositories/politicians";
import { getOrCreateTeam, setPick, getRanking, getTeamByShareId, resolvePicks } from "../src/repositories/teams";
import { hashPassword, verifyPassword } from "../src/lib/auth";
import { normalizeName } from "../src/lib/normalize";
import { politicianInputSchema } from "../src/lib/validation";
import { PARTIES } from "../src/data/parties";
import seed from "../src/data/politicians.seed.json";

// Roda sempre num banco descartável, nunca no banco real configurado no .env.
const SMOKE_DB = `${process.env.MONGODB_DB || "timeministros"}_smoketest`;
process.env.MONGODB_DB = SMOKE_DB;

const assert = (c: unknown, m: string) => { if (!c) { console.error("FALHOU:", m); process.exitCode = 1; } else console.log("ok -", m); };

async function run() {
  const db = await getDb();
  await db.collection("politicians").insertMany(
    (seed as { name: string; party?: string; uf?: string }[]).map((p) => ({
      ...p, normalizedName: normalizeName(p.name), source: "seed", createdAt: new Date(),
    })),
  );
  const tag = Date.now();
  const u1 = await createUser(`a${tag}@test.dev`, await hashPassword("senha12345"));
  const u2 = await createUser(`b${tag}@test.dev`, await hashPassword("senha12345"));
  assert(u1 && u2, "cria usuários");
  assert((await createUser(`A${tag}@test.dev`, "x")) === null, "e-mail duplicado (case-insensitive) é rejeitado");
  const found = await findUserByEmail(`a${tag}@test.dev`);
  assert(found && await verifyPassword("senha12345", found.passwordHash), "verifica senha");
  assert(found && !(await verifyPassword("errada", found.passwordHash)), "rejeita senha errada");

  const had = (await searchPoliticians("alck"))[0];
  assert(had?.name === "Geraldo Alckmin", "busca por prefixo de palavra ('alck')");
  assert((await searchPoliticians("sonia"))[0]?.name === "Sônia Guajajara", "busca ignora acento");
  assert((await searchPoliticians("alckmin geraldo"))[0]?.name === "Geraldo Alckmin", "busca com palavras fora de ordem");
  assert((await searchPoliticians("", 50, "BA")).every((p) => p.uf === "BA") && (await searchPoliticians("", 50, "BA")).length > 0, "filtro por UF");
  assert((await existingNormalizedNames(["geraldo alckmin", "fulano inexistente"])).size === 1, "detecta nomes já no catálogo");

  const t1 = await getOrCreateTeam(u1!._id);
  const t1b = await getOrCreateTeam(u1!._id);
  assert(t1.shareId === t1b.shareId, "getOrCreateTeam é idempotente");

  assert((await setPick(u1!._id, "fazenda", had._id)).ok, "escala Alckmin na Fazenda");
  const dup = await setPick(u1!._id, "casa-civil", had._id);
  assert(!dup.ok, "mesma pessoa em dois ministérios é bloqueada");
  assert((await setPick(u1!._id, "fazenda", had._id)).ok, "re-escalar no mesmo ministério é permitido");

  const { politician: s1 } = await createOrGetPolitician({ name: `Zé Teste ${tag}`, photoUrl: "https://example.com/ze.jpg" }, u1!._id);
  const { politician: s2, created: c2 } = await createOrGetPolitician({ name: `ze   TESTE ${tag}` }, u2!._id);
  assert(s1._id.equals(s2._id) && !c2 && s1.source === "user" && s1.photoUrl === "https://example.com/ze.jpg", "sugestão com acento/caixa diferente não duplica");

  await setPick(u1!._id, "saude", s1._id);
  await setPick(u2!._id, "fazenda", had._id);
  await setPick(u2!._id, "saude", s1._id);
  await setPick(u2!._id, "saude", null);
  const t2 = await getOrCreateTeam(u2!._id);
  assert(!("saude" in t2.picks), "limpar remove a escolha");

  const pub = await getTeamByShareId(t1.shareId);
  const resolved = pub ? await resolvePicks(pub) : {};
  assert(resolved.fazenda?.name === "Geraldo Alckmin" && resolved.saude?._id.equals(s1._id), "página pública resolve escolhas");

  const r = await getRanking(3);
  const faz = r.byMinistry.find((m) => m.ministrySlug === "fazenda");
  assert(faz && faz.top[0].politician.name === "Geraldo Alckmin" && faz.top[0].count >= 2, "ranking agrega Fazenda");
  const st = await getPoliticianStats(had._id);
  assert(st.totalTeams >= 2 && st.byMinistry[0]?.slug === "fazenda" && st.teamCount >= st.totalTeams, "estatística da figura (modal)");
  assert((await topMinistryByPolitician([had._id])).get(had._id.toHexString())?.slug === "fazenda", "ministério mais escalado por figura (admin)");
  // LGPD: aceite, exportação e exclusão da própria conta.
  const u3 = await createUser(`c${tag}@test.dev`, await hashPassword("senha12345"), { termsVersion: TERMS_VERSION });
  assert(u3 && hasAcceptedCurrentTerms(u3) && u3.termsAcceptedAt, "cadastro grava o aceite dos termos");
  assert(!hasAcceptedCurrentTerms(u1!), "conta antiga fica com aceite pendente");
  await acceptTerms(u1!._id, TERMS_VERSION, "conta");
  assert(hasAcceptedCurrentTerms((await getUserById(u1!._id))!), "aceite posterior registrado");
  // Versões dos termos: aviso por e-mail e aceite pelo link.
  const prevVersion = TERMS_HISTORY[TERMS_HISTORY.length - 2]?.version ?? "2000-01-01";
  const u4 = await createUser(`d${tag}@test.dev`, await hashPassword("senha12345"), { termsVersion: prevVersion });
  assert(!hasAcceptedCurrentTerms(u4!), "aceite de versão anterior fica desatualizado");
  assert(termsChangesSince(prevVersion).at(-1)?.version === TERMS_VERSION && termsChangesSince(undefined).length === 1, "resumo do que mudou desde a versão aceita");
  const before = await getTermsStatus();
  assert(before.outdated >= 1 && before.pending >= 1, "status: conta desatualizada e não avisada");
  assert((await listUsersPendingTermsNotice(100)).some((u) => u._id.equals(u4!._id)), "conta entra na fila do aviso");
  assert((await listUsersForAdmin({ filter: "termos-desatualizados", query: `d${tag}` })).total === 1, "filtro admin: termos desatualizados");
  await markTermsNoticeSent(u4!._id, TERMS_VERSION);
  assert(!(await listUsersPendingTermsNotice(100)).some((u) => u._id.equals(u4!._id)), "avisada sai da fila (não recebe de novo)");
  assert((await getTermsStatus()).notified === before.notified + 1, "status conta avisados");
  const tok = await signTermsToken(u4!._id.toHexString(), TERMS_VERSION);
  const claim = await verifyTermsToken(tok);
  assert(claim?.userId === u4!._id.toHexString() && claim.version === TERMS_VERSION, "link do e-mail identifica conta e versão");
  assert(!(await verifyTermsToken(tok.slice(0, -2) + "xx")) && !(await verifyTermsToken(await signSessionToken({ userId: u4!._id.toHexString(), email: "x@y" }))), "link adulterado ou token de sessão não valem");
  await markTermsNoticeOpened(u4!._id, TERMS_VERSION);
  await acceptTerms(u4!._id, TERMS_VERSION, "email");
  const u4after = (await getUserById(u4!._id))!;
  assert(hasAcceptedCurrentTerms(u4after) && !!u4after.termsNotice?.openedAt, "aceite pelo link grava a versão e a abertura");
  assert(u4after.termsAcceptances?.map((a) => `${a.version}/${a.via}`).join(",") === `${prevVersion}/cadastro,${TERMS_VERSION}/email`, "histórico de aceites por versão");
  await deleteUserCascade(u4!._id);
  await setPick(u3!._id, "saude", had._id);
  const { politician: s3 } = await createOrGetPolitician({ name: `Sugestão LGPD ${tag}`, party: "PT" }, u3!._id);
  const exp = await buildUserExport(u3!._id, "https://exemplo.test");
  const expText = JSON.stringify(exp);
  assert(
    exp?.conta.email === `c${tag}@test.dev` && exp.time?.escalacao[0]?.figura.nome === "Geraldo Alckmin" &&
      exp.figurasQueVoceSugeriu.length === 1 && !expText.includes("passwordHash") && !expText.includes("$2"),
    "exportação traz conta, time e sugestões, sem senha",
  );
  await deleteUserCascade(u3!._id);
  const polAfter = await getPoliticianById(s3._id.toHexString());
  assert(!(await getUserById(u3!._id)) && polAfter && !polAfter.createdBy, "excluir conta apaga e anonimiza sugestões");
  assert(!(await (await getDb()).collection("teams").findOne({ userId: u3!._id })), "excluir conta apaga o time");

  console.log("times:", r.teamCount);

  // Dados abertos (rede): se a Câmara/Senado estiverem fora do ar, só avisa.
  const dir = await searchParliament("tabata");
  if (dir.unavailable.includes("camara")) console.log("pulado - Câmara indisponível");
  else {
    const tab = dir.items.find((p) => p.chamber === "camara");
    assert(tab && tab.party && tab.uf && tab.photoUrl?.startsWith("https://"), "Câmara: busca com partido, UF e foto");
    const imported = await createOrGetPolitician(
      { name: tab!.name, party: tab!.party, uf: tab!.uf, photoUrl: tab!.photoUrl, office: tab!.office, externalRef: tab!.ref },
      u1!._id,
    );
    assert(imported.created && imported.politician.externalRef === tab!.ref && imported.politician.office, "importa deputado com cargo e referência");
    assert((await getParliamentarian(tab!.ref))?.name === tab!.name && !(await getParliamentarian("camara:1")), "acha parlamentar pela referência");
  }
  const pt = await searchParliament("", undefined, 1000, "PT");
  if (!pt.unavailable.length) {
    assert(pt.items.length > 20 && pt.items.every((p) => p.party === "PT") && pt.items.some((p) => p.chamber === "senado"), "filtro por legenda (Câmara + Senado)");
    const ptSp = await searchParliament("", "SP", 1000, "PT");
    assert(ptSp.items.length > 0 && ptSp.items.every((p) => p.party === "PT" && p.uf === "SP"), "legenda + estado combinados");
  }
  assert((await searchPoliticians("", 50, "SP", "PT")).every((p) => p.party === "PT" && p.uf === "SP"), "catálogo: legenda + estado");
  const sen = await searchParliament("", "AP");
  if (sen.unavailable.includes("senado")) console.log("pulado - Senado indisponível");
  else assert(sen.items.filter((p) => p.chamber === "senado").length >= 3 && sen.items.every((p) => p.uf === "AP"), "Senado: filtro por UF");

  if (!dir.unavailable.includes("camara") && !sen.unavailable.includes("senado")) {
    // Cache no MongoDB: as listas ficam salvas e servem mesmo sem rede e com a memória vazia.
    const st = await getParliamentStatus();
    assert(st.every((c) => c.count > 50 && c.fetchedAt), "listas salvas no MongoDB");
    const mem = (globalThis as unknown as { __parliament: Record<string, { items: unknown[]; fetchedAt: number; failedAt?: number }> }).__parliament;
    for (const c of Object.values(mem)) { c.items = []; c.fetchedAt = 0; c.failedAt = undefined; }
    const realFetch = globalThis.fetch;
    globalThis.fetch = (async () => { throw new Error("sem rede (teste)"); }) as typeof fetch;
    try {
      const offline = await searchParliament("tabata");
      assert(offline.items.some((p) => p.ref === "camara:204534") && offline.unavailable.length === 0, "busca usa o cache do MongoDB sem rede");
    } finally {
      globalThis.fetch = realFetch;
    }

    // Atualização do catálogo pelo admin.
    const list = await allParliamentarians();
    const rand = list.find((p) => p.ref.startsWith("senado:") && p.normalizedName === "randolfe rodrigues");
    const pols = (await getDb()).collection("politicians");
    if (rand) {
      await pols.insertOne({ name: rand.name, normalizedName: rand.normalizedName, party: "PSOL", photoUrl: "https://example.com/r.jpg", source: "seed", createdAt: new Date() } as never);
    }
    const tabRef = "camara:204534";
    await pols.updateOne({ externalRef: tabRef }, { $set: { party: "PL", photoUrl: "https://www.camara.leg.br/antiga.jpg" }, $unset: { office: "" } });
    await pols.insertOne({ name: `Ex Deputado ${tag}`, normalizedName: `ex deputado ${tag}`, office: "Deputado(a) federal", externalRef: "camara:1", source: "user", createdAt: new Date() } as never);
    const rep = await syncPoliticiansWithParliament(list);
    const tabDoc = await pols.findOne({ externalRef: tabRef });
    assert(tabDoc?.party === "PSB" && tabDoc.office && tabDoc.photoUrl?.includes("204534"), "sincroniza partido, cargo e foto oficial");
    if (rand) {
      const r = await pols.findOne({ normalizedName: "randolfe rodrigues" });
      assert(r?.externalRef === rand.ref && r.party === rand.party && r.photoUrl === "https://example.com/r.jpg", "liga pelo nome e preserva foto manual");
    }
    assert(!(await pols.findOne({ externalRef: "camara:1" }))?.office && rep.leftOffice >= 1, "remove cargo de quem saiu");
    assert(rep.updated >= 1 && (!rand || rep.linked >= 1), "relatório da sincronização");
  }

  // partidos: só a lista do TSE, gravando a sigla oficial
  const pp = (party: string) => politicianInputSchema.safeParse({ name: "Fulano de Tal", party });
  assert(PARTIES.length === 30, "lista do TSE tem 30 partidos");
  const uniao = pp("uniao");
  assert(uniao.success && uniao.data.party === "UNIÃO", "'uniao' vira a sigla oficial UNIÃO");
  const pcdob = pp("Partido Comunista do Brasil");
  assert(pcdob.success && pcdob.data.party === "PCdoB", "nome completo vira a sigla (PCdoB)");
  assert(!pp("PTB").success, "partido fora da lista (PTB, extinto) é rejeitado");
  const none = pp("");
  assert(none.success && none.data.party === undefined, "sem partido é permitido");

  // admin: editar e excluir
  const { politician: adm } = await createOrGetPolitician({ name: `Admin Teste ${tag}`, party: "XX" }, u1!._id, "admin");
  assert(adm.source === "admin", "admin cadastra com origem 'admin'");
  const up = await updatePolitician(adm._id, { name: `Admin Editado ${tag}`, photoUrl: "https://example.com/a.png" });
  const edited = await getPoliticianById(adm._id.toHexString());
  assert(up.ok && edited?.name === `Admin Editado ${tag}` && edited.photoUrl && !edited.party, "admin edita nome/foto e limpa partido");
  const clash = await updatePolitician(adm._id, { name: "geraldo alckmin" });
  assert(!clash.ok, "edição com nome já existente é rejeitada");
  assert((await countUsage([s1._id])).get(s1._id.toHexString()) === 1, "conta em quantos times a pessoa está");
  const del = await deletePolitician(s1._id);
  const t1after = await getOrCreateTeam(u1!._id);
  assert(del.deleted && del.teamsAffected === 1 && !("saude" in t1after.picks) && "fazenda" in t1after.picks, "excluir remove dos times e preserva outras escolhas");
  await deletePolitician(adm._id);

  // admin: mesclar duplicatas
  const order = new Map(MINISTRIES.map((m, i) => [m.slug, i]));
  const [m1, m2, m3] = MINISTRIES.map((m) => m.slug);
  const mk = async (name: string, extra: Record<string, string> = {}) =>
    (await createOrGetPolitician({ name: `${name} ${tag}`, ...extra }, u1!._id, "user")).politician;
  const keep = await mk("Fulano Unificado", { party: "PT" });
  const dupA = await mk("Fulano Dup A", { uf: "SP", photoUrl: "https://example.com/f.png" });
  const dupB = await mk("Fulano Dup B");
  const other = await mk("Outra Pessoa Merge");
  const [ua, ub, uc] = [new ObjectId(), new ObjectId(), new ObjectId()];
  await setPick(ua, m1, dupA._id); // só a duplicata: vira a unificada no mesmo ministério
  await setPick(ua, m2, other._id);
  await setPick(ub, m1, keep._id); // já tinha a unificada: a duplicata sai
  await setPick(ub, m2, dupB._id);
  await setPick(uc, m3, dupB._id); // duas duplicatas: fica a do primeiro ministério
  await setPick(uc, m2, dupA._id);
  const merge = await mergePoliticians(keep._id, [dupA._id, dupB._id], order);
  assert(merge.ok && merge.report.merged === 2 && merge.report.teamsUpdated === 3 && merge.report.picksDropped === 2, "mescla: relatório (2 figuras, 3 times, 2 repetidas)");
  const [ta, tb, tc] = await Promise.all([ua, ub, uc].map((u) => getOrCreateTeam(u)));
  assert(ta.picks[m1]?.equals(keep._id) && ta.picks[m2]?.equals(other._id), "mescla: duplicata vira a unificada e outras escolhas ficam");
  assert(tb.picks[m1]?.equals(keep._id) && !(m2 in tb.picks), "mescla: time que já tinha a unificada perde a duplicata");
  assert(tc.picks[m2]?.equals(keep._id) && !(m3 in tc.picks), "mescla: com duas duplicatas fica a do primeiro ministério");
  const unified = await getPoliticianById(keep._id.toHexString());
  assert(unified?.party === "PT" && unified.uf === "SP" && unified.photoUrl === "https://example.com/f.png", "mescla: unificada herda só o que faltava");
  assert(!(await getPoliticianById(dupA._id.toHexString())) && !(await getPoliticianById(dupB._id.toHexString())), "mescla: duplicatas excluídas");
  assert((await searchPoliticians(`dup b ${tag}`)).some((p) => p._id.equals(keep._id)), "mescla: nome antigo encontra a unificada na busca");
  const again = await createOrGetPolitician({ name: `Fulano Dup A ${tag}` }, u1!._id, "user");
  assert(!again.created && again.politician._id.equals(keep._id), "mescla: sugerir o nome antigo cai na unificada");
  const self = await mergePoliticians(keep._id, [keep._id], order);
  assert(!self.ok, "mescla: não mescla a figura nela mesma");
  const list = (missing: "photoUrl" | "party" | "uf") => listPoliticiansForAdmin({ query: tag.toString(), missing });
  const [noPhoto, noParty, noUf] = await Promise.all([list("photoUrl"), list("party"), list("uf")]);
  const has = (r: { items: { _id: ObjectId }[] }, p: { _id: ObjectId }) => r.items.some((i) => i._id.equals(p._id));
  assert(has(noPhoto, other) && !has(noPhoto, keep), "filtro: sem foto");
  assert(has(noParty, other) && !has(noParty, keep), "filtro: sem partido");
  assert(has(noUf, other) && !has(noUf, keep), "filtro: sem estado");
  const counts = await countMissingFields();
  assert(counts.photoUrl >= 1 && counts.party >= 1 && counts.uf >= 1, "filtro: contagem de dados faltando");
  for (const p of [keep, other]) await deletePolitician(p._id);
}

(async () => {
  console.log(`banco de teste: ${SMOKE_DB}`);
  try {
    await run();
  } catch (err) {
    console.error(err);
    process.exitCode = 1;
  } finally {
    await (await getDb()).dropDatabase();
    await (await getClient()).close();
  }
})();
