import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { AuthForm } from "@/components/AuthForm";
import { getTurnstileSiteKey } from "@/lib/turnstile";
import { signupAction } from "../actions/auth";

export const metadata: Metadata = pageMetadata({
  title: "Criar conta",
  description: "Crie sua conta grátis e monte o seu time ministerial para o governo Lula: uma figura política para cada ministério.",
  path: "/cadastro",
});

export const dynamic = "force-dynamic";

export default async function SignupPage() {
  if (await getSession()) redirect("/montar");
  return <AuthForm mode="signup" action={signupAction} turnstileSiteKey={getTurnstileSiteKey()} />;
}
