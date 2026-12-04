import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import Link from "next/link";
import { isPasswordResetTokenValid } from "@/repositories/passwordResets";
import { ResetPasswordForm } from "@/components/account/ResetPasswordForm";

export const metadata: Metadata = {
  ...pageMetadata({ title: "Criar nova senha", description: "Crie uma nova senha para sua conta.", path: "/redefinir-senha", noindex: true }),
  referrer: "no-referrer",
};
export const dynamic = "force-dynamic";

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  const valid = typeof token === "string" && /^[A-Za-z0-9_-]{20,100}$/.test(token) && (await isPasswordResetTokenValid(token));

  return (
    <div className="mx-auto max-w-sm px-4 py-16">
      <h1 className="text-2xl font-bold tracking-tight">Criar nova senha</h1>
      {valid ? (
        <>
          <p className="mt-1 text-sm text-stone-600">Escolha uma senha com pelo menos 8 caracteres.</p>
          <ResetPasswordForm token={token!} />
        </>
      ) : (
        <>
          <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            Este link é inválido, já foi usado ou expirou.
          </p>
          <Link
            href="/esqueci-senha"
            className="mt-6 block text-center text-sm font-medium text-emerald-700 hover:underline"
          >
            Pedir um novo link
          </Link>
        </>
      )}
    </div>
  );
}
