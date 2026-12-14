// Lógica pura de triagem de leads.
// É o mesmo raciocínio que roda no nó "Code" do workflow do n8n
// (workflows/lead-triage.json), separado aqui para poder testar sem subir o n8n.

const PALAVRAS_URGENCIA = ["urgente", "hoje", "agora", "o quanto antes", "prazo", "amanhã", "amanha"];

export function normalizarTelefone(valor) {
  const digitos = String(valor ?? "").replace(/\D/g, "");
  if (!digitos) return "";
  // Remove o DDI 55 quando o número já vem completo (55 + DDD + número).
  const semDdi = digitos.length >= 12 && digitos.startsWith("55") ? digitos.slice(2) : digitos;
  return semDdi;
}

export function normalizarEmail(valor) {
  return String(valor ?? "").trim().toLowerCase();
}

export function validarLead(lead) {
  const erros = [];
  if (!String(lead?.nome ?? "").trim()) erros.push("nome é obrigatório");
  const email = normalizarEmail(lead?.email);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) erros.push("email inválido");
  const telefone = normalizarTelefone(lead?.telefone);
  if (telefone && (telefone.length < 10 || telefone.length > 11)) erros.push("telefone inválido");
  if (!email && !telefone) erros.push("informe email ou telefone para contato");
  if (!String(lead?.mensagem ?? "").trim()) erros.push("mensagem é obrigatória");
  return erros;
}

// Chave de deduplicação: mesmo contato reenviando em pouco tempo não vira lead novo.
export function chaveDedupe(lead) {
  const telefone = normalizarTelefone(lead?.telefone);
  if (telefone) return `tel:${telefone}`;
  return `email:${normalizarEmail(lead?.email)}`;
}

export function pontuar(lead) {
  const mensagem = String(lead?.mensagem ?? "").toLowerCase();
  const orcamento = Number(lead?.orcamento) || 0;
  let pontos = 0;
  const motivos = [];

  if (orcamento >= 5000) { pontos += 40; motivos.push("orçamento alto"); }
  else if (orcamento >= 2000) { pontos += 25; motivos.push("orçamento médio"); }
  else if (orcamento > 0) { pontos += 10; motivos.push("orçamento informado"); }

  const urgencia = PALAVRAS_URGENCIA.find((p) => mensagem.includes(p));
  if (urgencia) { pontos += 30; motivos.push(`urgência na mensagem ("${urgencia}")`); }

  if (mensagem.length >= 120) { pontos += 15; motivos.push("mensagem detalhada"); }
  else if (mensagem.length >= 40) { pontos += 8; motivos.push("mensagem com contexto"); }

  if (normalizarTelefone(lead?.telefone) && normalizarEmail(lead?.email)) {
    pontos += 15; motivos.push("telefone e email informados");
  }

  return { pontos: Math.min(pontos, 100), motivos };
}

export function classificar(lead) {
  const erros = validarLead(lead);
  if (erros.length) return { status: "invalido", erros };
  const { pontos, motivos } = pontuar(lead);
  const prioridade = pontos >= 60 ? "alta" : pontos >= 30 ? "media" : "baixa";
  const fila = prioridade === "alta" ? "urgente" : "normal";
  return {
    status: "ok",
    prioridade,
    fila,
    pontos,
    motivos,
    chave: chaveDedupe(lead),
    contato: {
      nome: String(lead.nome).trim(),
      email: normalizarEmail(lead.email),
      telefone: normalizarTelefone(lead.telefone),
    },
  };
}
