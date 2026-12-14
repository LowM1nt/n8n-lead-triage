// Mesma lógica de src/triage.js e do nó Code do workflow, rodando no navegador.
const PALAVRAS_URGENCIA = ["urgente", "hoje", "agora", "o quanto antes", "prazo", "amanhã", "amanha"];
const vistos = new Set();

const $ = (id) => document.getElementById(id);

function normalizarTelefone(valor) {
  const digitos = String(valor ?? "").replace(/\D/g, "");
  return digitos.length >= 12 && digitos.startsWith("55") ? digitos.slice(2) : digitos;
}

function classificar(lead) {
  const email = String(lead.email ?? "").trim().toLowerCase();
  const telefone = normalizarTelefone(lead.telefone);
  const mensagem = String(lead.mensagem ?? "").trim();
  const erros = [];
  if (!String(lead.nome ?? "").trim()) erros.push("nome é obrigatório");
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) erros.push("email inválido");
  if (telefone && (telefone.length < 10 || telefone.length > 11)) erros.push("telefone inválido");
  if (!email && !telefone) erros.push("informe email ou telefone para contato");
  if (!mensagem) erros.push("mensagem é obrigatória");
  if (erros.length) return { status: "invalido", erros };

  const orcamento = Number(lead.orcamento) || 0;
  let pontos = 0;
  const motivos = [];
  if (orcamento >= 5000) { pontos += 40; motivos.push("orçamento alto (+40)"); }
  else if (orcamento >= 2000) { pontos += 25; motivos.push("orçamento médio (+25)"); }
  else if (orcamento > 0) { pontos += 10; motivos.push("orçamento informado (+10)"); }
  const urgencia = PALAVRAS_URGENCIA.find((p) => mensagem.toLowerCase().includes(p));
  if (urgencia) { pontos += 30; motivos.push(`urgência na mensagem, "${urgencia}" (+30)`); }
  if (mensagem.length >= 120) { pontos += 15; motivos.push("mensagem detalhada (+15)"); }
  else if (mensagem.length >= 40) { pontos += 8; motivos.push("mensagem com contexto (+8)"); }
  if (telefone && email) { pontos += 15; motivos.push("telefone e email informados (+15)"); }
  pontos = Math.min(pontos, 100);

  const prioridade = pontos >= 60 ? "alta" : pontos >= 30 ? "media" : "baixa";
  return {
    status: "ok", prioridade, pontos, motivos,
    fila: prioridade === "alta" ? "urgente" : "normal",
    chave: telefone ? `tel:${telefone}` : `email:${email}`,
  };
}

function enviar() {
  const lead = {
    nome: $("nome").value, email: $("email").value, telefone: $("telefone").value,
    mensagem: $("mensagem").value, orcamento: $("orcamento").value,
  };
  const r = classificar(lead);
  const caixa = $("resultado");
  const log = $("log");

  if (r.status === "invalido") {
    caixa.innerHTML = `<div class="vazio">Lead recusado na validação: ${r.erros.join("; ")}.</div>`;
    log.insertAdjacentHTML("afterbegin",
      `<div class="linha-log bloqueada"><span class="ponto"></span> inválido, ${r.erros.join("; ")}</div>`);
    return;
  }

  const duplicado = vistos.has(r.chave);
  vistos.add(r.chave);
  const rotulo = { alta: "prioridade alta", media: "prioridade média", baixa: "prioridade baixa" }[r.prioridade];
  caixa.innerHTML = `
    <div class="trecho">
      <div class="trecho-cabeca">
        <h3>${duplicado ? "Duplicado, já visto neste simulador" : `Fila ${r.fila}`}</h3>
        <span class="selo ${r.prioridade}"><span class="ponto"></span> ${rotulo}</span>
      </div>
      <div class="barra"><div style="width:${r.pontos}%"></div></div>
      <p>${r.pontos} de 100 pontos · chave de dedupe <code>${r.chave}</code></p>
      <ul class="motivos">${r.motivos.map((m) => `<li>${m}</li>`).join("") || "<li>nenhum sinal de prioridade</li>"}</ul>
    </div>`;
  log.insertAdjacentHTML("afterbegin",
    `<div class="linha-log ${duplicado ? "bloqueada" : "ok"}"><span class="ponto"></span> ${lead.nome.trim() || "sem nome"} → fila ${r.fila} (${r.pontos} pts)${duplicado ? ", duplicado" : ""}</div>`);
}

$("enviar").addEventListener("click", enviar);
$("exemplo-normal").addEventListener("click", () => {
  $("nome").value = "João Exemplo"; $("email").value = "joao@exemplo.com";
  $("telefone").value = ""; $("orcamento").value = "";
  $("mensagem").value = "Queria um orçamento para uma landing page simples.";
  enviar();
});
$("exemplo-invalido").addEventListener("click", () => {
  $("nome").value = "Ana Exemplo"; $("email").value = "";
  $("telefone").value = ""; $("orcamento").value = "";
  $("mensagem").value = "oi, tudo bem?";
  enviar();
});
