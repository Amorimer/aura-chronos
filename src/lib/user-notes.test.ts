import { test } from "node:test";
import assert from "node:assert/strict";
import { leftOutNotes } from "./user-notes.ts";

const MANTRA = "Todas as vezes que alguém menciona o meu nome, eu recebo Energia Positiva em Forma de Prosperidade, Saúde,  Riqueza e Amor.\n♒️☀️🍀💰❤️";

test("the text after the request becomes the notes, word for word", () => {
  assert.equal(leftOutNotes(`Coloque na agenda diária as 11 horas da manhã. Para repetir esse mantra\n\n${MANTRA}`, "Repetir mantra"), MANTRA);
});

test("nothing to add: single line, text already in the title, or several items", () => {
  assert.equal(leftOutNotes("Dentista quinta às 15h", "Dentista"), null);
  assert.equal(leftOutNotes(undefined, "Dentista"), null);
  assert.equal(leftOutNotes("Mandar mensagem às 9h para Lineu\n\nOi tio, bom dia, tudo bem?", 'Mandar mensagem para Lineu: "Oi tio, bom dia, tudo bem?"'), null);
  assert.equal(leftOutNotes("Dentista quinta às 15h\n\nReunião com a Ana sexta às 10h", "Dentista"), null);
  assert.equal(leftOutNotes("Coloque na agenda\n\n- comprar pão\n- levar o cachorro", "Comprar pão"), null);
});
