"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ScopeSlug } from "@/lib/auth/store-scope";
import { STOCK_LABELS } from "@/lib/stock/rules";
import { formatWhen } from "@/lib/transfers/format";
import { maskImei, postJson, refreshCounts } from "@/lib/transfers/client";
import { receiptProgress, remaining } from "@/lib/transfers/rules";
import type { Transfer, TransferLine } from "@/lib/transfers/types";
import {
  DECLINE_REASONS,
  UNDONE_REASON,
  WITHDRAWN_REASON,
  cancelKind,
  declinedText,
  lineText,
  searchHref,
} from "@/lib/transfers/wording";
import { Button } from "@/components/admin/ui/button";
import { Chip } from "@/components/admin/ui/chip";
import { Input } from "@/components/admin/ui/input";
import { useToast } from "@/components/admin/ui/toast";
import { ScanDialog } from "./scan-dialog";
import { SendDialog } from "./send-dialog";

type Filter = "alle" | "til" | "fra";
/** Hvem ser kortet: afsenderen, den der anmodede, eller ejeren uden valgt butik. */
type Side = "sender" | "requester" | "observer";

type Actions = {
  busy: boolean;
  send: (t: Transfer) => void;
  sendPartly: (t: Transfer) => void;
  receiveAll: (t: Transfer) => void;
  scan: (t: Transfer) => void;
  decline: (t: Transfer, reason: string) => void;
  withdraw: (t: Transfer) => void;
  undoSend: (t: Transfer) => void;
};

function sideOf(t: Transfer, mine: ScopeSlug | null): Side {
  if (mine && t.from.slug === mine) return "sender";
  if (mine && t.to.slug === mine) return "requester";
  return "observer";
}

/** Kræver den handling af den, der kigger? */
function needsMe(t: Transfer, side: Side): boolean {
  if (t.status === "requested") return t.can.send && side !== "requester";
  if (t.status === "sent") return t.can.receive && side !== "sender";
  return false;
}

/** "Til dig nu" øverst, derefter Anmodet, På vej og Modtaget. Bygget til telefonen. */
export function TransferBoard({ transfers, mine }: { transfers: Transfer[]; mine: ScopeSlug | null }) {
  const router = useRouter();
  const toast = useToast();
  const [refreshing, startRefresh] = useTransition();
  const [filter, setFilter] = useState<Filter>("alle");
  const [sending, setSending] = useState<Transfer | null>(null);
  const [receiving, setReceiving] = useState<Transfer | null>(null);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function reload() {
    refreshCounts();
    startRefresh(() => router.refresh());
  }

  async function act(t: Transfer, action: "send" | "receive" | "cancel", body: unknown, done: () => void) {
    setWorking(true);
    setError(null);
    const res = await postJson(`/api/admin/transfers/${t.id}/${action}`, body);
    setWorking(false);
    if (!res.ok) setError(res.error);
    else done();
    reload();
  }

  /** Annullering af en sendt overførsel lægger varerne tilbage på afsenderens lager. */
  async function undo(t: Transfer) {
    const res = await postJson(`/api/admin/transfers/${t.id}/cancel`, { reason: UNDONE_REASON });
    if (res.ok) toast("Fortrudt. Varerne er på jeres lager igen, og anmodningen er lukket.");
    else toast(res.error, { tone: "error" });
    reload();
  }

  const actions: Actions = {
    busy: working || refreshing,
    send: (t) =>
      act(t, "send", {}, () =>
        toast(`Markeret som sendt. Læg den i pakken til ${t.to.name}.`, {
          action: { label: "Fortryd", onClick: () => void undo(t) },
        }),
      ),
    sendPartly: setSending,
    receiveAll: (t) => {
      const lines = t.lines.map((l) => ({ lineId: l.id, qty: remaining(l) })).filter((l) => l.qty > 0);
      act(t, "receive", { lines, closeShort: false }, () => toast("Modtaget. Varerne står nu på jeres lager."));
    },
    scan: setReceiving,
    decline: (t, reason) => act(t, "cancel", { reason }, () => toast(`${t.to.name} får besked.`)),
    withdraw: (t) => {
      if (window.confirm("Fortryd anmodningen?")) {
        act(t, "cancel", { reason: WITHDRAWN_REASON }, () => toast("Anmodningen er fortrudt."));
      }
    },
    undoSend: (t) => {
      if (window.confirm("Varerne lægges tilbage på jeres lager, og anmodningen lukkes. Fortsæt?")) void undo(t);
    },
  };

  const visible = transfers.filter((t) =>
    filter === "til" ? t.to.slug === mine : filter === "fra" ? t.from.slug === mine : true,
  );
  const now = visible.filter((t) => needsMe(t, sideOf(t, mine)));
  const rest = visible.filter((t) => !needsMe(t, sideOf(t, mine)));
  const requested = rest.filter((t) => t.status === "requested");
  const sent = rest.filter((t) => t.status === "sent");
  const finished = rest.filter((t) => t.status === "received" || t.status === "cancelled");

  const filters: { id: Filter; label: string }[] = mine
    ? [
        { id: "alle", label: "Alle" },
        { id: "til", label: `Til ${STOCK_LABELS[mine]}` },
        { id: "fra", label: `Fra ${STOCK_LABELS[mine]}` },
      ]
    : [];
  const card = (t: Transfer) => <TransferCard key={t.id} t={t} side={sideOf(t, mine)} actions={actions} />;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[32px] font-bold leading-tight tracking-[-0.02em]">Overførsler</h1>
        {filters.length > 0 && (
          <div role="group" aria-label="Retning" className="flex flex-wrap gap-1 rounded-[10px] bg-[#E9ECE7] p-1">
            {filters.map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={filter === f.id}
                onClick={() => setFilter(f.id)}
                className={`min-h-11 rounded-lg px-3.5 text-[14px] ${filter === f.id ? "bg-white font-semibold" : "text-[#3D4842]"}`}
              >
                {f.label}
              </button>
            ))}
          </div>
        )}
      </div>
      {error && (
        <p role="alert" className="rounded-lg bg-[#FDECEC] px-3 py-2 text-[14px] text-[#B42318]">
          {error}
        </p>
      )}

      <section aria-labelledby="til-dig-nu" className="flex flex-col gap-2.5">
        <h2 id="til-dig-nu" className="text-[16px] font-semibold">
          Til dig nu{now.length > 0 ? ` (${now.length})` : ""}
        </h2>
        {now.length === 0 ? (
          <p className="text-[14px] text-[#5E6A63]">Intet venter på dig.</p>
        ) : (
          <div className="grid items-start gap-3 [grid-template-columns:repeat(auto-fill,minmax(min(320px,100%),1fr))]">
            {now.map(card)}
          </div>
        )}
      </section>

      <div className="grid items-start gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(280px,100%),1fr))]">
        <Column title={`Anmodet (${requested.length})`} empty="Ingen åbne anmodninger.">
          {requested.map(card)}
        </Column>
        <Column title={`På vej (${sent.length})`} empty="Intet er på vej.">
          {sent.map(card)}
        </Column>
        <Column title="Modtaget" empty="Ingen afsluttede overførsler de seneste 30 dage.">
          {finished.map(card)}
        </Column>
      </div>
      <p className="text-[13px] text-[#5E6A63]">
        En vare flytter først lager, når den er modtaget. Imens står den som &quot;På vej&quot; og kan ikke sælges nogen steder.
      </p>

      {sending && (
        <SendDialog
          key={sending.id}
          transfer={sending}
          onClose={() => {
            setSending(null);
            refreshCounts();
          }}
        />
      )}
      {receiving && (
        <ScanDialog
          key={receiving.id}
          transfer={receiving}
          onClose={() => {
            setReceiving(null);
            refreshCounts();
          }}
        />
      )}
    </>
  );
}

function Column({ title, empty, children }: { title: string; empty: string; children: React.ReactNode[] }) {
  return (
    <section className="flex min-w-0 flex-col gap-2.5 rounded-xl bg-[#EEF0EC] p-3.5">
      <h2 className="mx-1 text-[15px] font-semibold">{title}</h2>
      {children.length === 0 && <p className="px-1 py-3 text-[14px] text-[#5E6A63]">{empty}</p>}
      {children}
    </section>
  );
}

function statusText(t: Transfer, side: Side): string {
  if (t.status === "requested") return side === "requester" ? `Venter på ${t.from.name}` : "Skal sendes";
  if (t.status === "sent") {
    const progress = receiptProgress(t.lines);
    if (progress.received > 0) return `${progress.received} af ${progress.sent} modtaget`;
    return side === "requester" ? "På vej til jer" : `Sendt, venter på ${t.to.name}`;
  }
  if (t.status === "received") return `Modtaget ${formatWhen(t.receivedAt)}`;
  const kind = cancelKind(t);
  if (kind === "withdrawn") return side === "sender" ? `${t.to.name} fortrød anmodningen` : "Anmodningen er fortrudt";
  if (side !== "sender") return declinedText(t.from.name, t);
  return kind === "undone" ? "Afsendelsen blev fortrudt" : "Afvist";
}

function headingText(t: Transfer, side: Side): string {
  if (t.status === "requested") {
    if (side === "sender") return `${t.to.name} beder om`;
    return side === "requester" ? `Fra ${t.from.name}` : `${t.to.name} beder ${t.from.name} om`;
  }
  if (t.status === "sent") {
    if (side === "requester") return `På vej fra ${t.from.name}`;
    return side === "sender" ? `Til ${t.to.name}` : `${t.from.name} til ${t.to.name}`;
  }
  return `${t.from.name} til ${t.to.name}`;
}

const lineQty = (l: TransferLine) => (l.sentQty > 0 ? l.sentQty : l.qty);

function TransferCard({ t, side, actions }: { t: Transfer; side: Side; actions: Actions }) {
  const cancelled = t.status === "cancelled";
  const meta =
    t.status === "requested"
      ? [formatWhen(t.requestedAt), t.requestedByName]
      : t.status === "sent"
        ? [`sendt ${formatWhen(t.sentAt)}`, t.sentByName]
        : [formatWhen(cancelled ? t.cancelledAt : t.requestedAt), t.receivedByName];
  const canSend = t.status === "requested" && t.can.send && side !== "requester";

  return (
    <article className="flex min-w-0 flex-col gap-2 rounded-xl border border-[#E2E5E0] bg-white p-3.5 text-[14px]">
      <div className="flex items-start justify-between gap-2">
        <span className="font-semibold text-[#1A3D2E]">{statusText(t, side)}</span>
        <span className="shrink-0 text-[12px] text-[#5E6A63]">#{t.number}</span>
      </div>
      <p className="text-[#5E6A63]">{headingText(t, side)}</p>
      <ul className={`flex flex-col gap-1.5 ${cancelled ? "text-[#5E6A63]" : ""}`}>
        {t.lines.map((l) => (
          <li key={l.id}>
            <b className="text-[16px] font-semibold">{lineText(l.description, lineQty(l))}</b>
            {l.imei && <span className="block text-[13px] text-[#5E6A63]">IMEI {maskImei(l.imei)}</span>}
            {canSend && l.senderQty != null && (
              <span className={`block text-[13px] ${l.senderQty < l.qty ? "font-semibold text-[#8A4B08]" : "text-[#5E6A63]"}`}>
                {side === "sender" ? "I har" : `${t.from.name} har`}: {l.senderQty}
              </span>
            )}
          </li>
        ))}
      </ul>
      <p className="text-[13px] text-[#5E6A63]">{meta.filter(Boolean).join(" · ")}</p>
      {t.note && t.status !== "received" && <p className="text-[#3D4842]">&quot;{t.note}&quot;</p>}
      {t.closedShort && <p className="text-[#8A4B08]">Lukket med mangler</p>}
      {cancelled && side === "sender" && cancelKind(t) === "declined" && t.cancelReason && (
        <p className="text-[#5E6A63]">{t.cancelReason}</p>
      )}
      {cancelled && side === "requester" && cancelKind(t) !== "withdrawn" && (
        <Link href={searchHref(t)} className="flex min-h-11 items-center font-semibold text-[#1A3D2E] underline underline-offset-2">
          Prøv en anden butik
        </Link>
      )}
      {canSend && <SendActions t={t} actions={actions} />}
      {t.status === "requested" && !canSend && t.can.cancel && (
        <Button variant="quiet" className="min-h-11 self-start" disabled={actions.busy} onClick={() => actions.withdraw(t)}>
          Fortryd anmodning
        </Button>
      )}
      {t.status === "sent" && <ReceiveActions t={t} side={side} actions={actions} />}
    </article>
  );
}

/** Afsenderens knapper: send det hele med ét tryk, send færre, eller sig nej med en grund. */
function SendActions({ t, actions }: { t: Transfer; actions: Actions }) {
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState<string | null>(null);
  const [note, setNote] = useState("");

  const total = t.lines.reduce((n, l) => n + l.qty, 0);
  // Enheder med IMEI vælges eller scannes i dialogen; kun tilbehør og reservedele kan sendes med ét tryk.
  const oneTap = t.lines.every((l) => !!l.skuProductId);
  const short = t.lines.some((l) => l.senderQty != null && l.senderQty < l.qty);
  const sendable = t.lines.reduce((n, l) => n + Math.min(l.qty, l.senderQty ?? l.qty), 0);

  if (declining) {
    return (
      <div className="flex flex-col gap-2.5">
        <p className="font-semibold">Hvorfor kan I ikke sende?</p>
        <div className="flex flex-wrap gap-2">
          {DECLINE_REASONS.map((r) => (
            <Chip key={r} size="lg" selected={reason === r} onToggle={() => setReason(r)}>
              {r}
            </Chip>
          ))}
        </div>
        <Input
          aria-label="Note (valgfri)"
          placeholder="Note (valgfri)"
          maxLength={250}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className="min-h-11"
        />
        <Button
          variant="primary"
          className="min-h-11 w-full"
          disabled={!reason || actions.busy}
          onClick={() => reason && actions.decline(t, note.trim() ? `${reason}: ${note.trim()}` : reason)}
        >
          Meld tilbage til {t.to.name}
        </Button>
        <Button variant="quiet" className="min-h-11" onClick={() => setDeclining(false)}>
          Tilbage
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {short && sendable === 0 && (
        <p className="text-[13px] text-[#8A4B08]">Systemet viser ingen på lager. Ligger den på hylden, så ret tallet under Optælling.</p>
      )}
      {oneTap && !short && (
        <Button variant="primary" className="min-h-11 w-full" disabled={actions.busy} onClick={() => actions.send(t)}>
          Send {total} stk.
        </Button>
      )}
      {!oneTap && !short && (
        <Button variant="primary" className="min-h-11 w-full" disabled={actions.busy} onClick={() => actions.sendPartly(t)}>
          Pak og send
        </Button>
      )}
      {(short ? sendable > 0 : oneTap && total > 1) && (
        <Button
          variant={short ? "primary" : "secondary"}
          className="min-h-11 w-full"
          disabled={actions.busy}
          onClick={() => actions.sendPartly(t)}
        >
          Send færre
        </Button>
      )}
      <Button variant="secondary" className="min-h-11 w-full" disabled={actions.busy} onClick={() => setDeclining(true)}>
        Kan ikke sende
      </Button>
    </div>
  );
}

function ReceiveActions({ t, side, actions }: { t: Transfer; side: Side; actions: Actions }) {
  const oneTap = t.lines.every((l) => !!l.skuProductId);
  return (
    <div className="flex flex-col gap-2">
      {t.can.receive && side !== "sender" && oneTap && (
        <>
          <Button variant="primary" className="min-h-11 w-full" disabled={actions.busy} onClick={() => actions.receiveAll(t)}>
            Modtaget, alt er der
          </Button>
          <Button variant="secondary" className="min-h-11 w-full" disabled={actions.busy} onClick={() => actions.scan(t)}>
            Noget mangler
          </Button>
        </>
      )}
      {t.can.receive && (side === "sender" || !oneTap) && (
        <Button variant="primary" className="min-h-11 w-full" disabled={actions.busy} onClick={() => actions.scan(t)}>
          Scan og modtag
        </Button>
      )}
      {t.can.cancel && (
        <Button variant="quiet" className="min-h-11 self-start" disabled={actions.busy} onClick={() => actions.undoSend(t)}>
          Fortryd afsendelse
        </Button>
      )}
    </div>
  );
}
