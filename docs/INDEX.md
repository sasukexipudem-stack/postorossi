# Posto Rossi — índice do código

App web instalável (PWA) para o posto: consulta de preços, troca de óleo com filtro por veículo,
lavagem, notas a prazo e relatório do dia. Sem build: HTML + CSS + JS puro.

## Arquivos
| Arquivo | O que tem |
|---|---|
| `index.html` | Casca: sidebar (PC), barra inferior (celular), modal, toast |
| `styles.css` | Visual todo. Abaixo de 860px vira layout de celular |
| `app.js` | Toda a lógica das telas (seções abaixo) |
| `sync.js` | Login e sincronização com o Supabase (diff DB × snap, Realtime) |
| `config.js` | URL e chave publicável do Supabase (url vazio = só local) |
| `vendor/supabase-2.120.1.js` | supabase-js fixado (copiado de node_modules) |
| `supabase/` | config.jsonc (Auth) e migrations — `npx supabase db push --remote` |
| `sw.js` | Service worker: funciona sem internet (rede primeiro, cache reserva) |
| `manifest.json`, `icons/` | Instalação como app |
| `Abrir Posto Rossi.bat` | Abre no PC (servidor local na porta 8765 se tiver Python) |

## Dados (`app.js` → "Banco de dados")
Objeto `DB` em memória, copiado em `localStorage` (`postorossi:v1`). Com Supabase ativo, `save()` chama
`Sync.schedule()`: envia só o que difere do `snap` (`postorossi:snap`, última versão confirmada pelo servidor).
No banco as colunas são snake_case (`TABELAS` em sync.js); no app camelCase. Acesso: só `authenticated`
(cadastro público desligado; login único do posto criado no painel). Sair apaga a cópia local.

- `produtos` {id, nome, categoria, marca, codigo, equivalentes (códigos de outras marcas, separados por vírgula), preco, estoque (null = não controla), unidade}
- `veiculos` {id, marca, modelo, motor, anos (texto: "2013-2019", "2015 em diante"), filtroOleo, oleo, litros, filtroAr, filtroComb, obs, conferido, fonte} — ids de produtos. `conferido=false` = aplicação cadastrada pelo Claude a partir de catálogo, aguardando confirmação.
- `atendimentos` {id, tipo 'troca'|'lavagem', data, hora, placa, veiculoId, veiculoNome, km, clienteNome, clienteId, pagamento, itens[{produtoId,nome,qtd,preco}], total, status (lavagem)}
- `clientes` {id, nome, telefone, documento, obs}
- `movimentos` {id, clienteId, tipo 'nota'|'pagamento', data, valor, numero, descricao, forma, recebidoPor, atendimentoId}
- Itens com `exemplo: true` são dados de demonstração (apagáveis em Configurações).

Regras:
- Equivalência: `equivalentesDe(p)` = mesma categoria com algum código em comum (`normCod` ignora espaço/traço/barra). `montarKit` troca o filtro do carro por um equivalente com estoque se ele estiver zerado.
- Busca de veículo (`veiculoCombina`): palavras + ano de 4 dígitos dentro de `faixaAnos(v.anos)`.
- Listas de veículos são limitadas (há ~2.800 no banco): `#veiculos` mostra 60 com aviso; troca passo 1 mostra 40 e só busca depois que algo é digitado.
- `registrarAtendimento` baixa estoque e, se pagamento = "A prazo", cria nota para o cliente.
- `excluirAtendimento` devolve estoque e apaga a nota ligada.
- Saldo do cliente = soma das notas − soma dos pagamentos (`saldo`).
- Lavagem com pagamento "Na entrega" pede a forma de pagamento ao entregar.

## Telas (rotas por hash)
`#inicio` busca de preço + resumo · `#troca` (passo 1 escolhe carro/placa, passo 2 kit e finalizar) ·
`#lavagem` (registro + quadro de status) · `#notas` e `#notas/<id>` · `#produtos` · `#veiculos` ·
`#relatorio` (copiar texto, CSV, imprimir) · `#config` (backup JSON, exemplos) · `#mais` (menu do celular).

## Importação de estoque
`dados/` (fora do git, tem dados do posto): `estoque_posto_rossi_v3.json` (óleos e filtros lidos das fotos, com
`aplicacao_na_caixa` útil para cadastrar veículos) e `importar_estoque_v3.sql` (ids `imp-oleo-*`/`imp-filtro-*`, reexecutável).
Preço e estoque vieram vazios (preço 0, estoque null).

Aplicações (veículos): `dados/tecfil_aplicacoes.json` vem do catálogo público catalogo.tecfil.com.br
(`/numero-ref/{COD}?tr=REFERENCIA` converte código de outra marca → Tecfil; `/numero-ref/{COD}?pagina=N` lista
aplicações). Script de coleta: `consultar.js` (cheerio, 1 req/s; estava no scratchpad da sessão). Gera
`importar_veiculos_tecfil.sql` (2.819 veículos, ids `tec-*`, `conferido=false`, `fonte="Catálogo Tecfil (código X)"`,
`obs` avisa quando o filtro do catálogo foi trocado pelo equivalente em estoque; também grava o código Tecfil em
`produtos.equivalentes`) e `revisao_veiculos_tecfil.csv` (planilha para o usuário). Gravado em 17/12/2026.
Sem correspondência no catálogo: Mann MULTI 3/4-D, Hengst E611H D122, Japanparts FO599S, Fil ZP 05/4 F, Tecfil L411.
Catálogo não informa óleo nem litros.

## Publicação
Repositório `sasukexipudem-stack/postorossi` (público), GitHub Pages da branch `main`:
https://sasukexipudem-stack.github.io/postorossi/ — todo `git push` atualiza o site em ~1 min.

## Supabase
Projeto `drugfzxujelkgmeytyqz`. Tabelas: config, produtos, veiculos, clientes, atendimentos, movimentos
(+ `todos` de teste). Todas no Realtime. Mudança de schema: `npx supabase migration new <nome>` → editar →
`npx supabase db push --remote --dry-run` → `--yes`. Auth: `supabase/config.jsonc` → `npx supabase config push`.

Depende de: `sync.js` usa `DB`, `KEY` de app.js; app.js chama `Sync.start(route)` e expõe `window.onRemoteChange`.
