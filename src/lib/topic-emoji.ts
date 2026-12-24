// The emoji that opens a card, chosen by what the item is about. No AI call: it costs nothing and
// also works for items saved before this existed. Pure: unit tested.
// Text is compared in lowercase and without accents. The first topic that matches wins, so specific
// topics come before generic ones ("mensagem", "ligar").
const TOPICS: [RegExp, string][] = [
  [/\b(aniversarios?|parabens)\b/, "🎂"],
  [/\b(velas?|almas?)\b/, "🕯️"],
  [/\b(orar|rezar|reza|oracao|oracoes|preces?|mantras?|salmos?|deus|jesus|biblia|missa|culto|igreja|terco|novena|bencaos?|espiritual\w*|gratidao|agradecer|agradecimento|orixas?|umbanda|santos?|santa)\b/, "🙏"],
  [/\b(meditar|meditacao|yoga|ioga|respiracao)\b/, "🧘"],
  [/\b(afirmacao|afirmacoes|energia positiva|visualizacao|manifestar|lei da atracao|prosperidade)\b/, "✨"],
  [/\b(remedios?|comprimidos?|antibiotico|vitaminas?|farmacia)\b/, "💊"],
  [/\bdentista\b/, "🦷"],
  [/\b(vacinas?|vacinar|exame de sangue)\b/, "💉"],
  [/\b(medic[oa]s?|consultas?|exames?|postinho|hospital|clinica|psicolog[oa]|terapia|fisioterapia)\b/, "🩺"],
  [/\b(contas? (de|da|do) (luz|agua|gas|telefone|celular|internet|casa)|contas (a|para|pra) pagar|pagar (as |a |o )?(contas?|luz|agua|gas|internet|aluguel|condominio)|boletos?|faturas?|aluguel|condominio|impostos?|iptu|ipva|das do mei)\b/, "🧾"],
  [/\b(gastos?|despesas?)\b/, "💸"],
  [/\b(cartao de credito|banco|bancari[oa])\b/, "🏦"],
  [/(r\$|\b(dinheiro|pagar|pagamentos?|cobrar|cobranca|pix|transferir|transferencia|receber|salario|reais|investir|investimentos?|poupanca|emprestimo)\b)/, "💰"],
  [/\b(backup|pen ?drive|hd externo)\b/, "💾"],
  [/\b(computador|notebook|pc|impressora|imprimir|formatar)\b/, "💻"],
  [/\b(sites?|website|dominio|hospedagem|wordpress)\b/, "🌐"],
  [/\b(app|aplicativos?|celular)\b/, "📱"],
  [/\b(artes?|design|logo|logotipo|desenh\w*|ilustra\w*|pintar|banner|flyer)\b/, "🖌️"],
  [/\b(fotos?|fotografia|ensaio|gravar|videos?)\b/, "📸"],
  [/\b(instagram|facebook|tiktok|linkedin|redes sociais|postar|posts?|publicar)\b/, "📣"],
  [/\b(provas?|vestibular|enem|estudar|estudos?|aulas?|faculdade|curso|escola|matricula|tcc|trabalho da faculdade)\b/, "📚"],
  [/\b(ler|leitura|livros?)\b/, "📖"],
  [/\b(voo|viagem|viajar|aeroporto|passagem|passagens|hotel|ferias)\b/, "✈️"],
  [/\b(onibus|rodoviaria)\b/, "🚌"],
  [/\b(carro|oficina|mecanico|gasolina|uber|detran|cnh)\b/, "🚗"],
  [/\b(academia|treinos?|treinar|corrida|correr|caminhada|musculacao)\b/, "🏋️"],
  [/\b(futebol|jogo do|partida)\b/, "⚽"],
  [/\b(cachorr\w*|gat(o|a|os|as|inho|inha)|pet|racao|veterinari[oa]|banho e tosa)\b/, "🐾"],
  [/\b(roupas?|camisas?|camisetas?|blusas?|calcas?|vestidos?|saias?|bermudas?|casacos?|jaquetas?|uniforme|costureira|passar roupa)\b/, "👕"],
  [/\b(tenis|sapatos?|sandalias?|chinelos?)\b/, "👟"],
  [/\b(presentes?)\b/, "🎁"],
  [/\b(mercado|supermercado|feira|compras?|comprar|loja|shopping)\b/, "🛒"],
  [/\b(almoco|almocar|jantar|janta|restaurante|churrasco|pizza|lanche)\b/, "🍽️"],
  [/\b(cafe)\b/, "☕"],
  [/\b(cozinhar|receita|bolo)\b/, "🍳"],
  [/\b(limpar|limpeza|faxina|lavar|arrumar|lixo)\b/, "🧹"],
  [/\b(conserto|consertar|obra|reforma|eletricista|encanador|instalar)\b/, "🔧"],
  [/\b(natureza|plantas?|jardim|regar)\b/, "🌿"],
  [/\b(cinema|filmes?|series?|teatro)\b/, "🎬"],
  [/\b(show|musica|ensaiar|violao)\b/, "🎵"],
  [/\b(festa|casamento|comemorar|comemoracao|balada)\b/, "🎉"],
  [/\b(natal|ceia)\b/, "🎄"],
  [/\b(praia|piscina)\b/, "🏖️"],
  [/\b(cabelo|barbeiro|barbearia|salao|manicure|unhas?)\b/, "💇"],
  [/\b(correios?|encomenda|entrega|entregar|pacote)\b/, "📦"],
  [/\b(documentos?|contrato|cartorio|assinar|rg|cpf|passaporte|curriculo)\b/, "📄"],
  [/\b(entrevista|emprego|vagas?|trabalho|expediente|clientes?|projetos?)\b/, "💼"],
  [/\b(reuniao|reunioes|call|meet|teams|zoom)\b/, "👥"],
  [/\b(e-?mails?)\b/, "📧"],
  [/\b(ligar para|ligar pra|ligar pro|ligacao|telefonar|telefonema)\b/, "📞"],
  [/\b(mensagem|mensagens|whats|whatsapp|responder|mandar msg)\b/, "💬"],
  [/\b(namorad[oa]|meu amor|encontro)\b/, "❤️"],
  [/\b(familia|filh[oa]s?|mae|pai|avo)\b/, "👨‍👩‍👧"],
  [/\b(dormir|acordar|sono)\b/, "😴"],
];

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const DATES: Record<string, string> = {
  "01-01": "🎆", "12-31": "🎆", "12-24": "🎄", "12-25": "🎄", "06-12": "❤️", "03-08": "🌷",
  "09-07": "🇧🇷", "10-12": "🧸", "10-31": "🎃", "11-02": "🕯️",
};

/** Emoji of a special date in Brazil ("2026-12-25" → 🎄), or null on an ordinary day. */
export function dateEmoji(day: string | null | undefined): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(day ?? "");
  if (!m) return null;
  const sunday = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay() === 0;
  if (sunday && +m[3] >= 8 && +m[3] <= 14) {
    if (m[2] === "05") return "💐"; // Dia das Mães
    if (m[2] === "08") return "👔"; // Dia dos Pais
  }
  return DATES[`${m[2]}-${m[3]}`] ?? null;
}

/** By topic: the title first, then the notes. When neither says it, a special date; else the fallback. */
export function emojiFor(title: string, fallback: string, notes?: string | null, day?: string | null) {
  for (const text of [title, notes ?? ""]) {
    const t = plain(text);
    const hit = t && TOPICS.find(([re]) => re.test(t));
    if (hit) return hit[1];
  }
  return dateEmoji(day) ?? fallback;
}
