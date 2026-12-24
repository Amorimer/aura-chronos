/**
 * The text the user sent after the request, when the assistant saved an item without it.
 * "Coloque na agenda às 11h para repetir esse mantra\n\n<mantra>" → "<mantra>".
 * Only when it is clearly one block of text: a blank line after the request, and no list, hour or
 * date in it (those are usually several items in the same message). Pure: unit tested.
 */
export function leftOutNotes(message: string | undefined, title: string): string | null {
  const m = /^[^\n]*\S[^\n]*\n[ \t]*\n([\s\S]+)$/.exec((message ?? "").replace(/\r\n/g, "\n").trim());
  const body = m?.[1].trim();
  if (!body || body.length < 15) return null;
  if (/^\s*([•\-*]|\d+[.)])\s/m.test(body)) return null;
  if (/\b\d{1,2}\s?(h\b|hs\b|hrs?\b|horas?\b|:\d{2}|\/\d{1,2})/i.test(body)) return null;
  const flat = (s: string) => s.replace(/\s+/g, " ").toLowerCase();
  return flat(title).includes(flat(body)) ? null : body;
}
