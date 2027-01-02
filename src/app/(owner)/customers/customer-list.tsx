"use client";

import { useDeferredValue, useState } from "react";
import { CaretRightIcon, MagnifyingGlassIcon } from "@phosphor-icons/react";
import { AppLink } from "@/components/app-link";
import { button, Chip, input, Panel } from "@/components/ui";
import { QuietNotice } from "../title";

export type Row = { id: string; name: string; email: string; count: number; ready: boolean; quiet: boolean; last: string };
export type Show = "all" | "quiet" | "ready";

const PAGE = 50;
const EMPTY: Record<Show, string> = {
  all: "Everyone who gets a card will be listed here.",
  quiet: "Nobody has gone quiet. We’ll list a regular here when they’ve been away longer than usual.",
  ready: "No rewards waiting. Full cards show here until the reward is given.",
};

export function CustomerList({ rows, goal, show: first }: { rows: Row[]; goal: number; show: Show }) {
  const [show, setShow] = useState(first);
  const [search, setSearch] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const wanted = useDeferredValue(search).trim().toLowerCase();

  const kinds: { key: Show; label: string; rows: Row[] }[] = [
    { key: "all", label: "Everyone", rows },
    { key: "quiet", label: "Gone quiet", rows: rows.filter((r) => r.quiet) },
    { key: "ready", label: "Rewards", rows: rows.filter((r) => r.ready) },
  ];
  const picked = kinds.find((k) => k.key === show)!.rows;
  const found = wanted ? picked.filter((r) => r.name.toLowerCase().includes(wanted) || r.email.includes(wanted)) : picked;

  function choose(key: Show) {
    setShow(key);
    setLimit(PAGE);
    // So coming back from a customer returns to the same list.
    if (location.pathname === "/customers") history.replaceState(null, "", key === "all" ? "/customers" : `/customers?show=${key}`);
  }

  return (
    <>
      <label className="relative @3xl:max-w-[420px]">
        <span className="sr-only">Search customers</span>
        <MagnifyingGlassIcon aria-hidden="true" size={20} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted" />
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name or email" className={`${input} pl-11!`} />
      </label>
      <div role="group" aria-label="Show" className="-mx-4 flex gap-2 overflow-x-auto px-4 py-0.5 [scrollbar-width:none]">
        {kinds.map((k) => (
          <button key={k.key} type="button" aria-pressed={k.key === show} onClick={() => choose(k.key)} className={`min-h-11 flex-none rounded-full px-3.5 text-[15px] font-medium transition-colors ${k.key === show ? "bg-ink text-white" : "bg-surface inset-ring inset-ring-line hover:bg-sunken"}`}>
            {k.label} <span className="tabular-nums">{k.rows.length}</span>
          </button>
        ))}
      </div>
      {show !== "ready" && !wanted && <QuietNotice count={kinds[1].rows.length} />}

      {found.length ? (
        <Panel>
          <ul className="divide-y divide-line px-[18px]">
            {found.slice(0, limit).map((r) => (
              <li key={r.id}>
                <AppLink href={`/customers/${r.id}`} className="flex min-h-[68px] items-center gap-2.5 -outline-offset-2! hover:[&_.name]:underline">
                  <span aria-hidden="true" className="grid size-[42px] flex-none place-items-center rounded-full bg-sunken font-medium">
                    {[...r.name][0].toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="name block truncate font-medium underline-offset-2">{r.name}</span>
                    <span className="block truncate text-sm text-muted">
                      {r.last}
                      <span className="hidden @3xl:inline"> · {r.email}</span>
                    </span>
                  </span>
                  {r.quiet ? (
                    <Chip tone="quiet">Gone quiet</Chip>
                  ) : r.ready ? (
                    <Chip tone="good">Reward ready</Chip>
                  ) : (
                    <Chip>
                      {r.count} of {goal}
                    </Chip>
                  )}
                  <CaretRightIcon aria-hidden="true" size={16} className="flex-none text-field" />
                </AppLink>
              </li>
            ))}
          </ul>
        </Panel>
      ) : (
        <p className="py-2 text-muted">{!wanted ? EMPTY[show] : show === "all" ? "No match. Check the spelling." : "No match. Check the spelling, or look in Everyone."}</p>
      )}
      {found.length > limit && (
        <button type="button" onClick={() => setLimit(limit + PAGE)} className={`${button.secondary} self-center`}>
          Show more
        </button>
      )}
    </>
  );
}
