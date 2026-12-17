# Posto Rossi — índice do código

App web instalável (PWA) para o posto: consulta de preços, troca de óleo com filtro por veículo,
lavagem, notas a prazo e relatório do dia. Sem build: HTML + CSS + JS puro.

## Arquivos
| Arquivo | O que tem |
|---|---|
| `index.html` | Casca: sidebar (PC), barra inferior (celular), modal, toast |
| `styles.css` | Visual todo. Abaixo de 860px vira layout de celular |
| `app.js` | Toda a lógica (seções abaixo) |
| `sw.js` | Service worker: funciona sem internet (rede primeiro, cache reserva) |
| `manifest.json`, `icons/` | Instalação como app |
| `Abrir Posto Rossi.bat` | Abre no PC (servidor local na porta 8765 se tiver Python) |

## Dados (`app.js` → "Banco de dados")
Tudo em `localStorage` chave `postorossi:v1`, objeto `DB`:
- `produtos` {id, nome, categoria, marca, codigo, preco, estoque (null = não controla), unidade}
- `veiculos` {id, marca, modelo, motor, anos, filtroOleo, oleo, litros, filtroAr, filtroComb, obs} — ids de produtos
- `atendimentos` {id, tipo 'troca'|'lavagem', data, hora, placa, veiculoId, veiculoNome, km, clienteNome, clienteId, pagamento, itens[{produtoId,nome,qtd,preco}], total, status (lavagem)}
- `clientes` {id, nome, telefone, documento, obs}
- `movimentos` {id, clienteId, tipo 'nota'|'pagamento', data, valor, numero, descricao, forma, recebidoPor, atendimentoId}
- Itens com `exemplo: true` são dados de demonstração (apagáveis em Configurações).

Regras:
- `registrarAtendimento` baixa estoque e, se pagamento = "A prazo", cria nota para o cliente.
- `excluirAtendimento` devolve estoque e apaga a nota ligada.
- Saldo do cliente = soma das notas − soma dos pagamentos (`saldo`).
- Lavagem com pagamento "Na entrega" pede a forma de pagamento ao entregar.

## Telas (rotas por hash)
`#inicio` busca de preço + resumo · `#troca` (passo 1 escolhe carro/placa, passo 2 kit e finalizar) ·
`#lavagem` (registro + quadro de status) · `#notas` e `#notas/<id>` · `#produtos` · `#veiculos` ·
`#relatorio` (copiar texto, CSV, imprimir) · `#config` (backup JSON, exemplos) · `#mais` (menu do celular).

## Publicação
Repositório `sasukexipudem-stack/postorossi` (público), GitHub Pages da branch `main`:
https://sasukexipudem-stack.github.io/postorossi/ — todo `git push` atualiza o site em ~1 min.

## Limitação atual / próximo passo
Cada aparelho tem seus próprios dados. Para PC e celulares verem os mesmos dados:
hospedar (ex.: Netlify/GitHub Pages) + banco online (ex.: Supabase) trocando `load`/`save`.
