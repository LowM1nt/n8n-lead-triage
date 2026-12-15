# Triagem de leads no n8n

Workflow de automação que recebe um lead por webhook, valida os dados, pontua a
prioridade e decide a fila de atendimento. Lead urgente não fica esperando atrás
de quem só pediu um orçamento genérico.

**Demo no navegador:** https://lowm1nt.github.io/n8n-lead-triage/

## Como funciona

```
Webhook (POST /lead-triage)
  → Code: validar e classificar
  → IF prioridade = alta
      → Fila urgente (avisar a equipe agora)
      → Fila normal (registrar e responder no horário comercial)
  → Respond to Webhook com o resultado em JSON
```

A pontuação é regra simples e explicável, sem caixa-preta:

| Sinal | Pontos |
|---|---|
| Orçamento a partir de R$ 5.000 | 40 |
| Orçamento entre R$ 2.000 e R$ 4.999 | 25 |
| Orçamento informado abaixo disso | 10 |
| Urgência na mensagem ("urgente", "hoje", "prazo"...) | 30 |
| Mensagem detalhada (120+ caracteres) | 15 |
| Telefone e email informados | 15 |

A partir de 60 pontos a prioridade é alta e o lead cai na fila urgente. Cada
resultado carrega os `motivos`, então dá pra auditar por que um lead foi priorizado.

Também sai uma `chave_dedupe` (telefone normalizado, ou email) para ignorar
reenvio do mesmo contato: guarde a chave num banco ou planilha e compare antes
de avisar a equipe de novo.

## Rodar o n8n local e importar

```bash
docker compose up -d
```

Abra http://localhost:5678, crie sua conta de dono (é local, sem credencial de
terceiro) e importe `workflows/lead-triage.json` em **Workflows → Import from File**.
Ative o workflow e teste:

```bash
curl -X POST http://localhost:5678/webhook/lead-triage \
  -H "Content-Type: application/json" \
  -d '{"nome":"Maria Exemplo","email":"maria@exemplo.com","telefone":"+55 (17) 99999-0000","mensagem":"Preciso de um site urgente, consigo fechar hoje.","orcamento":6000}'
```

Resposta esperada: `prioridade: "alta"`, `fila: "urgente"`, com os motivos.
Os payloads de exemplo (urgente, normal e inválido) estão em `examples/payloads.json`.

Os nós "Fila urgente" e "Fila normal" são `Set` de propósito: troque pelos nós da
sua stack (Slack, email, planilha, CRM) sem mexer na regra de triagem.

## Testar a lógica sem n8n

A mesma regra do nó Code vive em `src/triage.js`, separada para testar:

```bash
npm test
```

8 testes cobrem normalização de telefone, validação, pontuação, filas e dedupe.

## O que aprendi

- Automação boa começa validando a entrada: lead sem email nem telefone não pode
  virar notificação pra equipe, tem que voltar com erro claro pra quem enviou.
- Regra de pontuação simples e com motivos auditáveis ganha de modelo esperto que
  ninguém consegue explicar quando o cliente pergunta "por que esse lead furou a fila?".
- Dedupe precisa de chave normalizada: "+55 (17) 99999-0000" e "17999990000" são a
  mesma pessoa, e tratar como dois leads é o tipo de ruído que faz a equipe ignorar o alerta.

## Estrutura

- `workflows/lead-triage.json` — workflow importável no n8n
- `src/triage.js` — lógica pura (validação, pontuação, dedupe)
- `tests/triage.test.js` — testes com o runner nativo do Node
- `web/` — simulador visual da mesma lógica (GitHub Pages)
- `docker-compose.yml` — n8n local para importar e testar
- `examples/payloads.json` — payloads de exemplo
