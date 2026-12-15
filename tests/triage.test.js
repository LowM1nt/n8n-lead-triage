import { test } from "node:test";
import assert from "node:assert/strict";
import { classificar, chaveDedupe, normalizarTelefone, validarLead } from "../src/triage.js";

const leadCompleto = {
  nome: "Maria Exemplo",
  email: "MARIA@exemplo.com ",
  telefone: "+55 (17) 99999-0000",
  mensagem: "Preciso de um site institucional urgente, com página de serviços e formulário. Consigo fechar ainda hoje se o prazo couber.",
  orcamento: 6000,
};

test("telefone normaliza DDI, parênteses e hífen", () => {
  assert.equal(normalizarTelefone("+55 (17) 99999-0000"), "17999990000");
  assert.equal(normalizarTelefone("17 3333-4444"), "1733334444");
  assert.equal(normalizarTelefone(""), "");
});

test("lead completo e urgente cai na fila urgente", () => {
  const r = classificar(leadCompleto);
  assert.equal(r.status, "ok");
  assert.equal(r.prioridade, "alta");
  assert.equal(r.fila, "urgente");
  assert.ok(r.pontos >= 60);
  assert.equal(r.contato.email, "maria@exemplo.com");
});

test("lead simples sem orçamento fica na fila normal", () => {
  const r = classificar({ nome: "João", email: "joao@exemplo.com", mensagem: "Queria um orçamento." });
  assert.equal(r.status, "ok");
  assert.equal(r.fila, "normal");
  assert.equal(r.prioridade, "baixa");
});

test("sem contato nenhum é inválido", () => {
  const erros = validarLead({ nome: "Ana", mensagem: "oi" });
  assert.ok(erros.some((e) => e.includes("email ou telefone")));
  assert.equal(classificar({ nome: "Ana", mensagem: "oi" }).status, "invalido");
});

test("email e telefone inválidos são apontados", () => {
  const erros = validarLead({ nome: "Ana", email: "nao-e-email", telefone: "123", mensagem: "oi" });
  assert.ok(erros.includes("email inválido"));
  assert.ok(erros.includes("telefone inválido"));
});

test("chave de dedupe usa telefone quando existe, senão email", () => {
  assert.equal(chaveDedupe(leadCompleto), "tel:17999990000");
  assert.equal(chaveDedupe({ email: " A@B.com" }), "email:a@b.com");
  // Mesmo contato com formatação diferente gera a mesma chave.
  assert.equal(
    chaveDedupe({ telefone: "17999990000" }),
    chaveDedupe({ telefone: "+55 17 99999-0000" }),
  );
});

test("orçamento médio com urgência vira prioridade média ou alta", () => {
  const r = classificar({
    nome: "Carlos",
    telefone: "17988887777",
    mensagem: "Preciso disso amanhã, podem me ligar?",
    orcamento: 2500,
  });
  assert.equal(r.status, "ok");
  assert.ok(["media", "alta"].includes(r.prioridade));
  assert.ok(r.motivos.length >= 2);
});

test("workflow do n8n e simulador usam as mesmas palavras de urgência da lógica testada", async () => {
  const { readFile } = await import("node:fs/promises");
  const workflow = JSON.parse(await readFile(new URL("../workflows/lead-triage.json", import.meta.url), "utf8"));
  const codigoWorkflow = workflow.nodes.find((n) => n.type === "n8n-nodes-base.code").parameters.jsCode;
  const simulador = await readFile(new URL("../web/app.js", import.meta.url), "utf8");
  for (const palavra of ["urgente", "hoje", "agora", "o quanto antes", "prazo", "amanhã", "amanha"]) {
    assert.ok(codigoWorkflow.includes(palavra), `workflow sem "${palavra}"`);
    assert.ok(simulador.includes(palavra), `simulador sem "${palavra}"`);
  }
});
