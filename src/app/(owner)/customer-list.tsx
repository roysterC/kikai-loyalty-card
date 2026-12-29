"use client";

import Link from "next/link";
import { useDeferredValue, useState } from "react";
import { CaretRightIcon, MagnifyingGlassIcon } from "@phosphor-icons/react";
import { button, Chip, input, Panel, Segments, Title } from "@/components/ui";

export type Row = { id: string; name: string; email: string; count: number; ready: boolean; quiet: boolean; last: string };
type Show = "all" | "quiet" | "ready";

const PAGE = 50;
const EMPTY: Record<Show, string> = {
  all: "",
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
    history.replaceState(null, "", key === "all" ? "/" : `/?show=${key}`);
  }

  return (
    <>
      <Title>Customers</Title>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Segments
          label="Show"
          value={show}
          onChange={choose}
          options={kinds.map((k) => ({ key: k.key, label: <>{k.label} <span className="tabular-nums">{k.rows.length}</span></> }))}
        />
        <label className="relative sm:w-72">
          <span className="sr-only">Search customers</span>
          <MagnifyingGlassIcon aria-hidden="true" size={20} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" />
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name or email" className={`${input} pl-11!`} />
        </label>
      </div>

      {found.length ? (
        <Panel>
          <ul className="divide-y divide-line">
            {found.slice(0, limit).map((r) => (
              <li key={r.id} className="group">
                <Link href={`/customers/${r.id}`} className="grid grid-cols-[1fr_auto_auto] items-center gap-x-4 px-4 py-3.5 -outline-offset-2! group-first:rounded-t-panel group-last:rounded-b-panel hover:bg-sunken/60 sm:grid-cols-[1fr_150px_110px_auto] sm:px-6">
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{r.name}</span>
                    <span className="block truncate text-sm text-muted">
                      <span className="max-sm:hidden">{r.email}</span>
                      <span className="sm:hidden">{r.last}</span>
                    </span>
                  </span>
                  <span className="text-sm text-muted max-sm:hidden">{r.last}</span>
                  <span className="flex flex-col items-end gap-1.5 sm:order-none">
                    {r.ready ? <Chip tone="good">Reward ready</Chip> : r.quiet ? <Chip tone="quiet">Gone quiet</Chip> : null}
                    {!r.ready && (
                      <span className="text-sm text-muted tabular-nums">
                        {r.count} of {goal}
                      </span>
                    )}
                  </span>
                  <CaretRightIcon aria-hidden="true" size={18} className="text-field" />
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      ) : (
        <p className="rounded-panel border border-dashed border-field/60 px-6 py-10 text-center text-muted">{wanted ? `No match for “${search.trim()}”.` : EMPTY[show]}</p>
      )}
      {found.length > limit && (
        <button type="button" onClick={() => setLimit(limit + PAGE)} className={`${button.secondary} self-center`}>
          Show more
        </button>
      )}
    </>
  );
}
