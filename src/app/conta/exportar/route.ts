import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/currentUser";
import { getSiteUrl } from "@/lib/siteUrl";
import { rateLimit } from "@/lib/rateLimit";
import { buildUserExport } from "@/repositories/userData";

export const dynamic = "force-dynamic";

/** Baixa um JSON com os dados pessoais da conta logada (LGPD: acesso e portabilidade). */
export async function GET() {
  const { user } = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Faça login para exportar seus dados." }, { status: 401 });
  if (!rateLimit(`export:${user.id.toHexString()}`, 10, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Muitas exportações seguidas. Tente mais tarde." }, { status: 429 });
  }

  const data = await buildUserExport(user.id, (await getSiteUrl()).origin);
  if (!data) return NextResponse.json({ error: "Conta não encontrada." }, { status: 404 });

  const date = new Date().toISOString().slice(0, 10);
  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="time-de-ministros-meus-dados-${date}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
