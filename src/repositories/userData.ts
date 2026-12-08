import "server-only";
import type { ObjectId } from "mongodb";
import { getDb } from "@/lib/db";
import { TERMS_VERSION } from "@/lib/legal";
import { MINISTRIES } from "@/data/ministries";
import type { PasswordResetDoc, PoliticianDoc, TeamDoc, UserDoc } from "@/lib/types";

const iso = (d?: Date) => (d ? d.toISOString() : null);

/**
 * Todos os dados pessoais que guardamos de uma pessoa (LGPD, art. 18: acesso e portabilidade).
 * Não inclui o hash da senha nem os hashes dos links de redefinição (são credenciais, não dados úteis).
 */
export async function buildUserExport(userId: ObjectId, siteOrigin: string) {
  const db = await getDb();
  const [user, team, suggestions, resets] = await Promise.all([
    db.collection<UserDoc>("users").findOne({ _id: userId }),
    db.collection<TeamDoc>("teams").findOne({ userId }),
    db.collection<PoliticianDoc>("politicians").find({ createdBy: userId }).sort({ createdAt: 1 }).toArray(),
    db.collection<PasswordResetDoc>("password_resets").find({ userId }).sort({ createdAt: 1 }).toArray(),
  ]);
  if (!user) return null;

  let escalacao: { ministerio: string; figura: { nome: string; partido: string | null; uf: string | null } }[] = [];
  if (team) {
    const ids = Object.values(team.picks);
    const pols = await db.collection<PoliticianDoc>("politicians").find({ _id: { $in: ids } }).toArray();
    const byId = new Map(pols.map((p) => [p._id.toHexString(), p]));
    escalacao = MINISTRIES.flatMap((m) => {
      const id = team.picks[m.slug];
      const p = id && byId.get(id.toHexString());
      return p ? [{ ministerio: m.name, figura: { nome: p.name, partido: p.party ?? null, uf: p.uf ?? null } }] : [];
    });
  }

  return {
    sobre: {
      site: siteOrigin,
      geradoEm: new Date().toISOString(),
      descricao:
        "Cópia dos dados pessoais guardados pelo Time de Ministros sobre você (LGPD, art. 18). " +
        "Não incluímos o hash da sua senha. Não guardamos histórico de acessos nem endereço IP: só a data do último acesso.",
      versaoVigenteDosTermos: TERMS_VERSION,
    },
    conta: {
      email: user.email,
      nome: user.name ?? null,
      criadaEm: iso(user.createdAt),
      atualizadaEm: iso(user.updatedAt),
      ultimoAcessoEm: iso(user.lastLoginAt),
      senhaAlteradaEm: iso(user.passwordChangedAt),
      sessoesEncerradasEm: iso(user.sessionsRevokedAt),
      termosAceitosEm: iso(user.termsAcceptedAt),
      versaoDosTermosAceita: user.termsVersion ?? null,
      historicoDeAceites: (user.termsAcceptances ?? []).map((a) => ({ versao: a.version, aceitoEm: iso(a.acceptedAt), por: a.via })),
      avisoDeAtualizacaoDosTermos: user.termsNotice
        ? { versao: user.termsNotice.version, enviadoEm: iso(user.termsNotice.sentAt), linkAbertoEm: iso(user.termsNotice.openedAt) }
        : null,
    },
    time: team
      ? {
          linkPublico: `${siteOrigin}/time/${team.shareId}`,
          criadoEm: iso(team.createdAt),
          atualizadoEm: iso(team.updatedAt),
          ministeriosEscalados: escalacao.length,
          escalacao,
        }
      : null,
    figurasQueVoceSugeriu: suggestions.map((p) => ({
      nome: p.name,
      partido: p.party ?? null,
      uf: p.uf ?? null,
      foto: p.photoUrl ?? null,
      sugeridaEm: iso(p.createdAt),
    })),
    pedidosDeRedefinicaoDeSenha: resets.map((r) => ({
      pedidoEm: iso(r.createdAt),
      expiraEm: iso(r.expiresAt),
      usadoEm: iso(r.usedAt),
    })),
  };
}
