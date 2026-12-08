import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/currentUser";
import { ProfileForm } from "@/components/account/ProfileForm";
import { ChangePasswordForm } from "@/components/account/ChangePasswordForm";
import { AcceptTermsForm } from "@/components/account/AcceptTermsForm";
import { DeleteAccountForm } from "@/components/account/DeleteAccountForm";
import Link from "next/link";
import { TermsChanges } from "@/components/account/TermsChanges";
import { termsChangesSince } from "@/lib/legal";
import { getUserById } from "@/repositories/users";

export const metadata: Metadata = pageMetadata({ title: "Minha conta", description: "Seus dados, senha e privacidade.", path: "/conta", noindex: true });
export const dynamic = "force-dynamic";

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ senha?: string }> }) {
  const { user, stale } = await getCurrentUser();
  if (stale) redirect("/sair");
  if (!user) redirect("/login?next=/conta");
  const { senha } = await searchParams;
  // Versão aceita antes (se houver): a pendência mostra só o que mudou desde ela.
  const acceptedBefore = user.termsPending ? (await getUserById(user.id))?.termsVersion : undefined;

  return (
    <div className="mx-auto max-w-xl px-4 py-12">
      <h1 className="text-2xl font-bold tracking-tight">Minha conta</h1>
      <p className="mt-1 text-sm text-stone-600">Seu nome, sua senha e seus dados.</p>

      {senha === "redefinida" && (
        <p role="status" className="mt-6 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          Senha redefinida com sucesso. Você já está conectado.
        </p>
      )}

      {user.termsPending && (
        <section
          id="termos"
          aria-labelledby="termos-title"
          className="mt-8 scroll-mt-20 rounded-xl border border-red-200 bg-red-50 p-6"
        >
          <h2 id="termos-title" className="flex items-center gap-2 font-semibold text-red-800">
            <span aria-hidden className="inline-block h-2.5 w-2.5 rounded-full bg-red-600" />
            Pendência: aceite dos termos
          </h2>
          {acceptedBefore ? (
            <>
              <p className="mt-1 text-sm text-red-900/80">
                Atualizamos os Termos de uso e a Política de privacidade. Veja o que mudou e confirme para manter sua conta
                em dia.
              </p>
              <div className="mt-3 rounded-lg bg-white/70 p-3 text-stone-800">
                <TermsChanges versions={termsChangesSince(acceptedBefore)} />
              </div>
            </>
          ) : (
            <p className="mt-1 text-sm text-red-900/80">
              Publicamos os Termos de uso e a Política de privacidade, que explicam quais dados guardamos e por quê. Leia e
              confirme para manter sua conta em dia.
            </p>
          )}
          <div className="mt-4">
            <AcceptTermsForm />
          </div>
        </section>
      )}

      <section className="mt-8 rounded-xl border border-stone-200 bg-white p-6">
        <h2 className="font-semibold">Perfil</h2>
        <div className="mt-4">
          <ProfileForm email={user.email} name={user.name} />
        </div>
      </section>

      <section className="mt-6 rounded-xl border border-stone-200 bg-white p-6">
        <h2 className="font-semibold">Alterar senha</h2>
        <p className="mt-1 text-sm text-stone-600">Ao trocar a senha, você sai da conta nos outros aparelhos.</p>
        <div className="mt-4">
          <ChangePasswordForm />
        </div>
      </section>

      <section className="mt-6 rounded-xl border border-stone-200 bg-white p-6">
        <h2 className="font-semibold">Seus dados</h2>
        <p className="mt-1 text-sm text-stone-600">
          Baixe uma cópia de tudo o que guardamos sobre você (conta, time, figuras que sugeriu e pedidos de nova senha),
          em formato JSON. Veja a{" "}
          <Link href="/privacidade" className="text-emerald-700 underline hover:no-underline">
            Política de privacidade
          </Link>
          .
        </p>
        <a
          href="/conta/exportar"
          download
          className="mt-4 inline-block rounded-lg border border-stone-300 px-4 py-2.5 font-medium hover:bg-stone-50"
        >
          Exportar meus dados (JSON)
        </a>
      </section>

      <section className="mt-6 rounded-xl border border-red-200 bg-white p-6">
        <h2 className="font-semibold text-red-800">Excluir conta</h2>
        <p className="mt-1 text-sm text-stone-600">
          Apaga na hora sua conta, seu time e os pedidos de nova senha. Os nomes que você sugeriu continuam no catálogo,
          sem ligação com você, porque podem estar nos times de outras pessoas. Não dá para desfazer.
        </p>
        <div className="mt-4">
          <DeleteAccountForm />
        </div>
      </section>
    </div>
  );
}
