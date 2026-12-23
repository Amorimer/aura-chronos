// Text review and translation: what the assistant returns and how it is shown.
// Pure helpers shared by the app cards and WhatsApp.
import type { WaButton } from "./wa-buttons";

/** `where` is the passage as it stands, `tip` what to improve, `example` the passage rewritten. */
export type Suggestion = { where: string; tip: string; example: string };
export type TextReview = { revised: string; changes: string[]; suggestions: Suggestion[] };

/** `text` is another way to say it, `when` the situation it suits. */
export type Alternative = { text: string; when: string };
export type Translation = { from: string; to: string; translation: string; alternatives: Alternative[]; notes: string[] };

const ASKS: Record<string, { title: string; ask: string }> = {
  "txt:formal": { title: "👔 Mais formal", ask: "Reescreva o último texto revisado em um tom mais formal." },
  "txt:short": { title: "✂️ Mais curto", ask: "Reescreva o último texto revisado de um jeito mais curto, sem perder o essencial." },
  "txt:apply": { title: "✨ Aplicar sugestões", ask: "Aplique as sugestões de melhoria ao último texto revisado e me mande a versão final." },
  "tr:formal": { title: "👔 Mais formal", ask: "Refaça a última tradução em um tom mais formal, no mesmo idioma." },
  "tr:casual": { title: "😊 Mais informal", ask: "Refaça a última tradução em um tom mais informal, no mesmo idioma." },
};
const options = (prefix: string) => Object.entries(ASKS).filter(([id]) => id.startsWith(prefix)).map(([id, a]) => ({ id, ...a }));

export function reviewOptions(r: TextReview) {
  return options("txt:").filter((o) => o.id !== "txt:apply" || r.suggestions.length > 0).reverse();
}
export const translationOptions = options("tr:");
export const toButtons = (os: { id: string; title: string }[]): WaButton[] => os.map(({ id, title }) => ({ id, title }));

/** The request behind one of these buttons, or null when the id is not one of them. */
export function textRequest(id: string | null | undefined): string | null {
  return id && Object.hasOwn(ASKS, id) ? ASKS[id].ask : null;
}

const list = (xs: string[]) => xs.map((x) => x.trim()).filter(Boolean).map((x) => `• ${x}`).join("\n");

/** What changed, and where to improve with an example. Sent apart from the text, so the text can be copied clean. */
export function reviewNotes(r: TextReview): string {
  const changes = list(r.changes);
  const parts = [changes ? `✏️ *O que corrigi*\n${changes}` : "✅ *Seu texto já estava correto.*"];
  if (r.suggestions.length) {
    parts.push(`💡 *Onde você pode melhorar*\n${r.suggestions.map((s, i) =>
      `*${i + 1}. ${s.tip.trim()}*\n${s.where.trim() ? `Está: "${s.where.trim()}"\n` : ""}Exemplo: "${s.example.trim()}"`).join("\n\n")}`);
  }
  return parts.join("\n\n");
}

export function translationNotes(t: Translation): string {
  const parts = [`🌐 *${t.from} → ${t.to}*`];
  if (t.alternatives.length) parts.push(`💡 *Outras formas de dizer*\n${t.alternatives.map((a) => `• "${a.text.trim()}"${a.when.trim() ? `\n   ${a.when.trim()}` : ""}`).join("\n")}`);
  const notes = list(t.notes);
  if (notes) parts.push(`📝 *Bom saber*\n${notes}`);
  return parts.join("\n\n");
}

/** Splits a long text into WhatsApp-sized messages, at a paragraph, line or space when possible. Nothing is lost. */
export function splitText(text: string, max = 3900): string[] {
  const out: string[] = [];
  let rest = text.trim();
  while (rest.length > max) {
    const head = rest.slice(0, max);
    const at = [head.lastIndexOf("\n\n"), head.lastIndexOf("\n"), head.lastIndexOf(" ")].find((i) => i > max / 2) ?? max;
    out.push(rest.slice(0, at).trimEnd());
    rest = rest.slice(at).trimStart();
  }
  if (rest) out.push(rest);
  return out;
}
