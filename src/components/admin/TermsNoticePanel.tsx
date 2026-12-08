"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { adminSendTermsUpdateBatchAction } from "@/app/actions/admin";

interface Props {
  versionLabel: string;
  outdated: number;
  notified: number;
  pending: number;
}

const contas = (n: number) => (n === 1 ? "1 conta" : `${n} contas`);

/**
 * Resumo dos aceites desatualizados e envio em lote do aviso da versão vigente. Envia em lotes
 * pequenos (o servidor espaça os e-mails) e mostra o progresso até acabar.
 */
export function TermsNoticePanel({ versionLabel, outdated, notified, pending }: Props) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<{ sent: number; failed: number; remaining: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (outdated === 0) {
    return (
      <p className="mt-6 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
        Todas as contas aceitaram a versão vigente dos termos ({versionLabel}).
      </p>
    );
  }

  async function sendAll() {
    setConfirming(false);
    setRunning(true);
    setError(null);
    const failedIds: string[] = [];
    let sent = 0;
    let remaining = pending;
    setProgress({ sent, failed: 0, remaining });
    try {
      while (remaining > 0) {
        const res = await adminSendTermsUpdateBatchAction(failedIds);
        if (!res.ok) {
          setError(res.error);
          break;
        }
        sent += res.sent;
        failedIds.push(...res.failedIds);
        remaining = res.remaining;
        setProgress({ sent, failed: failedIds.length, remaining });
        if (res.sent === 0 && res.failedIds.length === 0) break; // nada mais a enviar
      }
    } catch {
      setError("O envio foi interrompido. Clique de novo para continuar de onde parou.");
    } finally {
      setRunning(false);
      router.refresh();
    }
  }

  return (
    <section className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm">
      <p className="font-semibold text-amber-900">
        {contas(outdated)} com aceite dos termos desatualizado (versão vigente: {versionLabel})
      </p>
      <p className="mt-0.5 text-amber-900/80">
        {notified} já {notified === 1 ? "recebeu" : "receberam"} o aviso desta versão · {pending}{" "}
        {pending === 1 ? "ainda não foi avisada" : "ainda não foram avisadas"} (contas bloqueadas ficam de fora). O aceite
        é registrado quando a pessoa confirma pelo link do e-mail ou em Minha conta.
      </p>

      {progress && (
        <p role="status" className="mt-2 font-medium text-amber-900">
          {running ? "Enviando… " : "Envio concluído: "}
          {progress.sent} {progress.sent === 1 ? "enviado" : "enviados"}
          {progress.failed > 0 && `, ${progress.failed} com falha (tente de novo depois)`}
          {running && progress.remaining > 0 && `, faltam ${progress.remaining}`}.
        </p>
      )}
      {error && <p className="mt-2 text-red-700">{error}</p>}

      {pending > 0 && !running && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {confirming ? (
            <>
              <span className="text-amber-900">Enviar o e-mail de atualização dos termos para {contas(pending)}?</span>
              <button
                onClick={sendAll}
                className="rounded-md bg-emerald-700 px-3 py-1.5 font-medium text-white hover:bg-emerald-800"
              >
                Enviar
              </button>
              <button onClick={() => setConfirming(false)} className="rounded-md px-2 py-1.5 text-stone-600 hover:bg-white/60">
                Não
              </button>
            </>
          ) : (
            <button
              onClick={() => setConfirming(true)}
              className="rounded-md bg-emerald-700 px-3 py-1.5 font-medium text-white hover:bg-emerald-800"
            >
              Avisar {contas(pending)} por e-mail
            </button>
          )}
          <a href="/admin/usuarios?filtro=termos-desatualizados" className="text-amber-900 underline hover:no-underline">
            Ver quem está desatualizado
          </a>
        </div>
      )}
    </section>
  );
}
