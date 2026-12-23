import { test } from "node:test";
import assert from "node:assert/strict";
import { reviewNotes, reviewOptions, splitText, textRequest, toButtons, translationNotes, translationOptions } from "./text-review.ts";
import { parseAction } from "./wa-buttons.ts";

const review = {
  revised: "x", changes: ['"voçê" → "você"'],
  suggestions: [{ where: "Preciso disso logo.", tip: "Diga até quando", example: "Preciso disso até sexta às 15h." }],
};

test("review notes say where to improve and give an example", () => {
  assert.equal(reviewNotes(review),
    '✏️ *O que corrigi*\n• "voçê" → "você"\n\n💡 *Onde você pode melhorar*\n*1. Diga até quando*\nEstá: "Preciso disso logo."\nExemplo: "Preciso disso até sexta às 15h."');
  assert.equal(reviewNotes({ revised: "x", changes: [], suggestions: [] }), "✅ *Seu texto já estava correto.*");
});

test("translation notes show languages, other ways to say it and tips", () => {
  assert.equal(translationNotes({ from: "Português", to: "Inglês", translation: "See you", alternatives: [{ text: "See you later", when: "Mais casual" }], notes: ["Use com amigos."] }),
    '🌐 *Português → Inglês*\n\n💡 *Outras formas de dizer*\n• "See you later"\n   Mais casual\n\n📝 *Bom saber*\n• Use com amigos.');
});

test("buttons fit WhatsApp, map to a request and are not reminder actions", () => {
  const all = [...toButtons(reviewOptions(review)), ...toButtons(translationOptions)];
  assert.equal(all.length, 5);
  for (const b of all) {
    assert.ok(b.title.length <= 20, b.title);
    assert.ok(textRequest(b.id));
    assert.equal(parseAction(b.id), null);
  }
  assert.ok(!reviewOptions({ ...review, suggestions: [] }).some((o) => o.id === "txt:apply"));
  for (const id of ["act:day", "toString", undefined]) assert.equal(textRequest(id), null);
});

test("long texts are split without losing words", () => {
  const text = Array.from({ length: 1500 }, (_, i) => `palavra${i}`).join(" ");
  const parts = splitText(text);
  assert.ok(parts.length > 1 && parts.every((p) => p.length <= 3900));
  assert.equal(parts.join(" "), text);
  assert.deepEqual(splitText("oi"), ["oi"]);
});
