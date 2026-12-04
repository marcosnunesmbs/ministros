import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/currentUser";
import { ProfileForm } from "@/components/account/ProfileForm";
import { ChangePasswordForm } from "@/components/account/ChangePasswordForm";

export const metadata: Metadata = pageMetadata({ title: "Minha conta", description: "Seu nome e sua senha.", path: "/conta", noindex: true });
export const dynamic = "force-dynamic";

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ senha?: string }> }) {
  const { user, stale } = await getCurrentUser();
  if (stale) redirect("/sair");
  if (!user) redirect("/login?next=/conta");
  const { senha } = await searchParams;

  return (
    <div className="mx-auto max-w-xl px-4 py-12">
      <h1 className="text-2xl font-bold tracking-tight">Minha conta</h1>
      <p className="mt-1 text-sm text-stone-600">Atualize seu nome e sua senha.</p>

      {senha === "redefinida" && (
        <p role="status" className="mt-6 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          Senha redefinida com sucesso. Você já está conectado.
        </p>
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
    </div>
  );
}
