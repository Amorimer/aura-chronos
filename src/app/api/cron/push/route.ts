import webpush from "web-push";
import { createClient } from "@supabase/supabase-js";
import { sendWhatsAppNotice, whatsappConfigured } from "@/lib/whatsapp";
import { noticeButtons, parseRef } from "@/lib/wa-buttons";
import { adminClient, adminConfigured } from "@/lib/supabase/admin";
import { briefText, eventCard, taskCard } from "@/lib/wa-cards";
import { toLocalDate, toLocalDateTime } from "@/lib/time";
import type { EventRow, TaskRow } from "@/lib/types";

type Msg = {
  tag: string; title: string; body: string; urgent: boolean; url: string;
  subs: { endpoint: string; keys: { p256dh: string; auth: string } }[];
  wa?: { phone: string; window: boolean } | null;
  ref?: string | null;
  brief?: { events: number; tasks: number } | null;
  keepalive?: boolean;
};

export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("x-cron-secret") !== secret) {
    return new Response("forbidden", { status: 403 });
  }
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || "mailto:admin@example.com",
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
    process.env.VAPID_PRIVATE_KEY!,
  );
  const { messages } = (await req.json()) as { messages: Msg[] };
  const dead: string[] = [];
  let sent = 0;
  await Promise.all(
    (messages ?? []).flatMap((m) =>
      m.subs.map(async (s) => {
        try {
          await webpush.sendNotification(
            s,
            JSON.stringify({ title: m.title, body: m.body, tag: m.tag, url: m.url, urgent: m.urgent }),
            { TTL: m.urgent ? 600 : 3600, urgency: m.urgent ? "high" : "normal" },
          );
          sent++;
        } catch (err) {
          const code = (err as { statusCode?: number }).statusCode;
          if (code === 404 || code === 410) dead.push(s.endpoint);
        }
      }),
    ),
  );
  let waSent = 0;
  if (whatsappConfigured()) {
    const wa = (messages ?? []).filter((m) => m.wa?.phone);
    const cards = await reminderCards(wa);
    const briefs = await morningBriefs(wa);
    await Promise.all(wa.map(async (m) => {
      // The morning brief is the whole day in one message, with no buttons to tap.
      const brief = m.brief ? briefs.get(m.wa!.phone) : undefined;
      const r = await sendWhatsAppNotice({ to: m.wa!.phone, title: m.title, body: m.body, window: m.wa!.window,
        buttons: brief ? [] : noticeButtons(m.ref, m.brief, m.keepalive), kind: m.brief ? "brief" : "reminder", card: brief ?? cards.get(m.tag) });
      if (r.ok) waSent++;
      else console.error("whatsapp send failed", r.status, JSON.stringify(r.json).slice(0, 300));
    }));
  }
  if (dead.length) {
    const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
    await sb.rpc("mark_push_failed", { p_secret: secret, p_endpoints: dead });
  }
  return Response.json({ sent, waSent, dead: dead.length });
}

/**
 * For a reminder about an event or task, the full card (title, date, time, reminder and the user's notes),
 * the same one sent when it was created, headed by when it is ("Agora", "Em 30 min").
 */
async function reminderCards(messages: Msg[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (!adminConfigured()) return out;
  const refs = messages.filter((m) => !m.brief && !m.keepalive).map((m) => ({ m, r: parseRef(m.ref) })).filter((x) => x.r && x.r.kind !== "r");
  if (!refs.length) return out;
  const db = adminClient();
  const ids = (k: string) => refs.filter((x) => x.r!.kind === k).map((x) => x.r!.id);
  const [ev, tk] = await Promise.all([
    ids("e").length ? db.from("events").select("*").in("id", ids("e")) : Promise.resolve({ data: [] }),
    ids("t").length ? db.from("tasks").select("*").in("id", ids("t")) : Promise.resolve({ data: [] }),
  ]);
  const events = new Map(((ev.data ?? []) as EventRow[]).map((e) => [e.id, e]));
  const tasks = new Map(((tk.data ?? []) as TaskRow[]).map((t) => [t.id, t]));
  const userIds = [...new Set([...events.values(), ...tasks.values()].map((x) => (x as { user_id: string }).user_id))];
  const { data: profiles } = userIds.length ? await db.from("profiles").select("id,timezone").in("id", userIds) : { data: [] };
  const tzOf = new Map(((profiles ?? []) as { id: string; timezone: string }[]).map((p) => [p.id, p.timezone]));
  for (const { m, r } of refs) {
    try {
      const head = `· ${m.body?.trim() || "Agora"}`;
      if (r!.kind === "e" && events.has(r!.id)) {
        const e = events.get(r!.id)!;
        const tz = tzOf.get((e as unknown as { user_id: string }).user_id) || "America/Sao_Paulo";
        const local = (iso: string) => (e.all_day ? toLocalDate(new Date(iso), tz) : toLocalDateTime(new Date(iso), tz));
        out.set(m.tag, eventCard({
          title: e.title, all_day: e.all_day, start: local(e.start_at), end: local(e.end_at), location: e.location, notes: e.notes,
          recurrence: e.recurrence, recurrence_until: e.recurrence_until, remind_minutes: e.remind_minutes, important: e.important,
          remind_at_time: e.all_day ? "09:00" : null,
        }, toLocalDate(new Date(), tz), head));
      } else if (r!.kind === "t" && tasks.has(r!.id)) {
        const t = tasks.get(r!.id)!;
        const tz = tzOf.get((t as unknown as { user_id: string }).user_id) || "America/Sao_Paulo";
        out.set(m.tag, taskCard({ title: t.title, due: t.due_at ? toLocalDateTime(new Date(t.due_at), tz) : null, notes: t.notes, priority: t.priority },
          toLocalDate(new Date(), tz), head));
      }
    } catch (err) {
      console.error("reminder card failed", m.tag, err);
    }
  }
  return out;
}

/** Full morning brief per phone: today's events with notes, every open task, every note, spends to confirm. */
async function morningBriefs(messages: Msg[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (!adminConfigured()) return out;
  const phones = messages.filter((m) => m.brief).map((m) => m.wa!.phone);
  if (!phones.length) return out;
  const db = adminClient();
  const { data: profiles } = await db.from("profiles").select("id,timezone,whatsapp_phone").in("whatsapp_phone", phones);
  for (const p of (profiles ?? []) as { id: string; timezone: string; whatsapp_phone: string }[]) {
    try {
      const tz = p.timezone || "America/Sao_Paulo";
      const today = toLocalDate(new Date(), tz);
      const { data: items } = await db.rpc("wa_day_items", { p_user: p.id });
      const eventIds = ((items ?? []) as { kind: string; id: string }[]).filter((i) => i.kind === "e").map((i) => i.id);
      const [ev, tk, nt, sp] = await Promise.all([
        eventIds.length ? db.from("events").select("*").in("id", eventIds) : Promise.resolve({ data: [] }),
        db.from("tasks").select("title,due_at,notes").eq("user_id", p.id).is("done_at", null).order("due_at", { nullsFirst: false }),
        db.from("notes").select("title,body").eq("user_id", p.id).order("updated_at", { ascending: false }).limit(30),
        db.from("expenses").select("id", { count: "exact", head: true }).eq("user_id", p.id).eq("status", "pendente"),
      ]);
      const timeOf = (iso: string) => toLocalDateTime(new Date(iso), tz).slice(11, 16);
      const events = ((ev.data ?? []) as EventRow[])
        .map((e) => ({
          title: e.title, all_day: e.all_day, location: e.location, notes: e.notes,
          start: e.all_day ? today : `${today}T${timeOf(e.start_at)}`, end: e.all_day ? today : `${today}T${timeOf(e.end_at)}`,
        }))
        .sort((a, b) => (a.all_day === b.all_day ? a.start.localeCompare(b.start) : a.all_day ? -1 : 1));
      out.set(p.whatsapp_phone, briefText({
        today, events,
        tasks: ((tk.data ?? []) as { title: string; due_at: string | null; notes: string | null }[]).map((t) => ({ title: t.title, notes: t.notes, due: t.due_at ? toLocalDateTime(new Date(t.due_at), tz) : null })),
        notes: (nt.data ?? []) as { title: string; body: string }[],
        pendingSpends: sp.count ?? 0,
      }));
    } catch (err) {
      console.error("morning brief failed", p.id, err);
    }
  }
  return out;
}
