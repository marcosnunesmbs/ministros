import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { getTurnstileSiteKey } from "@/lib/turnstile";
import { ForgotPasswordForm } from "@/components/account/ForgotPasswordForm";

export const metadata: Metadata = pageMetadata({
  title: "Esqueci minha senha",
  description: "Receba por e-mail um link para criar uma nova senha.",
  path: "/esqueci-senha",
  noindex: true,
});
export const dynamic = "force-dynamic";

export default function ForgotPasswordPage() {
  return (
    <div className="mx-auto max-w-sm px-4 py-16">
      <h1 className="text-2xl font-bold tracking-tight">Esqueci minha senha</h1>
      <p className="mt-1 text-sm text-stone-600">
        Informe o e-mail da sua conta e enviaremos um link para você criar uma nova senha.
      </p>
      <ForgotPasswordForm turnstileSiteKey={getTurnstileSiteKey()} />
    </div>
  );
}
