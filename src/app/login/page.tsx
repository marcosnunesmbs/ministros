import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { AuthForm } from "@/components/AuthForm";
import { getTurnstileSiteKey } from "@/lib/turnstile";
import { loginAction } from "../actions/auth";

export const metadata: Metadata = { title: "Entrar" };

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  if (await getSession()) redirect("/montar");
  const { next } = await searchParams;
  return <AuthForm mode="login" action={loginAction} next={next} turnstileSiteKey={getTurnstileSiteKey()} />;
}
