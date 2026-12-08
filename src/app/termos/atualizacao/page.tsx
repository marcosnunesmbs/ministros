import type { Metadata } from "next";
import Link from "next/link";
import { ObjectId } from "mongodb";
import { pageMetadata } from "@/lib/seo";
import { CURRENT_TERMS, TERMS_VERSION, termsChangesSince } from "@/lib/legal";
import { verifyTermsToken } from "@/lib/termsToken";
import { getUserById, markTermsNoticeOpened } from "@/repositories/users";
import { AcceptTermsForm } from "@/components/account/AcceptTermsForm";
import { TermsChanges } from "@/components/account/TermsChanges";

export const metadata: Metadata = pageMetadata({
  title: "Atualização dos termos",
  description: "Revise o que mudou nos Termos de uso e na Política de privacidade.",
  path: "/termos/atualizacao",
  noindex: true,
});
export const dynamic = "force-dynamic";

/**
 * Destino do botão do e-mail de atualização dos termos. O link assinado identifica a conta, então
 * dá para revisar e aceitar sem entrar. Abrir o link só registra que o aviso foi visto; o aceite
 * exige marcar a caixa (consentimento explícito, LGPD art. 8º).
 */
export default async function TermsUpdatePage({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t } = await searchParams;
  const claim = await verifyTermsToken(t);
  const user = claim && ObjectId.isValid(claim.userId) ? await getUserById(new ObjectId(claim.userId)) : null;

  let body: React.ReactNode;
  if (!claim || !user || user.blockedAt) {
    body = (
      <p className="text-stone-700">
        Este link é inválido ou expirou.{" "}
        <Link href="/login?next=/conta" className="font-medium text-emerald-700 underline hover:no-underline">
          Entre na sua conta
        </Link>{" "}
        para ver e aceitar a versão atual.
      </p>
    );
  } else if (user.termsVersion === TERMS_VERSION) {
    body = <p className="text-stone-700">Tudo certo: você já aceitou a versão de {CURRENT_TERMS.label}. Obrigado!</p>;
  } else if (claim.version !== TERMS_VERSION) {
    body = (
      <p className="text-stone-700">
        Os termos mudaram de novo depois deste e-mail.{" "}
        <Link href="/login?next=/conta" className="font-medium text-emerald-700 underline hover:no-underline">
          Entre na sua conta
        </Link>{" "}
        para ver a versão atual.
      </p>
    );
  } else {
    await markTermsNoticeOpened(user._id, claim.version);
    body = (
      <>
        <p className="text-stone-700">
          {user.name ? `${user.name}, a` : "A"}tualizamos os{" "}
          <Link href="/termos" target="_blank" className="font-medium text-emerald-700 underline hover:no-underline">
            Termos de uso
          </Link>{" "}
          e a{" "}
          <Link href="/privacidade" target="_blank" className="font-medium text-emerald-700 underline hover:no-underline">
            Política de privacidade
          </Link>
          . Veja o que mudou:
        </p>
        <div className="mt-4 rounded-xl bg-stone-50 p-4">
          <TermsChanges versions={termsChangesSince(user.termsVersion)} />
        </div>
        <div className="mt-6">
          <AcceptTermsForm token={t} />
        </div>
        <p className="mt-6 text-xs text-stone-500">
          Se preferir não aceitar, você pode excluir sua conta em{" "}
          <Link href="/conta" className="underline hover:no-underline">
            Minha conta
          </Link>
          .
        </p>
      </>
    );
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-12">
      <div className="rounded-2xl border border-stone-200 bg-white p-6 sm:p-8">
        <h1 className="text-2xl font-bold tracking-tight">Atualização dos termos</h1>
        <p className="mt-1 text-sm text-stone-500">Versão de {CURRENT_TERMS.label}</p>
        <div className="mt-6">{body}</div>
      </div>
    </div>
  );
}
