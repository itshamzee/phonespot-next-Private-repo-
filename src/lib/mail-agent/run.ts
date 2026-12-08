import type Anthropic from "@anthropic-ai/sdk";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import type { InquiryChannel } from "@/lib/supabase/types";
import { STORES } from "@/lib/store-config";
import { ACK_STAFF_NAME, acknowledgementBody, serviceHoursFor, shouldAcknowledge } from "./acknowledge";
import { assessMessage, type AssessOutput } from "./agent";
import { displayNameFor, loadMailboxes, type MailboxConfig } from "./config";
import { digestRecipient, isDigestMail, isDigestReply } from "./digest";
import { insertDraft, markDraft } from "./drafts";
import { folderByRules, folderForAnswered, folderForCategory, folderPath, isContactNotice, isReadOnFiling, pickAnswered, type FolderKey } from "./folders";
import { fetchUnhandled, listInbox, markHandled, markSeen, moveToFolder } from "./imap";
import { ingestInboundEmail } from "./ingest";
import { notifyNeedsHuman } from "./notify";
import { handlingFor } from "./schema";
import { loadMailAgentSettings } from "./settings";
import type { AiDraftRow, Assessment, InboundMail, MailAgentSettings } from "./types";

export interface RunReport {
  runId: string | null;
  fetched: number;
  processed: number;
  drafted: number;
  autoSent: number;
  /** Kvitteringer sendt til kunder, som venter på et menneske. */
  acknowledged: number;
  skipped: number;
  filed: number;
  errors: { mailbox: string; messageId: string; error: string }[];
}

/** Folder moves collected during a run and executed after \Seen, per mailbox. */
type PendingMoves = Map<FolderKey, number[]>;

function queueMove(moves: PendingMoves, key: FolderKey, uid: number): void {
  const list = moves.get(key) ?? [];
  list.push(uid);
  moves.set(key, list);
}

/** Rule-matched folders map onto the agent's categories for the audit column. */
const RULE_CLASSIFICATION: Partial<Record<FolderKey, string>> = {
  nyhedsbreve: "nyhedsbrev_spam",
  leverandoerer: "leverandoer_b2b",
  fragt: "leverandoer_b2b",
  platforme: "leverandoer_b2b",
  oekonomi: "leverandoer_b2b",
  ansoegninger: "andet",
};

/**
 * Move the inbox copy of an inquiry's mails into the customer folder for its
 * category. Called when a draft is approved or discarded, so customer mail
 * stays in INBOX while it is unanswered.
 */
export async function fileInquiryMail(sb: SupabaseClient, inquiryId: string, category: string): Promise<number> {
  const { data: rows } = await sb
    .from("mail_inbound")
    .select("id, mailbox, imap_uid")
    .eq("inquiry_id", inquiryId)
    .is("folder", null)
    .not("imap_uid", "is", null);
  const list = (rows ?? []) as { id: string; mailbox: string; imap_uid: number }[];
  if (!list.length) return 0;
  const key = folderForCategory(category as Parameters<typeof folderForCategory>[0]);
  const boxes = loadMailboxes();
  let moved = 0;
  for (const box of boxes) {
    const mine = list.filter((r) => r.mailbox === box.address);
    if (!mine.length) continue;
    // Answered or dismissed: no longer something a person has to look at.
    await markSeen(box, mine.map((r) => r.imap_uid));
    await moveToFolder(box, mine.map((r) => r.imap_uid), folderPath(key));
    await sb.from("mail_inbound").update({ folder: folderPath(key).join("/") }).in("id", mine.map((r) => r.id));
    moved += mine.length;
  }
  return moved;
}

/**
 * File INBOX conversations that were answered straight from the mail program
 * (the newest mail from that person carries the Answered flag). Keeps INBOX to
 * what is still open, and retires the agent's now pointless pending drafts.
 */
export async function sweepAnswered(sb: SupabaseClient, box: MailboxConfig, now = Date.now()): Promise<number> {
  const picked = pickAnswered(await listInbox(box), now);
  if (!picked.length) return 0;
  const ids = picked.map((e) => e.messageId).filter(Boolean);
  const { data } = ids.length
    ? await sb.from("mail_inbound").select("id, message_id, classification, inquiry_id").in("message_id", ids)
    : { data: [] };
  type Known = { id: string; message_id: string; classification: string | null; inquiry_id: string | null };
  const known = new Map(((data ?? []) as Known[]).map((r) => [r.message_id, r]));

  const byFolder = new Map<FolderKey, typeof picked>();
  for (const e of picked) {
    const key = folderForAnswered(e, known.get(e.messageId)?.classification ?? null);
    byFolder.set(key, [...(byFolder.get(key) ?? []), e]);
  }
  for (const [key, list] of byFolder) {
    await moveToFolder(box, list.map((e) => e.uid), folderPath(key));
    const rowIds = list.map((e) => known.get(e.messageId)?.id).filter((id): id is string => Boolean(id));
    if (rowIds.length) await sb.from("mail_inbound").update({ folder: folderPath(key).join("/") }).in("id", rowIds);
  }
  const inquiryIds = [...new Set(picked.map((e) => known.get(e.messageId)?.inquiry_id).filter((id): id is string => Boolean(id)))];
  if (inquiryIds.length) {
    await sb
      .from("ai_drafts")
      .update({ status: "discarded", reviewed_by: "Besvaret fra mailprogrammet", reviewed_at: new Date(now).toISOString() })
      .in("inquiry_id", inquiryIds)
      .eq("status", "pending");
  }
  return picked.length;
}

/**
 * Phase 2 switch: only mailboxes and categories the owner has enabled, and only
 * clean, confident drafts. A draft that repeats an amount only the customer
 * wrote (not a lookup, not a colleague) is never sent without a person.
 */
export function decideAutoSend(
  a: Assessment,
  s: MailAgentSettings,
  ctx: { mailbox: string; customerOnlyAmounts: number[] },
): boolean {
  return (
    s.enabled &&
    !a.needs_human &&
    a.draft !== null &&
    a.confidence >= s.minConfidence &&
    s.autoSendCategories.includes(a.category) &&
    s.autoSendMailboxes.includes(ctx.mailbox.toLowerCase()) &&
    ctx.customerOnlyAmounts.length === 0
  );
}

type ThreadMessage = { sender: "customer" | "staff"; body: string; created_at: string };

async function storeDraft(
  sb: SupabaseClient,
  inquiryId: string,
  inquiryMessageId: string,
  out: AssessOutput,
): Promise<AiDraftRow> {
  await sb.from("contact_inquiries").update({ category: out.assessment.category }).eq("id", inquiryId);
  return insertDraft(sb, {
    inquiry_id: inquiryId,
    trigger_message_id: inquiryMessageId,
    category: out.assessment.category,
    needs_human: out.assessment.needs_human,
    reason: out.assessment.reason,
    summary: out.assessment.summary,
    draft_subject: out.assessment.draft?.subject ?? null,
    draft_body: out.assessment.draft?.body ?? null,
    lookups: out.lookups,
    confidence: out.assessment.confidence,
    model: out.model,
    input_tokens: out.usage.input,
    output_tokens: out.usage.output,
  });
}

/**
 * Assess the latest customer message on an existing inquiry thread and store a
 * draft. Used by the Resend webhook and by the poller for replies on known threads.
 */
export async function assessAndDraft(
  sb: SupabaseClient,
  args: {
    inquiryId: string;
    inquiryMessageId: string;
    senderEmail: string;
    senderName: string | null;
    mailbox: string;
    subject: string;
  },
  anthropic?: Anthropic,
): Promise<{ draft: AiDraftRow; assessment: Assessment; customerOnlyAmounts: number[] }> {
  const { data: msgs } = await sb
    .from("inquiry_messages")
    .select("sender, body, created_at, is_internal")
    .eq("inquiry_id", args.inquiryId)
    .order("created_at", { ascending: true });
  // Interne noter er kun til personalet og må aldrig nå modellen.
  const thread = ((msgs ?? []) as (ThreadMessage & { is_internal?: boolean | null })[])
    .filter((m) => !m.is_internal)
    .map(({ sender, body, created_at }) => ({ sender, body, created_at })) as ThreadMessage[];
  const { data: inquiryRow, error: channelError } = await sb
    .from("contact_inquiries")
    .select("channel")
    .eq("id", args.inquiryId)
    .maybeSingle();
  // Fail closed: without a known channel the sender is not treated as verified.
  let channel: InquiryChannel = "messenger";
  if (channelError || !inquiryRow) {
    console.error(`[mail-agent] kanal ikke fundet for henvendelse ${args.inquiryId}: ${channelError?.message ?? "ingen række"}`);
  } else {
    channel = (inquiryRow.channel as InquiryChannel | null | undefined) ?? "email";
  }
  const latest = thread.length ? thread[thread.length - 1].body : "";
  const out = await assessMessage(
    {
      supabase: sb,
      senderEmail: args.senderEmail,
      channel,
      senderName: args.senderName,
      mailbox: args.mailbox,
      displayName: displayNameFor(args.mailbox),
      subject: args.subject,
      thread: thread.slice(0, -1),
      latest,
    },
    anthropic,
  );
  const draft = await storeDraft(sb, args.inquiryId, args.inquiryMessageId, out);
  return { draft, assessment: out.assessment, customerOnlyAmounts: out.customerOnlyAmounts };
}

async function assessRaw(sb: SupabaseClient, mail: InboundMail, box: MailboxConfig, anthropic?: Anthropic): Promise<AssessOutput> {
  return assessMessage(
    {
      supabase: sb,
      senderEmail: mail.fromEmail,
      channel: "email",
      senderName: mail.fromName,
      mailbox: box.address,
      displayName: box.displayName,
      subject: mail.subject,
      thread: [],
      latest: mail.text + (mail.attachments.length ? `\n\n[Bilag: ${mail.attachments.join(", ")}]` : ""),
    },
    anthropic,
  );
}

async function finishInbound(sb: SupabaseClient, id: string, patch: Record<string, unknown>): Promise<void> {
  await sb
    .from("mail_inbound")
    .update({ ...patch, processed_at: new Date().toISOString(), error: null })
    .eq("id", id);
}

async function afterAssessment(
  sb: SupabaseClient,
  box: MailboxConfig,
  mail: InboundMail,
  inquiryId: string,
  draft: AiDraftRow,
  assessment: Assessment,
  settings: MailAgentSettings,
  report: RunReport,
  extra: { customerOnlyAmounts: number[]; newThread: boolean },
): Promise<void> {
  const mailbox = box.address.toLowerCase();
  // The owner's own mailbox: sort only. The draft is kept out of the queue and the overview.
  if (settings.sortOnlyMailboxes.includes(mailbox)) {
    if (draft.status === "pending") {
      await markDraft(sb, draft.id, { status: "discarded", reviewed_by: "Kun sortering", reviewed_at: new Date().toISOString() });
    }
    return;
  }
  if (draft.draft_body) report.drafted++;
  let autoSent = false;
  if (decideAutoSend(assessment, settings, { mailbox, customerOnlyAmounts: extra.customerOnlyAmounts }) && draft.draft_body) {
    // Lazy: send-reply pulls in Resend and React Email, which the poll path rarely needs.
    const { sendInquiryReply } = await import("@/lib/inquiries/send-reply");
    await sendInquiryReply(sb, {
      inquiryId,
      body: draft.draft_body,
      staffName: "PhoneSpot assistent",
      subjectOverride: draft.draft_subject ?? undefined,
    });
    await markDraft(sb, draft.id, {
      status: "auto_sent",
      final_body: draft.draft_body,
      sent_at: new Date().toISOString(),
      reviewed_by: "auto",
    });
    report.autoSent++;
    autoSent = true;
  } else if (assessment.needs_human) {
    await notifyNeedsHuman({ inquiryId, summary: assessment.summary, mailbox: box.address, from: mail.fromEmail });
  }

  // No answer from the assistant: tell the customer a person will reply within opening hours.
  const ack = shouldAcknowledge({
    settings,
    mailbox,
    category: assessment.category,
    newThread: extra.newThread,
    autoSent,
    fromEmail: mail.fromEmail,
    subject: mail.subject,
    listUnsubscribe: mail.listUnsubscribe,
  });
  if (ack) {
    try {
      await sendAcknowledgement(sb, { inquiryId, box });
      report.acknowledged++;
    } catch (err) {
      // A failed receipt must not block the mail itself: it stays in the queue for a person.
      report.errors.push({ mailbox: box.address, messageId: mail.messageId, error: `kvittering: ${(err as Error).message}` });
    }
  }
}

/** Sends the receipt once per thread, from the mailbox the customer wrote to. */
async function sendAcknowledgement(sb: SupabaseClient, args: { inquiryId: string; box: MailboxConfig }): Promise<void> {
  const { data: earlier } = await sb
    .from("inquiry_messages")
    .select("id")
    .eq("inquiry_id", args.inquiryId)
    .eq("staff_name", ACK_STAFF_NAME)
    .limit(1);
  if (earlier && earlier.length > 0) return;
  const store = args.box.storeId ? STORES[args.box.storeId] : STORES.vejle;
  const { sendInquiryReply } = await import("@/lib/inquiries/send-reply");
  await sendInquiryReply(sb, {
    inquiryId: args.inquiryId,
    body: acknowledgementBody({ hours: serviceHoursFor(args.box.storeId), phone: store.phone, now: new Date() }),
    staffName: ACK_STAFF_NAME,
    kind: "acknowledgement",
  });
}

/**
 * Handles one mail. Returns true when the mail is noise that should be marked
 * read; false leaves it unread so a person sees it as new.
 */
async function processMail(
  sb: SupabaseClient,
  box: MailboxConfig,
  mail: InboundMail,
  settings: MailAgentSettings,
  report: RunReport,
  moves: PendingMoves,
  anthropic?: Anthropic,
): Promise<boolean> {
  const { data: existing } = await sb
    .from("mail_inbound")
    .select("id, processed_at, inquiry_id, inquiry_message_id")
    .eq("message_id", mail.messageId)
    .maybeSingle();
  const ctx = { mailbox: box.address, polled: loadMailboxes().map((b) => b.address) };
  const ruleFolder = folderByRules({ fromEmail: mail.fromEmail, subject: mail.subject, listUnsubscribe: mail.listUnsubscribe }, ctx);
  if (existing?.processed_at) {
    report.skipped++;
    // Same mail delivered to a second mailbox (store + info): file this copy as well.
    if (ruleFolder) {
      queueMove(moves, ruleFolder, mail.uid);
      return isReadOnFiling(ruleFolder);
    }
    return false;
  }

  let inboundId = existing?.id as string | undefined;
  if (!inboundId) {
    const { data, error } = await sb
      .from("mail_inbound")
      .insert({
        mailbox: box.address,
        imap_uid: mail.uid,
        message_id: mail.messageId,
        from_email: mail.fromEmail,
        from_name: mail.fromName,
        subject: mail.subject,
        received_at: mail.date.toISOString(),
      })
      .select("id")
      .single();
    if (error || !data) throw new Error(`mail_inbound: ${error?.message ?? "insert fejlede"}`);
    inboundId = data.id as string;
  }

  // The agent's own overview in the owner's inbox: stays unread, never assessed.
  if (isDigestMail(mail)) {
    await finishInbound(sb, inboundId, { classification: "system_notifikation" });
    report.processed++;
    return false;
  }

  // The owner's answer to an overview: carry it out, then file the answer.
  if (isDigestReply(mail, digestRecipient())) {
    // Lazy: pulls in the send path (Resend, React Email), which most polls never need.
    const { handleDigestReply } = await import("./digest-reply");
    const result = await handleDigestReply(sb, mail, anthropic);
    if (result.handled) {
      await finishInbound(sb, inboundId, { classification: "system_notifikation", folder: folderPath("notifikationer_andet").join("/") });
      queueMove(moves, "notifikationer_andet", mail.uid);
      report.processed++;
      report.autoSent += result.sent;
      return true;
    }
  }

  // Ingested on an earlier run but the agent step failed: resume there, no second message row.
  if (existing?.inquiry_id && existing?.inquiry_message_id) {
    const r = await assessAndDraft(
      sb,
      {
        inquiryId: existing.inquiry_id as string,
        inquiryMessageId: existing.inquiry_message_id as string,
        senderEmail: mail.fromEmail,
        senderName: mail.fromName,
        mailbox: box.address,
        subject: mail.subject,
      },
      anthropic,
    );
    await afterAssessment(sb, box, mail, existing.inquiry_id as string, r.draft, r.assessment, settings, report, {
      customerOnlyAmounts: r.customerOnlyAmounts,
      // A retry after a failed agent step: never a second receipt.
      newThread: false,
    });
    await finishInbound(sb, inboundId, { classification: r.assessment.category });
    report.processed++;
    return false;
  }

  // A contact-form message a person must answer: stays unread in INBOX, no model call.
  if (isContactNotice(mail, ctx)) {
    await finishInbound(sb, inboundId, { classification: "system_notifikation" });
    report.processed++;
    return false;
  }

  // Cheap filing first: our own notifications, shipping, suppliers, platforms,
  // newsletters and applications never reach Claude and go straight to a folder.
  if (ruleFolder) {
    const classification = mail.fromEmail.endsWith("@phonespot.dk") ? "system_notifikation" : (RULE_CLASSIFICATION[ruleFolder] ?? "system_notifikation");
    await finishInbound(sb, inboundId, { classification, folder: folderPath(ruleFolder).join("/") });
    queueMove(moves, ruleFolder, mail.uid);
    report.processed++;
    return isReadOnFiling(ruleFolder);
  }

  // First pass on the raw mail decides whether it becomes an inquiry at all.
  const first = await assessRaw(sb, mail, box, anthropic);
  if (!handlingFor(first.assessment.category).createInquiry) {
    const key = folderForCategory(first.assessment.category);
    await finishInbound(sb, inboundId, { classification: first.assessment.category, folder: folderPath(key).join("/") });
    queueMove(moves, key, mail.uid);
    report.processed++;
    return isReadOnFiling(key);
  }

  const ingest = await ingestInboundEmail(sb, {
    fromEmail: mail.fromEmail,
    fromName: mail.fromName,
    subject: mail.subject,
    text: mail.text + (mail.attachments.length ? `\n\n[Bilag: ${mail.attachments.join(", ")}]` : ""),
    inReplyTo: mail.inReplyTo,
    messageId: mail.messageId,
    mailbox: box.address,
    storeId: box.storeId,
  });
  await sb
    .from("mail_inbound")
    .update({ inquiry_id: ingest.inquiryId, inquiry_message_id: ingest.inquiryMessageId })
    .eq("id", inboundId);

  // A fresh thread reuses the first assessment (it already saw the whole mail and did its lookups).
  // A reply on a known thread is assessed again with the thread as context.
  let assessment = first.assessment;
  let customerOnlyAmounts = first.customerOnlyAmounts;
  let draft: AiDraftRow;
  if (ingest.created) {
    draft = await storeDraft(sb, ingest.inquiryId, ingest.inquiryMessageId, first);
  } else {
    const r = await assessAndDraft(
      sb,
      {
        inquiryId: ingest.inquiryId,
        inquiryMessageId: ingest.inquiryMessageId,
        senderEmail: mail.fromEmail,
        senderName: mail.fromName,
        mailbox: box.address,
        subject: mail.subject,
      },
      anthropic,
    );
    assessment = r.assessment;
    customerOnlyAmounts = r.customerOnlyAmounts;
    draft = r.draft;
  }

  await afterAssessment(sb, box, mail, ingest.inquiryId, draft, assessment, settings, report, {
    customerOnlyAmounts,
    newThread: ingest.created,
  });
  await finishInbound(sb, inboundId, { classification: assessment.category });
  report.processed++;
  return false;
}

function isStopWorthy(message: string): boolean {
  // Auth, rate limit, or an empty credit balance: the whole run will fail the
  // same way, so stop early instead of burning a call per mail.
  return /\b(401|429)\b|authentication|rate limit|invalid x-api-key|credit balance/i.test(message);
}

/**
 * One poll of every configured mailbox. A mail gets the agent keyword only
 * after it has been processed, so anything that fails is picked up again on
 * the next run. Customer mail is left unread: unread means nobody has dealt
 * with it yet.
 */
export async function runMailAgent(
  opts: { maxMails?: number; timeBudgetMs?: number; dryRun?: boolean; supabase?: SupabaseClient; anthropic?: Anthropic } = {},
): Promise<RunReport> {
  const started = Date.now();
  const maxMails = opts.maxMails ?? 15;
  const budget = opts.timeBudgetMs ?? 240_000;
  const sb = opts.supabase ?? createAdminClient();
  const report: RunReport = { runId: null, fetched: 0, processed: 0, drafted: 0, autoSent: 0, acknowledged: 0, skipped: 0, filed: 0, errors: [] };
  const boxes = loadMailboxes();
  const settings = await loadMailAgentSettings(sb);

  if (!settings.enabled && !opts.dryRun) return report;

  if (!opts.dryRun) {
    const { data } = await sb
      .from("mail_agent_runs")
      .insert({ mailboxes: boxes.map((b) => b.address) })
      .select("id")
      .single();
    report.runId = (data?.id as string) ?? null;
  }

  let remaining = maxMails;
  outer: for (const box of boxes) {
    if (remaining <= 0 || Date.now() - started > budget) break;

    let mails: InboundMail[] = [];
    try {
      mails = await fetchUnhandled(box, remaining);
    } catch (err) {
      report.errors.push({ mailbox: box.address, messageId: "-", error: `IMAP: ${(err as Error).message}` });
      continue;
    }
    report.fetched += mails.length;

    const handled: number[] = [];
    const read: number[] = [];
    const moves: PendingMoves = new Map();
    for (const mail of mails) {
      if (Date.now() - started > budget) break;
      try {
        if (opts.dryRun) {
          const out = await assessRaw(sb, mail, box, opts.anthropic);
          const a = out.assessment;
          console.log(
            `\n[${box.address}] ${mail.fromEmail} · ${mail.subject}\n  → ${a.category} · needs_human=${a.needs_human} · ${a.confidence}\n  ${a.summary}\n  ${a.reason}\n  opslag: ${out.lookups.map((l) => `${l.tool}=${l.hits}`).join(", ") || "ingen"}\n${a.draft ? `\n${a.draft.body}\n` : ""}`,
          );
        } else {
          const markRead = await processMail(sb, box, mail, settings, report, moves, opts.anthropic);
          handled.push(mail.uid);
          if (markRead) read.push(mail.uid);
        }
        remaining--;
      } catch (err) {
        const message = (err as Error).message;
        report.errors.push({ mailbox: box.address, messageId: mail.messageId, error: message });
        if (!opts.dryRun) {
          await sb.from("mail_inbound").update({ error: message }).eq("message_id", mail.messageId);
        }
        if (isStopWorthy(message)) {
          console.error(`[mail-agent] stopper koerslen: ${message}`);
          if (!opts.dryRun && handled.length) await markHandledSafely(box, handled, read, report);
          if (!opts.dryRun) await applyMoves(box, moves, report);
          break outer;
        }
      }
    }
    if (!opts.dryRun && handled.length) await markHandledSafely(box, handled, read, report);
    if (!opts.dryRun) await applyMoves(box, moves, report);
    if (!opts.dryRun) {
      try {
        report.filed += await sweepAnswered(sb, box);
      } catch (err) {
        report.errors.push({ mailbox: box.address, messageId: "-", error: `sweep: ${(err as Error).message}` });
      }
    }
  }

  if (report.runId) {
    await sb
      .from("mail_agent_runs")
      .update({
        finished_at: new Date().toISOString(),
        fetched: report.fetched,
        processed: report.processed,
        drafted: report.drafted,
        auto_sent: report.autoSent,
        errors: report.errors,
      })
      .eq("id", report.runId);
  }
  return report;
}

async function applyMoves(box: MailboxConfig, moves: PendingMoves, report: RunReport): Promise<void> {
  for (const [key, uids] of moves) {
    try {
      await moveToFolder(box, uids, folderPath(key));
      report.filed += uids.length;
    } catch (err) {
      report.errors.push({ mailbox: box.address, messageId: "-", error: `move ${key}: ${(err as Error).message}` });
    }
  }
  moves.clear();
}

async function markHandledSafely(box: MailboxConfig, uids: number[], read: number[], report: RunReport): Promise<void> {
  try {
    await markHandled(box, uids, read);
  } catch (err) {
    report.errors.push({ mailbox: box.address, messageId: "-", error: `markHandled: ${(err as Error).message}` });
  }
}
