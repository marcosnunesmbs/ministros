import type { SelectHTMLAttributes } from "react";
import { PARTIES_SORTED, findParty } from "@/data/parties";

type Props = Omit<SelectHTMLAttributes<HTMLSelectElement>, "children"> & {
  /** Valor salvo anteriormente; se não estiver na lista do TSE, aparece como opção extra para não se perder silenciosamente. */
  legacyValue?: string;
  emptyLabel?: string;
};

/** Select com os partidos registrados no TSE (src/data/parties.ts). O valor é a sigla oficial. */
export function PartySelect({ legacyValue, emptyLabel = "Sem partido", ...props }: Props) {
  const unknownLegacy = legacyValue && !findParty(legacyValue) ? legacyValue : undefined;
  return (
    <select {...props}>
      <option value="">{emptyLabel}</option>
      {unknownLegacy && <option value={unknownLegacy}>{unknownLegacy} (fora da lista do TSE)</option>}
      {PARTIES_SORTED.map((p) => (
        <option key={p.sigla} value={p.sigla} title={p.nome}>
          {p.sigla} — {p.nome}
        </option>
      ))}
    </select>
  );
}
