import { test } from "node:test";
import assert from "node:assert/strict";
import { dateEmoji, emojiFor } from "./topic-emoji.ts";

test("emoji follows the topic of the title", () => {
  const cases: [string, string][] = [
    ["Repetir mantra", "🙏"], ["Oração e Visualização Profissional", "🙏"], ["Agradecer o 876 777 888 520", "🙏"],
    ["Acender uma vela branca e falar para as almas", "🕯️"], ["Mensagem de energia positiva", "✨"], ["Afirmação dos Clientes", "✨"],
    ["Pagar a conta de luz", "🧾"], ["Boleto da internet", "🧾"], ["Gasto mensal de R$ 87,05", "💸"], ["Cobrar R$78 de Sineu", "💰"],
    ['Mandar mensagem para a mãe: "10 Reais para me transferir"', "💰"], ["Mandar mensagem para a Su", "💬"],
    ["Mexer no site do Thor", "🌐"], ["Colocar a opção de Finbot no app da Aura", "📱"], ["Mandar o backup para Luiza", "💾"],
    ["Passagem para o final de ano", "✈️"], ["Prova de Marketing", "📚"], ["Tirar e jogar na natureza o pote", "🌿"],
    ["Reunião Teams", "👥"], ["Comprar roupa nova", "👕"], ["Compras do mês", "🛒"], ["Estudar para a prova", "📚"], ["Dentista", "🦷"], ["Tomar remédio", "💊"], ["Comprar ração do cachorro", "🐾"], ["Ligar para o João", "📞"],
  ];
  for (const [title, want] of cases) assert.equal(emojiFor(title, "📅"), want, title);
});

test("notes decide only when the title says nothing; whole words only", () => {
  assert.equal(emojiFor("Repetir 7 vezes", "📅", "Entrego em tuas mãos. (Salmos 119:76)"), "🙏");
  assert.equal(emojiFor("Mandar mensagem para a Su", "📅", "31,90 Spotify, pagar hoje"), "💬");
  assert.equal(emojiFor("Aprovar o pedido", "📅"), "📅");
  assert.equal(emojiFor("Algo", "✅", null), "✅");
});

test("special dates decide when the subject says nothing", () => {
  assert.equal(emojiFor("Ir na casa da Ana", "⏰", null, "2026-12-25T10:00"), "🎄");
  assert.equal(emojiFor("Pagar boleto", "⏰", null, "2026-12-25"), "🧾");
  assert.equal(emojiFor("Ir na casa da Ana", "⏰", null, "2026-12-23"), "⏰");
  assert.equal(dateEmoji("2027-05-09"), "💐");
  assert.equal(dateEmoji("2027-08-08"), "👔");
  assert.equal(dateEmoji(null), null);
});
