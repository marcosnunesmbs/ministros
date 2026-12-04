import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { AuthForm } from "@/components/AuthForm";
import { getTurnstileSiteKey } from "@/lib/turnstile";
import { loginAction } from "../actions/auth";

export const metadata: Metadata = pageMetadata({
  title: "Entrar",
  description: "Entre na sua conta para continuar montando o seu time de ministros.",
  path: "/login",
});

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  if (await getSession()) redirect("/montar");
  const { next } = await searchParams;
  return <AuthForm mode="login" action={loginAction} next={next} turnstileSiteKey={getTurnstileSiteKey()} />;
}
