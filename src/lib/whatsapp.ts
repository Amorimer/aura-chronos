// WhatsApp Cloud API (official, by Meta). One business number sends to each user who linked their own WhatsApp.
import { emojiFor } from "./topic-emoji";
import { toLocalDate } from "./time";
import { toWhatsApp } from "./rich-text";
import { templateMessage } from "./wa-templates";
import type { WaButton } from "./wa-buttons";
export type { WaButton };
// Inside the 24h customer-service window a free-form text goes out; outside it Meta only accepts an approved template.

const API = `https://graph.facebook.com/${process.env.WHATSAPP_API_VERSION || "v23.0"}`;

export function whatsappConfigured() {
  return !!(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID);
}

// Brazilian mobiles: WhatsApp IDs often drop the 9th digit (55 21 6515-8676), but the
// test number's allowed list and the API expect it (55 21 96515-8676). Put it back.
export function normalizeTo(to: string) {
  const d = to.replace(/\D/g, "");
  if (/^55\d{2}[6-9]\d{7}$/.test(d)) return d.slice(0, 4) + "9" + d.slice(4);
  return d;
}

async function post(body: { to: string } & Record<string, unknown>) {
  body = { ...body, to: normalizeTo(body.to) };
  const res = await fetch(`${API}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", ...(body as object) }),
  });
  const json = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, json };
}

/** Blue ticks plus the "typing…" indicator while the assistant thinks. */
export async function markReadTyping(messageId: string) {
  await fetch(`${API}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", status: "read", message_id: messageId, typing_indicator: { type: "text" } }),
  }).catch(() => {});
}

/** Downloads a photo, voice note or document someone sent us. */
export async function downloadMedia(mediaId: string): Promise<{ data: Uint8Array; mediaType: string } | null> {
  const auth = { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}` };
  const meta = await fetch(`${API}/${mediaId}`, { headers: auth }).then((r) => r.json()).catch(() => null);
  if (!meta?.url) return null;
  if (meta.file_size && meta.file_size > 15_000_000) return null;
  const res = await fetch(meta.url, { headers: auth });
  if (!res.ok) return null;
  return { data: new Uint8Array(await res.arrayBuffer()), mediaType: (meta.mime_type || "application/octet-stream").split(";")[0] };
}

// preview_url off: links stay clickable without the big site card (logo, title) above the text.
export async function sendWhatsAppText(to: string, text: string) {
  return post({ to, type: "text", text: { body: toWhatsApp(text).slice(0, 4000), preview_url: false } });
}


/** Up to 3 reply buttons under a text. Only inside the 24h window. */
export async function sendWhatsAppButtons(to: string, text: string, buttons: WaButton[]) {
  if (!buttons.length) return sendWhatsAppText(to, text);
  return post({
    to, type: "interactive",
    interactive: {
      type: "button",
      body: { text: toWhatsApp(text).slice(0, 1024) },
      action: { buttons: buttons.slice(0, 3).map((b) => ({ type: "reply", reply: { id: b.id.slice(0, 256), title: b.title.slice(0, 20) } })) },
    },
  });
}

/** A message with one "Compartilhar" button that opens WhatsApp's forward screen with the same text. */
export async function sendWhatsAppShareCard(to: string, text: string) {
  const body = toWhatsApp(text).slice(0, 1024);
  const r = await post({
    to, type: "interactive",
    interactive: {
      type: "cta_url",
      body: { text: body },
      action: { name: "cta_url", parameters: { display_text: "↪ Compartilhar", url: `https://wa.me/?text=${encodeURIComponent(body.slice(0, 700))}` } },
    },
  });
  if (r.ok) return r;
  console.error("share card refused, sending plain text", r.status, JSON.stringify(r.json).slice(0, 300));
  return sendWhatsAppText(to, text);
}

/** A list the user opens with one button and picks one row from (up to 10 rows). */
export async function sendWhatsAppList(to: string, text: string, button: string, rows: { id: string; title: string; description?: string }[]) {
  return post({
    to, type: "interactive",
    interactive: {
      type: "list",
      body: { text: toWhatsApp(text).slice(0, 1024) },
      action: {
        button: button.slice(0, 20),
        sections: [{ title: "Hoje", rows: rows.slice(0, 10).map((r) => ({ id: r.id.slice(0, 200), title: r.title.slice(0, 24), ...(r.description ? { description: r.description.slice(0, 72) } : {}) })) }],
      },
    },
  });
}

/**
 * A reminder or the morning brief. `window` says whether the user wrote to us in the last ~24h.
 * Inside the window: free-form text with reply buttons (free). Outside: nothing, unless
 * WHATSAPP_TEMPLATES_ON=1, then an approved template (see wa-templates.ts); Meta charges per template sent.
 */
export async function sendWhatsAppNotice(opts: {
  to: string; title: string; body: string; url?: string; window: boolean; buttons?: WaButton[]; kind?: "reminder" | "brief";
  /** Full card (title, date, time, reminder, notes). Sent instead of the short title + body text. */
  card?: string | null;
}) {
  if (opts.window) {
    const emoji = opts.card?.split(" *")[0] || emojiFor(opts.title, "⏰", opts.body, toLocalDate(new Date(), "America/Sao_Paulo"));
    const text = opts.card || `${emoji} *${opts.title}*${opts.body ? `\n${opts.body}` : ""}`;
    if (!opts.buttons?.length) return sendWhatsAppText(opts.to, text);
    // Button messages hold up to 1024 characters. A longer card goes in full as text, then the buttons.
    if (text.length <= 1000) return sendWhatsAppButtons(opts.to, text, opts.buttons);
    const r = await sendWhatsAppText(opts.to, text);
    if (!r.ok) return r;
    return sendWhatsAppButtons(opts.to, `${emoji} *${opts.title.slice(0, 200)}*`, opts.buttons);
  }
  // Beta: zero cost. Templates are billed per message, so they only go out when explicitly turned on.
  if (process.env.WHATSAPP_TEMPLATES_ON !== "1") return { ok: false, status: 0, json: { skipped: "window closed; paid templates off (set WHATSAPP_TEMPLATES_ON=1 to enable)" } };
  return post({ to: opts.to, type: "template", template: templateMessage(opts.kind ?? "reminder", opts.title, opts.body, opts.buttons ?? []) });
}

/** Meta signs every webhook call with the app secret (X-Hub-Signature-256). */
export async function validSignature(raw: string, header: string | null) {
  const secret = process.env.META_APP_SECRET;
  if (!secret || !header?.startsWith("sha256=")) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(raw)));
  const hex = Array.from(sig, (b) => b.toString(16).padStart(2, "0")).join("");
  const given = header.slice(7);
  if (given.length !== hex.length) return false;
  let diff = 0;
  for (let i = 0; i < hex.length; i++) diff |= hex.charCodeAt(i) ^ given.charCodeAt(i);
  return diff === 0;
}
