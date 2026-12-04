import { notFound } from "next/navigation";
import { getAdminSession } from "@/lib/admin";
import { AdminTabs } from "@/components/admin/AdminTabs";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  // Para quem não é admin, o admin simplesmente não existe.
  if (!(await getAdminSession())) notFound();

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <p className="text-sm font-medium uppercase tracking-widest text-emerald-700">Admin</p>
      <div className="mt-2 border-b border-stone-200">
        <AdminTabs />
      </div>
      <div className="pt-8">{children}</div>
    </div>
  );
}
