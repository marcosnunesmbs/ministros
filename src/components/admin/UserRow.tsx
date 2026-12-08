"use client";

import { useState, useTransition } from "react";
import {
  adminDeleteUserAction,
  adminRevokeSessionsAction,
  adminSendPasswordResetAction,
  adminSendTermsUpdateAction,
  adminSendWelcomeEmailAction,
  adminSetUserBlockedAction,
  type AdminActionResult,
} from "@/app/actions/admin";

export interface UserRowData {
  id: string;
  email: string;
  name?: string;
  createdAt: string;
  lastLoginAt?: string;
  blocked: boolean;
  /** Já recebeu o e-mail de boas-vindas. */
  welcomeSent: boolean;
  /** Situação do aceite dos termos em relação à versão vigente. */
  terms:
    | { status: "ok" }
    | { status: "outdated"; accepted?: string; notifiedAt?: string; openedAt?: string };
  picks: number;
  shareId?: string;
  isAdmin: boolean;
  isSelf: boolean;
}

export function UserRow({ user: u, totalMinistries }: { user: UserRowData; totalMinistries: number }) {
  const [confirm, setConfirm] = useState<"delete" | "block" | null>(null);
  const [feedback, setFeedback] = useState<AdminActionResult | null>(null);
  const [pending, startTransition] = useTransition();
  const locked = u.isAdmin || u.isSelf;
  const [welcomeSent, setWelcomeSent] = useState(u.welcomeSent);
  const [termsNotified, setTermsNotified] = useState(u.terms.status === "outdated" && !!u.terms.notifiedAt);

  function run(action: () => Promise<AdminActionResult>, onOk?: () => void) {
    setFeedback(null);
    startTransition(async () => {
      const res = await action();
      setFeedback(res);
      if (res.ok) onOk?.();
      setConfirm(null);
    });
  }

  const btn = "rounded-md px-2.5 py-1 text-sm disabled:opacity-50";

  return (
    <li className={`px-4 py-3 ${u.blocked ? "bg-red-50/40" : ""}`}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2">
            <span className="truncate font-medium">{u.name ?? <span className="text-stone-400">sem nome</span>}</span>
            {u.isAdmin && <Badge cls="bg-emerald-100 text-emerald-800">admin</Badge>}
            {u.isSelf && <Badge cls="bg-stone-100 text-stone-600">você</Badge>}
            {u.blocked && <Badge cls="bg-red-100 text-red-700">bloqueado</Badge>}
            {!welcomeSent && (
              <>
                <Badge cls="bg-amber-100 text-amber-800">sem boas-vindas</Badge>
                {!u.blocked && (
                  <button
                    disabled={pending}
                    onClick={() => run(() => adminSendWelcomeEmailAction(u.id), () => setWelcomeSent(true))}
                    title="Envia agora o e-mail de boas-vindas para esta pessoa"
                    className="rounded-md bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-amber-200 hover:bg-amber-100 disabled:opacity-50"
                  >
                    {pending ? "Enviando…" : "Enviar boas-vindas"}
                  </button>
                )}
              </>
            )}
          </p>
          <p className="truncate text-sm text-stone-600">{u.email}</p>
          {u.terms.status === "outdated" && (
            <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-amber-800">
              <Badge cls="bg-amber-100 text-amber-800">termos desatualizados</Badge>
              <span>
                {u.terms.accepted ? `aceitou a versão de ${u.terms.accepted}` : "nunca aceitou"}
                {termsNotified
                  ? ` · avisado${u.terms.notifiedAt ? ` em ${u.terms.notifiedAt}` : " agora"}${u.terms.openedAt ? ` · abriu o link em ${u.terms.openedAt}` : ""}`
                  : " · ainda não avisado"}
              </span>
              {!termsNotified && !u.blocked && (
                <button
                  disabled={pending}
                  onClick={() => run(() => adminSendTermsUpdateAction(u.id), () => setTermsNotified(true))}
                  title="Envia agora o e-mail com o resumo do que mudou e o link para aceitar"
                  className="rounded-md bg-amber-50 px-2 py-0.5 font-medium text-amber-800 ring-1 ring-amber-200 hover:bg-amber-100 disabled:opacity-50"
                >
                  {pending ? "Enviando…" : "Enviar aviso"}
                </button>
              )}
            </p>
          )}
          <p className="mt-0.5 text-xs text-stone-500">
            Criou em {u.createdAt} · último acesso {u.lastLoginAt ?? "—"} ·{" "}
            {u.picks > 0 && u.shareId ? (
              <a href={`/time/${u.shareId}`} target="_blank" rel="noreferrer" className="text-emerald-700 hover:underline">
                {u.picks}/{totalMinistries} ministérios
              </a>
            ) : (
              "sem time"
            )}
          </p>
        </div>

        {locked ? (
          <p className="text-xs text-stone-400">{u.isSelf ? "Sua conta" : "Admin (definido em ADMIN_EMAILS)"}</p>
        ) : confirm ? (
          <div className="flex items-center gap-2 text-sm">
            <span className="text-red-700">
              {confirm === "delete" ? "Excluir conta e time? Não dá para desfazer." : "Bloquear e derrubar as sessões?"}
            </span>
            <button
              disabled={pending}
              onClick={() =>
                run(() => (confirm === "delete" ? adminDeleteUserAction(u.id) : adminSetUserBlockedAction(u.id, true)))
              }
              className={`${btn} bg-red-600 font-medium text-white hover:bg-red-700`}
            >
              {pending ? "Aguarde…" : confirm === "delete" ? "Excluir" : "Bloquear"}
            </button>
            <button onClick={() => setConfirm(null)} className={`${btn} text-stone-600 hover:bg-stone-100`}>
              Não
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap gap-1">
            <button
              disabled={pending || u.blocked}
              onClick={() => run(() => adminSendPasswordResetAction(u.id))}
              title={u.blocked ? "Desbloqueie a conta antes" : "Envia por e-mail um link para criar nova senha"}
              className={`${btn} text-emerald-700 hover:bg-emerald-50`}
            >
              Enviar link de senha
            </button>
            <button
              disabled={pending}
              onClick={() => run(() => adminRevokeSessionsAction(u.id))}
              title="Desconecta a pessoa de todos os aparelhos"
              className={`${btn} text-stone-600 hover:bg-stone-100`}
            >
              Encerrar sessões
            </button>
            {u.blocked ? (
              <button
                disabled={pending}
                onClick={() => run(() => adminSetUserBlockedAction(u.id, false))}
                className={`${btn} text-stone-600 hover:bg-stone-100`}
              >
                Desbloquear
              </button>
            ) : (
              <button onClick={() => setConfirm("block")} className={`${btn} text-stone-600 hover:bg-red-50 hover:text-red-700`}>
                Bloquear
              </button>
            )}
            <button onClick={() => setConfirm("delete")} className={`${btn} text-stone-500 hover:bg-red-50 hover:text-red-700`}>
              Excluir
            </button>
          </div>
        )}
      </div>
      {feedback && (
        <p role="status" className={`mt-2 text-sm ${feedback.ok ? "text-emerald-700" : "text-red-600"}`}>
          {feedback.ok ? feedback.message ?? "Feito." : feedback.error}
        </p>
      )}
    </li>
  );
}

function Badge({ cls, children }: { cls: string; children: React.ReactNode }) {
  return <span className={`rounded px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide ${cls}`}>{children}</span>;
}
