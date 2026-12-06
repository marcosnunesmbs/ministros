"use client";

import { useState } from "react";
import { addParliamentarianAction, savePickAction, suggestPoliticianAction } from "@/app/actions/team";
import { lulaReact, reactions } from "./lula/events";
import type { Ministry } from "@/data/ministries";
import type { PoliticianDTO } from "@/lib/types";
import { CommunityTag, politicianMeta } from "./PoliticianBadge";
import { PoliticianPhotoButton } from "./PoliticianPhotoButton";
import { PoliticianPicker } from "./PoliticianPicker";

interface Props {
  ministry: Ministry;
  pick?: PoliticianDTO;
  usedElsewhere: Record<string, string>;
  onChange: (slug: string, p: PoliticianDTO | null) => void;
}

export function MinistryCard({ ministry, pick, usedElsewhere, onChange }: Props) {
  const [editing, setEditing] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSelect(p: PoliticianDTO): Promise<string | null> {
    const res = await savePickAction(ministry.slug, p.id);
    if (!res.ok) return res.error;
    lulaReact(reactions.picked());
    onChange(ministry.slug, p);
    setEditing(false);
    return null;
  }

  async function handleSuggest(input: { name: string; party?: string; uf?: string; photoUrl?: string }): Promise<string | null> {
    const res = await suggestPoliticianAction(ministry.slug, input);
    if (!res.ok) return res.error;
    lulaReact(reactions.suggested());
    onChange(ministry.slug, res.data);
    setEditing(false);
    return null;
  }

  async function handleParliamentarian(ref: string): Promise<string | null> {
    const res = await addParliamentarianAction(ministry.slug, ref);
    if (!res.ok) return res.error;
    lulaReact(reactions.picked());
    onChange(ministry.slug, res.data);
    setEditing(false);
    return null;
  }

  async function handleClear() {
    setClearing(true);
    setError(null);
    const res = await savePickAction(ministry.slug, null);
    setClearing(false);
    if (!res.ok) setError(res.error);
    else {
      lulaReact(reactions.cleared());
      onChange(ministry.slug, null);
    }
  }

  return (
    <div
      className={`rounded-xl border bg-white p-4 transition ${
        pick ? "border-emerald-200" : "border-dashed border-stone-300"
      } ${editing ? "ring-2 ring-emerald-600/30" : ""}`}
    >
      <p className="text-xs font-medium uppercase tracking-wide text-stone-500">{ministry.name}</p>

      <div className="mt-3">
        {editing ? (
          <PoliticianPicker
            ministrySlug={ministry.slug}
            usedElsewhere={usedElsewhere}
            currentId={pick?.id}
            onSelect={handleSelect}
            onSuggest={handleSuggest}
            onSelectParliamentarian={handleParliamentarian}
            onCancel={() => setEditing(false)}
          />
        ) : pick ? (
          <div className="flex items-center gap-3">
            <PoliticianPhotoButton id={pick.id} name={pick.name} photoUrl={pick.photoUrl} size="xl" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold" title={pick.name}>
                {pick.name}
              </p>
              <p className="flex items-center gap-1.5 truncate text-xs text-stone-500">
                {pick.source === "user" && <CommunityTag />}
                <span className="truncate">{politicianMeta(pick) || " "}</span>
              </p>
            </div>
            <div className="flex shrink-0 gap-1">
              <button
                onClick={() => setEditing(true)}
                className="rounded-md px-2 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-50"
              >
                Trocar
              </button>
              <button
                onClick={handleClear}
                disabled={clearing}
                className="rounded-md px-2 py-1 text-xs text-stone-500 hover:bg-stone-100 disabled:opacity-50"
              >
                Limpar
              </button>
            </div>
          </div>
        ) : (
          <button
            onClick={() => setEditing(true)}
            className="flex w-full items-center gap-3 rounded-lg py-1 text-left text-stone-500 hover:text-emerald-700"
          >
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-full border-2 border-dashed border-current text-lg">
              +
            </span>
            <span className="text-sm font-medium">Escalar alguém</span>
          </button>
        )}
        {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
      </div>
    </div>
  );
}
