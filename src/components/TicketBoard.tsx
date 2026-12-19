"use client";

import { useCallback, useEffect, useState } from "react";
import type { Priority, Status, Ticket } from "@/lib/types";

const STATUS_LABEL: Record<Status, string> = {
  new: "new",
  awaiting_review: "awaiting review",
  sent: "sent",
};

const EDGE: Record<Priority | "none", string> = {
  urgent: "border-l-urgent",
  high: "border-l-high",
  medium: "border-l-medium",
  low: "border-l-low",
  none: "border-l-rule",
};

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const data = (await res.json()) as T & { error?: string };
  if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status})`);
  return data;
}

export default function TicketBoard() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<"triage" | "reset" | "review" | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await api<{ tickets: Ticket[] }>("/api/tickets");
      setTickets(data.tickets);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load tickets");
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    api<{ tickets: Ticket[] }>("/api/tickets")
      .then((data) => {
        if (cancelled) return;
        setTickets(data.tickets);
        setError(null);
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : "Could not load tickets");
      })
      .finally(() => {
        if (!cancelled) setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const selected = tickets.find((t) => t.id === selectedId) ?? tickets[0];
  const draft = selected ? (edits[selected.id] ?? selected.draftReply ?? "") : "";
  const changed = !!selected && draft.trim() !== (selected.draftReply ?? "").trim();

  async function run(kind: "triage" | "reset") {
    setBusy(kind);
    setNote(null);
    setError(null);
    try {
      if (kind === "reset") {
        await api("/api/reset", { method: "POST" });
        setEdits({});
        setNote("Demo data reset.");
      } else {
        const data = await api<{ runs: { ticketId: string; error?: string }[] }>("/api/triage", { method: "POST" });
        const failed = data.runs.filter((r) => r.error);
        setNote(
          data.runs.length === 0
            ? "No new tickets to triage."
            : `Triaged ${data.runs.length - failed.length} of ${data.runs.length} tickets.`,
        );
        if (failed.length) setError(`${failed[0].ticketId}: ${failed[0].error}`);
      }
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(null);
    }
  }

  async function review(action: "approve" | "edit" | "reject") {
    if (!selected) return;
    setBusy("review");
    setNote(null);
    setError(null);
    try {
      await api(`/api/tickets/${selected.id}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, reply: draft }),
      });
      setEdits((prev) => {
        const next = { ...prev };
        delete next[selected.id];
        return next;
      });
      setNote(action === "reject" ? `${selected.id} returned to the queue.` : `${selected.id} reply sent.`);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save review");
    } finally {
      setBusy(null);
    }
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-rule pb-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Support queue</h1>
          <p className="mt-1 max-w-prose text-sm text-ink/70">
            The agent triages new tickets and drafts replies. You approve every reply before it is sent.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            data-testid="reset-demo"
            onClick={() => run("reset")}
            disabled={busy !== null}
            className="rounded border border-rule bg-white px-3 py-2 text-sm hover:bg-white/60 disabled:opacity-50"
          >
            Reset demo data
          </button>
          <button
            data-testid="run-triage"
            onClick={() => run("triage")}
            disabled={busy !== null}
            className="rounded bg-signal px-3 py-2 text-sm font-medium text-white hover:bg-signal/90 disabled:opacity-50"
          >
            {busy === "triage" ? "Triaging…" : "Run triage"}
          </button>
        </div>
      </header>

      <div role="status" aria-live="polite" className="min-h-6 pt-3 text-sm">
        {error ? <span className="text-urgent">{error}</span> : note ? <span className="text-ink/70">{note}</span> : null}
      </div>

      {loaded && tickets.length === 0 ? (
        <p className="py-16 text-center text-ink/70">No tickets yet. Reset the demo data to load examples.</p>
      ) : (
        <div className="grid gap-6 pt-2 md:grid-cols-[22rem_1fr]">
          <ul className="divide-y divide-rule border-y border-rule bg-white" aria-label="Tickets">
            {tickets.map((t) => (
              <li key={t.id}>
                <button
                  data-testid={`ticket-${t.id}`}
                  onClick={() => setSelectedId(t.id)}
                  aria-current={selected?.id === t.id}
                  className={`block w-full border-l-4 px-4 py-3 text-left hover:bg-mist/60 ${
                    EDGE[t.priority ?? "none"]
                  } ${selected?.id === t.id ? "bg-mist" : ""}`}
                >
                  <span className="block font-medium">{t.subject}</span>
                  <span className="mt-0.5 block text-sm text-ink/70">
                    {t.id} · {t.customerName ?? t.customerId} · {STATUS_LABEL[t.status]}
                    {t.priority ? ` · ${t.priority}` : ""}
                  </span>
                </button>
              </li>
            ))}
          </ul>

          {selected && (
            <section aria-label="Ticket detail" className="min-w-0 bg-white p-5">
              <h2 className="text-lg font-semibold">{selected.subject}</h2>
              <p className="mt-1 text-sm text-ink/70" data-testid="meta">
                {selected.customerName ?? selected.customerId}
                {selected.customerPlan ? `, ${selected.customerPlan} plan` : ""}
                {selected.category ? ` · ${selected.category.replace("_", " ")}` : ""}
                {selected.priority ? ` · ${selected.priority} priority` : ""}
              </p>
              <p className="mt-4 whitespace-pre-wrap border-l-2 border-rule pl-4 text-ink/90">{selected.body}</p>

              <h3 className="mt-6 text-sm font-semibold">Draft reply</h3>
              {selected.status === "new" ? (
                <p className="mt-2 text-sm text-ink/70">Run triage to draft a reply for this ticket.</p>
              ) : (
                <>
                  <textarea
                    data-testid="draft"
                    value={draft}
                    onChange={(e) => setEdits((prev) => ({ ...prev, [selected.id]: e.target.value }))}
                    readOnly={selected.status === "sent"}
                    rows={6}
                    aria-label="Draft reply"
                    className="mt-2 w-full resize-y rounded border border-rule p-3 text-sm leading-relaxed read-only:bg-mist"
                  />
                  {selected.status === "awaiting_review" ? (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        data-testid="approve"
                        onClick={() => review(changed ? "edit" : "approve")}
                        disabled={busy !== null || draft.trim() === ""}
                        className="rounded bg-signal px-3 py-2 text-sm font-medium text-white hover:bg-signal/90 disabled:opacity-50"
                      >
                        {changed ? "Send edited reply" : "Approve and send"}
                      </button>
                      <button
                        data-testid="reject"
                        onClick={() => review("reject")}
                        disabled={busy !== null}
                        className="rounded border border-rule px-3 py-2 text-sm hover:bg-mist disabled:opacity-50"
                      >
                        Return to queue
                      </button>
                    </div>
                  ) : (
                    <p className="mt-2 text-sm text-ink/70">This reply was sent (simulated).</p>
                  )}
                </>
              )}
            </section>
          )}
        </div>
      )}
    </main>
  );
}
