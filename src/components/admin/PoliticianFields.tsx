"use client";

import { useState } from "react";
import { UFS } from "@/data/ufs";
import { findParty } from "@/data/parties";
import { PartySelect } from "../PartySelect";
import { Avatar } from "../Avatar";

export interface PoliticianFieldValues {
  name?: string;
  party?: string;
  uf?: string;
  photoUrl?: string;
}

const input =
  "block w-full rounded-md border border-stone-300 bg-white px-2.5 py-1.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20";

/** Campos do formulário de figura política (nome, partido, UF, foto) com prévia da foto. */
export function PoliticianFields({ defaults = {} }: { defaults?: PoliticianFieldValues }) {
  const [name, setName] = useState(defaults.name ?? "");
  const [photoUrl, setPhotoUrl] = useState(defaults.photoUrl ?? "");
  const validPhoto = /^https?:\/\/\S+$/i.test(photoUrl.trim()) ? photoUrl.trim() : undefined;

  return (
    <div className="flex items-start gap-3">
      <div className="pt-5">
        <Avatar name={name || "?"} photoUrl={validPhoto} size="lg" />
      </div>
      <div className="grid grid-cols-1 flex-1 gap-2 sm:grid-cols-[1.4fr_1.4fr_5rem]">
        <label className="text-xs font-medium text-stone-600">
          Nome *
          <input
            name="name"
            required
            minLength={3}
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={input}
          />
        </label>
        <label className="text-xs font-medium text-stone-600">
          Partido
          <PartySelect
            name="party"
            defaultValue={findParty(defaults.party)?.sigla ?? defaults.party ?? ""}
            legacyValue={defaults.party}
            className={input}
          />
        </label>
        <label className="text-xs font-medium text-stone-600">
          UF
          <select name="uf" defaultValue={defaults.uf ?? ""} className={input}>
            <option value="">—</option>
            {UFS.map((u) => (
              <option key={u}>{u}</option>
            ))}
          </select>
        </label>
        <label className="text-xs font-medium text-stone-600 sm:col-span-3">
          URL da foto (opcional)
          <input
            name="photoUrl"
            type="url"
            maxLength={500}
            placeholder="https://…"
            value={photoUrl}
            onChange={(e) => setPhotoUrl(e.target.value)}
            className={input}
          />
        </label>
      </div>
    </div>
  );
}
