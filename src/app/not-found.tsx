import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center">
      <p className="text-sm font-medium uppercase tracking-widest text-emerald-700">404</p>
      <h1 className="mt-2 text-2xl font-bold tracking-tight">Página não encontrada</h1>
      <p className="mt-2 text-stone-600">O endereço não existe ou você não tem acesso a ele.</p>
      <Link
        href="/"
        className="mt-6 inline-block rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800"
      >
        Voltar ao início
      </Link>
    </div>
  );
}
