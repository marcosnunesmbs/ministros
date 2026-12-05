import Link from "next/link";

/** Caixa de aceite dos Termos de uso e da Política de privacidade (links abrem em nova aba). */
export function TermsCheckbox({ error }: { error?: string }) {
  return (
    <div>
      <label className="flex items-start gap-2.5 text-sm text-stone-700">
        <input
          type="checkbox"
          name="acceptTerms"
          required
          aria-invalid={!!error}
          className="mt-0.5 h-4 w-4 shrink-0 rounded border-stone-300 accent-emerald-700"
        />
        <span>
          Li e aceito os{" "}
          <Link href="/termos" target="_blank" className="font-medium text-emerald-700 underline hover:no-underline">
            Termos de uso
          </Link>{" "}
          e a{" "}
          <Link href="/privacidade" target="_blank" className="font-medium text-emerald-700 underline hover:no-underline">
            Política de privacidade
          </Link>
          .
        </span>
      </label>
      {error && <span className="mt-1 block text-xs text-red-600">{error}</span>}
    </div>
  );
}
