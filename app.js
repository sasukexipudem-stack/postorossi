'use strict';
/* =====================================================================
   Posto Rossi — app de gestão do posto
   Dados ficam no aparelho (localStorage). Ver docs/INDEX.md.
   ===================================================================== */

// ---------- Constantes ----------
const KEY = 'postorossi:v1';
const PAGAMENTOS = ['Dinheiro', 'PIX', 'Débito', 'Crédito', 'A prazo'];
const CATEGORIAS = ['Óleo', 'Filtro de óleo', 'Filtro de ar', 'Filtro de combustível', 'Filtro de cabine',
  'Filtro hidráulico', 'Filtro de água', 'Secador de ar', 'Aditivo', 'Lavagem', 'Serviço', 'Conveniência', 'Outros'];
const STATUS_LAV = [
  ['aguardando', 'Aguardando', 'amber'],
  ['lavando', 'Lavando', 'blue'],
  ['pronto', 'Pronto', 'green'],
  ['entregue', 'Entregue', 'gray'],
];

// ---------- Ícones ----------
const P = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  oil: '<path d="M12 2.5s-6 7-6 11a6 6 0 0 0 12 0c0-4-6-11-6-11z"/>',
  wash: '<path d="M3 18v-4l2-5h14l2 5v4z"/><circle cx="7.5" cy="18" r="1.5"/><circle cx="16.5" cy="18" r="1.5"/><path d="M8 2.5v2.5M12 2v3M16 2.5v2.5"/>',
  notes: '<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><path d="M14 3v5h5M8 13h8M8 17h5"/>',
  box: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
  car: '<path d="M3 17v-4l2-5h14l2 5v4z"/><circle cx="7.5" cy="17" r="1.5"/><circle cx="16.5" cy="17" r="1.5"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  print: '<path d="M6 9V3h12v6M6 17H4v-6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v6h-2M7 14h10v7H7z"/>',
  check: '<path d="m5 12 5 5 9-10"/>',
  cash: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="3"/>',
  back: '<path d="M15 18 9 12l6-6"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>',
  upload: '<path d="M12 21V9M7 14l5-5 5 5M4 3h16"/>',
  filter: '<path d="M3 5h18l-7 8v6l-4 2v-8z"/>',
};
const ic = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${P[n] || ''}</svg>`;

// ---------- Utilidades ----------
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const num = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return isNaN(n) ? 0 : n; };
const money = v => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const pad = n => String(n).padStart(2, '0');
const today = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const nowTime = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const fmtDate = s => s ? s.split('-').reverse().join('/') : '';
const sum = (arr, f = x => x) => arr.reduce((t, x) => t + (Number(f(x)) || 0), 0);
const initials = s => String(s || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
const fmtQtd = n => Number.isInteger(n) ? String(n) : String(+n.toFixed(2)).replace('.', ',');

// ---------- Banco de dados (local) ----------
let DB;
function load() {
  try { DB = JSON.parse(localStorage.getItem(KEY)); } catch { DB = null; }
  if (!DB) { DB = seed(); save(); }
  DB.config = DB.config || { nome: 'Posto Rossi' };
  ['produtos', 'veiculos', 'atendimentos', 'clientes', 'movimentos'].forEach(k => { DB[k] = DB[k] || []; });
}
function save() {
  localStorage.setItem(KEY, JSON.stringify(DB));
  if (window.Sync) Sync.schedule();   // envia ao banco online (sync.js)
}

function seed() {
  const p = (nome, categoria, preco, estoque, extra = {}) =>
    ({ id: uid(), nome, categoria, preco, estoque, marca: '', codigo: '', unidade: 'un', exemplo: true, ...extra });
  const o530 = p('Óleo 5W30 Sintético', 'Óleo', 45.9, 40, { unidade: 'L' });
  const o1540 = p('Óleo 15W40 Mineral', 'Óleo', 29.9, 40, { unidade: 'L' });
  const o540 = p('Óleo 5W40 Sintético', 'Óleo', 49.9, 24, { unidade: 'L' });
  const f1 = p('Filtro de óleo modelo A', 'Filtro de óleo', 28, 10, { codigo: 'EX-001' });
  const f2 = p('Filtro de óleo modelo B', 'Filtro de óleo', 32, 8, { codigo: 'EX-002' });
  const f3 = p('Filtro de óleo modelo C', 'Filtro de óleo', 35, 2, { codigo: 'EX-003' });
  const a1 = p('Filtro de ar modelo A', 'Filtro de ar', 45, 5, { codigo: 'EX-101' });
  const produtos = [o530, o1540, o540, f1, f2, f3, a1,
    p('Lavagem simples', 'Lavagem', 40, null), p('Lavagem completa', 'Lavagem', 70, null),
    p('Lavagem de moto', 'Lavagem', 25, null), p('Aplicação de cera', 'Lavagem', 30, null),
    p('Aditivo para radiador 1L', 'Aditivo', 25, 12), p('Fluido de freio 500ml', 'Aditivo', 22, 10),
    p('Água mineral 500ml', 'Conveniência', 3.5, 48)];
  const v = (marca, modelo, motor, anos, fo, ol, litros, far) =>
    ({ id: uid(), marca, modelo, motor, anos, filtroOleo: fo.id, oleo: ol.id, litros, filtroAr: far ? far.id : '', filtroComb: '', obs: '', exemplo: true });
  const cli = { id: uid(), nome: 'Cliente Exemplo Ltda', telefone: '', documento: '', obs: '', exemplo: true };
  return {
    config: { nome: 'Posto Rossi' },
    produtos,
    veiculos: [
      v('Fiat', 'Uno', '1.0 Fire', '2005-2013', f1, o1540, 3, a1),
      v('Volkswagen', 'Gol', '1.0', '2009-2016', f2, o530, 3.5),
      v('Chevrolet', 'Onix', '1.0', '2013-2019', f3, o540, 3.5),
    ],
    atendimentos: [],
    clientes: [cli],
    movimentos: [{ id: uid(), clienteId: cli.id, tipo: 'nota', data: today(), valor: 350, descricao: 'Abastecimento (exemplo)', numero: '001', exemplo: true }],
  };
}

const prod = id => DB.produtos.find(p => p.id === id);
const veic = id => DB.veiculos.find(v => v.id === id);
const cliente = id => DB.clientes.find(c => c.id === id);
const veicNome = v => v ? `${v.marca} ${v.modelo}${v.motor ? ' ' + v.motor : ''}` : '';
const saldo = cid => sum(DB.movimentos.filter(m => m.clienteId === cid), m => m.tipo === 'nota' ? m.valor : -m.valor);
const totalItens = itens => sum(itens, i => i.qtd * i.preco);
const itemDe = (p, qtd = 1) => ({ produtoId: p.id, nome: p.nome, qtd, preco: p.preco });

// Códigos: o código do produto + equivalentes de outras marcas ("PSL55, W712/83, PH5949").
// Comparação ignora espaços, traços, barras e maiúsculas.
const normCod = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const codigosDe = p => [p.codigo, ...String(p.equivalentes || '').split(/[,;\n]+/)].map(normCod).filter(Boolean);
const textoBusca = p => `${p.nome} ${p.codigo} ${p.marca} ${p.categoria} ${p.equivalentes || ''} ${codigosDe(p).join(' ')}`;
// Outros produtos da mesma categoria que têm algum código em comum (conversões entre marcas).
function equivalentesDe(p) {
  const meus = new Set(codigosDe(p));
  if (!meus.size) return [];
  return DB.produtos.filter(q => q.id !== p.id && q.categoria === p.categoria && codigosDe(q).some(c => meus.has(c)));
}
const temEstoque = (p, qtd = 1) => typeof p.estoque !== 'number' || p.estoque >= qtd;

// Faixa de anos do veículo a partir do texto ("2013-2019", "2013 em diante", "2015").
function faixaAnos(txt) {
  const ys = (String(txt || '').match(/(19|20)\d{2}/g) || []).map(Number);
  if (!ys.length) return null;
  const aberto = /diante|\+|atual|>|-\s*$/i.test(txt) && ys.length === 1;
  return [Math.min(...ys), aberto ? 9999 : Math.max(...ys)];
}
// Busca de veículo: palavras no texto + ano (ex.: "onix 2016") dentro da faixa.
function veiculoCombina(v, termos) {
  return termos.every(w => {
    if (/^(19|20)\d{2}$/.test(w)) { const f = faixaAnos(v.anos); return !f || (+w >= f[0] && +w <= f[1]); }
    return norm(`${v.marca} ${v.modelo} ${v.motor} ${v.anos}`).includes(w);
  });
}
const temExemplos = () => ['produtos', 'veiculos', 'clientes', 'movimentos'].some(k => DB[k].some(x => x.exemplo));

// Grava um atendimento (troca ou lavagem): baixa estoque e lança nota se for a prazo.
function registrarAtendimento(a) {
  a.id = uid(); a.data = today(); a.hora = nowTime();
  a.total = totalItens(a.itens);
  a.itens.forEach(i => {
    const p = prod(i.produtoId);
    if (p && typeof p.estoque === 'number') p.estoque = Math.max(0, +(p.estoque - i.qtd).toFixed(2));
  });
  if (a.pagamento === 'A prazo') lancarNotaDoAtendimento(a);
  DB.atendimentos.push(a);
  save();
  return a;
}
function lancarNotaDoAtendimento(a) {
  const tipo = a.tipo === 'troca' ? 'Troca de óleo' : 'Lavagem';
  DB.movimentos.push({
    id: uid(), clienteId: a.clienteId, tipo: 'nota', data: today(), valor: a.total, numero: '',
    descricao: `${tipo}${a.placa ? ' — ' + a.placa : ''}: ${a.itens.map(i => i.nome).join(', ')}`, atendimentoId: a.id,
  });
}
function excluirAtendimento(id) {
  const a = DB.atendimentos.find(x => x.id === id);
  if (!a) return;
  a.itens.forEach(i => { const p = prod(i.produtoId); if (p && typeof p.estoque === 'number') p.estoque = +(p.estoque + i.qtd).toFixed(2); });
  DB.movimentos = DB.movimentos.filter(m => m.atendimentoId !== id);
  DB.atendimentos = DB.atendimentos.filter(x => x.id !== id);
  save();
}

// ---------- UI base ----------
const V = $('#view');
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toast.h); toast.h = setTimeout(() => { t.hidden = true; }, 2200);
}
function openModal(html, onMount) {
  $('#modal').innerHTML = html; $('#modalBack').hidden = false;
  const first = $('#modal input:not([type=hidden]), #modal select, #modal textarea');
  if (first && matchMedia('(min-width: 861px)').matches) first.focus();
  onMount && onMount($('#modal'));
}
function closeModal() { $('#modalBack').hidden = true; $('#modal').innerHTML = ''; }
$('#modalBack').addEventListener('mousedown', e => { if (e.target.id === 'modalBack') closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

function formData(el) {
  const o = {};
  $$('[name]', el).forEach(i => { o[i.name] = i.type === 'checkbox' ? i.checked : i.value.trim(); });
  return o;
}
async function copiar(texto) {
  try { await navigator.clipboard.writeText(texto); }
  catch {
    const t = document.createElement('textarea'); t.value = texto; document.body.appendChild(t);
    t.select(); document.execCommand('copy'); t.remove();
  }
  toast('Copiado!');
}
function baixar(nome, conteudo, tipo) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
  a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const opts = (list, sel, vazio) =>
  (vazio !== undefined ? `<option value="">${esc(vazio)}</option>` : '') +
  list.map(([v, t]) => `<option value="${esc(v)}" ${v === sel ? 'selected' : ''}>${esc(t)}</option>`).join('');
const prodOpts = (cat, sel) => opts(DB.produtos.filter(p => p.categoria === cat).sort((a, b) => a.nome.localeCompare(b.nome))
  .map(p => [p.id, `${p.nome}${p.codigo ? ' (' + p.codigo + ')' : ''} — ${money(p.preco)}`]), sel, '— nenhum —');
const empty = (icon, txt) => `<div class="empty">${ic(icon)}<div>${txt}</div></div>`;
const estoqueBadge = p => typeof p.estoque !== 'number' ? '' :
  `<span class="badge ${p.estoque <= 2 ? 'red' : p.estoque <= 5 ? 'amber' : 'gray'}">${fmtQtd(p.estoque)} ${esc(p.unidade || 'un')}</span>`;

// ---------- Rotas ----------
const ROUTES = {
  inicio: { t: 'Início', ic: 'home', r: viewInicio },
  troca: { t: 'Troca de óleo', ic: 'oil', r: viewTroca },
  lavagem: { t: 'Lavagem', ic: 'wash', r: viewLavagem },
  notas: { t: 'Notas a prazo', ic: 'notes', r: viewNotas },
  produtos: { t: 'Produtos e preços', ic: 'box', r: viewProdutos },
  veiculos: { t: 'Veículos e filtros', ic: 'car', r: viewVeiculos },
  relatorio: { t: 'Relatório do dia', ic: 'chart', r: viewRelatorio },
  config: { t: 'Configurações', ic: 'gear', r: viewConfig },
  mais: { t: 'Mais', ic: 'grid', r: viewMais, hidden: true },
};
const BOTTOM = ['inicio', 'troca', 'lavagem', 'notas', 'mais'];
const BOTTOM_LABEL = { inicio: 'Início', troca: 'Troca', lavagem: 'Lavagem', notas: 'Notas', mais: 'Mais' };

function buildNav() {
  $('#nav').innerHTML = Object.entries(ROUTES).filter(([, r]) => !r.hidden)
    .map(([k, r]) => `<a href="#${k}" data-r="${k}">${ic(r.ic)}<span>${r.t}</span></a>`).join('');
  $('#bottomnav').innerHTML = BOTTOM
    .map(k => `<a href="#${k}" data-r="${k}">${ic(ROUTES[k].ic)}<span>${BOTTOM_LABEL[k]}</span></a>`).join('');
}
function route() {
  const [name, arg] = (location.hash.slice(1) || 'inicio').split('/');
  const key = ROUTES[name] ? name : 'inicio';
  const R = ROUTES[key];
  $('#pageTitle').textContent = R.t;
  document.title = `${R.t} · ${DB.config.nome}`;
  $$('#nav a').forEach(a => a.classList.toggle('active', a.dataset.r === key));
  const bkey = BOTTOM.includes(key) ? key : 'mais';
  $$('#bottomnav a').forEach(a => a.classList.toggle('active', a.dataset.r === bkey));
  V.onclick = V.oninput = V.onchange = null;
  R.r(arg ? decodeURIComponent(arg) : undefined);
  window.scrollTo(0, 0);
}
// Redesenha a tela atual mantendo a posição da rolagem.
const rerender = () => { const y = window.scrollY; route(); window.scrollTo(0, y); };

// Chamado pelo sync.js quando chegam dados de outro aparelho.
// Se a pessoa estiver digitando, espera ela sair do campo para não apagar o que digitou.
let redesenhoPendente = false;
const digitando = () => { const a = document.activeElement; return a && V.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName); };
window.onRemoteChange = () => {
  applyBrand();
  if (!$('#modalBack').hidden || digitando()) { redesenhoPendente = true; return; }
  rerender();
};
const talvezRedesenhar = () => setTimeout(() => {
  if (redesenhoPendente && $('#modalBack').hidden && !digitando()) { redesenhoPendente = false; rerender(); }
}, 100);
V.addEventListener('focusout', talvezRedesenhar);
new MutationObserver(talvezRedesenhar).observe($('#modalBack'), { attributes: true, attributeFilter: ['hidden'] });

// =====================================================================
// INÍCIO — consulta rápida de preços + resumo do dia
// =====================================================================
function viewInicio() {
  const hj = today();
  const at = DB.atendimentos.filter(a => a.data === hj);
  const trocas = at.filter(a => a.tipo === 'troca');
  const lavs = at.filter(a => a.tipo === 'lavagem');
  const andamento = DB.atendimentos.filter(a => a.tipo === 'lavagem' && a.status !== 'entregue').length;
  const aReceber = sum(DB.clientes, c => Math.max(0, saldo(c.id)));
  const recentes = [...at].reverse().slice(0, 6);

  V.innerHTML = `
    <div class="search-big">${ic('search')}
      <input id="q" type="search" placeholder="Consultar preço: produto, código ou marca…" autocomplete="off">
    </div>
    <div id="qres" class="section" hidden></div>
    <div id="homeRest">
      <div class="grid cols-4 section">
        <div class="card stat accent"><span class="label">Vendido hoje</span><span class="value">${money(sum(at, a => a.total))}</span><span class="hint">${at.length} atendimento(s)</span></div>
        <div class="card stat"><span class="label">Trocas de óleo</span><span class="value">${trocas.length}</span><span class="hint">${money(sum(trocas, a => a.total))}</span></div>
        <div class="card stat"><span class="label">Lavagens</span><span class="value">${lavs.length}</span><span class="hint">${andamento} no pátio agora</span></div>
        <div class="card stat"><span class="label">A receber (notas)</span><span class="value">${money(aReceber)}</span><span class="hint">${DB.clientes.filter(c => saldo(c.id) > 0.005).length} cliente(s)</span></div>
      </div>
      <div class="quick section">
        <a href="#troca"><span class="ic" style="background:#fef2f2;color:#dc2626">${ic('oil')}</span>Nova troca de óleo</a>
        <a href="#lavagem"><span class="ic" style="background:#dbeafe;color:#2563eb">${ic('wash')}</span>Nova lavagem</a>
        <a href="#notas"><span class="ic" style="background:#fef3c7;color:#d97706">${ic('notes')}</span>Consultar notas</a>
        <a href="#relatorio"><span class="ic" style="background:#dcfce7;color:#16a34a">${ic('chart')}</span>Relatório do dia</a>
      </div>
      <div class="card section">
        <h2>Atendimentos de hoje<span class="spacer"></span><a class="btn sm" href="#relatorio">Ver relatório</a></h2>
        ${recentes.length ? `<div class="list">${recentes.map(atendimentoItem).join('')}</div>` : empty('chart', 'Nenhum atendimento registrado hoje ainda.')}
      </div>
    </div>`;

  const q = $('#q'), res = $('#qres'), rest = $('#homeRest');
  q.oninput = () => {
    const t = norm(q.value).trim();
    res.hidden = !t; rest.hidden = !!t;
    if (!t) return;
    const termos = t.split(/\s+/);
    const achados = DB.produtos.filter(p => {
      const s = norm(textoBusca(p));
      return termos.every(w => s.includes(w));
    }).sort((a, b) => a.nome.localeCompare(b.nome)).slice(0, 50);
    res.innerHTML = `<div class="card">${achados.length ? `<div class="list">${achados.map(p => `
      <div class="item">
        <div class="grow">
          <div class="title">${esc(p.nome)}</div>
          <div class="sub">${esc(p.categoria)}${p.codigo ? ' · ' + esc(p.codigo) : ''}${p.marca ? ' · ' + esc(p.marca) : ''} ${estoqueBadge(p)}</div>
        </div>
        <div class="price lg">${money(p.preco)}</div>
      </div>`).join('')}</div>` : empty('search', 'Nenhum produto encontrado.')}</div>`;
  };
}

function atendimentoItem(a) {
  const tipo = a.tipo === 'troca' ? '<span class="badge red">Troca</span>' : '<span class="badge blue">Lavagem</span>';
  return `<div class="item">
    <div class="grow">
      <div class="title">${a.placa ? `<span class="plate">${esc(a.placa)}</span> ` : ''}${esc(a.veiculoNome || '')}</div>
      <div class="sub">${tipo} ${esc(a.hora)} · ${esc(a.pagamento)}${a.clienteNome ? ' · ' + esc(a.clienteNome) : ''}</div>
    </div>
    <div class="price">${money(a.total)}</div>
  </div>`;
}

// =====================================================================
// TROCA DE ÓLEO — escolhe o carro e monta o kit (filtro + óleo)
// =====================================================================
const novaTroca = () => ({ veiculoId: '', semVeiculo: false, itens: [], placa: '', km: '', clienteNome: '', pagamento: 'Dinheiro', clienteId: '', obs: '' });
let T = novaTroca();

function montarKit(v) {
  const itens = [];
  let fo = prod(v.filtroOleo);
  const ol = prod(v.oleo);
  if (fo && !temEstoque(fo)) fo = equivalentesDe(fo).find(q => temEstoque(q)) || fo;
  if (fo) itens.push(itemDe(fo, 1));
  if (ol) itens.push(itemDe(ol, num(v.litros) || 1));
  return itens;
}
function escolherVeiculo(id) {
  const v = veic(id); if (!v) return;
  T.veiculoId = id; T.semVeiculo = false; T.itens = montarKit(v);
  rerender();
}

function viewTroca() {
  if (!T.veiculoId && !T.semVeiculo) return trocaPasso1();
  trocaPasso2();
}

function trocaPasso1() {
  const hojeTrocas = DB.atendimentos.filter(a => a.tipo === 'troca' && a.data === today()).reverse();
  V.innerHTML = `
    <div class="card">
      <h2>${ic('car')} Qual carro chegou?</h2>
      <div class="form-grid">
        <label class="field">Placa (opcional)<input id="placa" type="text" placeholder="ABC1D23" value="${esc(T.placa)}" style="text-transform:uppercase"></label>
        <label class="field">Modelo e ano<input id="busca" type="search" placeholder="Ex.: onix 2016, gol 1.0, uno fire…" autocomplete="off"></label>
      </div>
      <div id="placaInfo" class="section" hidden></div>
      <div id="lista" class="list section"></div>
      <div class="row section">
        <button class="btn" data-act="novo-veiculo">${ic('plus')} Cadastrar veículo</button>
        <button class="btn ghost" data-act="sem-veiculo">Seguir sem veículo</button>
      </div>
    </div>
    <div class="card section">
      <h2>Trocas de hoje</h2>
      ${hojeTrocas.length ? `<div class="list">${hojeTrocas.map(atendimentoItem).join('')}</div>` : empty('oil', 'Nenhuma troca registrada hoje.')}
    </div>`;

  const busca = $('#busca'), lista = $('#lista'), placa = $('#placa'), info = $('#placaInfo');
  const desenhar = () => {
    const termos = norm(busca.value).trim().split(/\s+/).filter(Boolean);
    if (!termos.length && DB.veiculos.length > 40) {
      lista.innerHTML = empty('car', `Digite o modelo e o ano do carro para buscar entre ${DB.veiculos.length} veículos.`);
      return;
    }
    const vs = DB.veiculos.filter(v => veiculoCombina(v, termos))
      .sort((a, b) => veicNome(a).localeCompare(veicNome(b))).slice(0, 40);
    lista.innerHTML = vs.length ? vs.map(v => {
      const fo = prod(v.filtroOleo), ol = prod(v.oleo);
      return `<div class="item click" data-act="escolher" data-id="${v.id}">
        <div class="avatar">${esc(initials(v.marca))}</div>
        <div class="grow"><div class="title">${esc(veicNome(v))} <span class="tiny">${esc(v.anos || '')}</span>${v.conferido === false ? ' <span class="badge amber">a conferir</span>' : ''}</div>
        <div class="sub">${fo ? esc(fo.nome) : '<span class="badge amber">sem filtro cadastrado</span>'} · ${ol ? esc(ol.nome) + ' ' + fmtQtd(num(v.litros)) + 'L' : 'sem óleo definido'}</div></div>
        <span class="btn sm primary">Usar</span>
      </div>`;
    }).join('') : empty('car', 'Nenhum veículo encontrado. Cadastre o modelo para o app lembrar o filtro.');
  };
  const verPlaca = () => {
    T.placa = placa.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    const ult = T.placa.length >= 7 && [...DB.atendimentos].reverse().find(a => a.placa === T.placa && a.tipo === 'troca');
    info.hidden = !ult;
    if (ult) info.innerHTML = `<div class="notice info row between"><span>Esse carro já fez troca aqui em <b>${fmtDate(ult.data)}</b>${ult.km ? ` com <b>${esc(ult.km)} km</b>` : ''}: ${esc(ult.veiculoNome || '')}</span>
      ${ult.veiculoId && veic(ult.veiculoId) ? `<button class="btn sm primary" data-act="escolher" data-id="${ult.veiculoId}">Usar o mesmo</button>` : ''}</div>`;
  };
  busca.oninput = desenhar; placa.oninput = verPlaca;
  desenhar(); verPlaca();

  V.onclick = e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    if (b.dataset.act === 'escolher') escolherVeiculo(b.dataset.id);
    if (b.dataset.act === 'sem-veiculo') { T.semVeiculo = true; T.itens = []; rerender(); }
    if (b.dataset.act === 'novo-veiculo') {
      const ws = busca.value.trim().split(/\s+/).filter(Boolean);
      const ano = ws.find(w => /^(19|20)\d{2}$/.test(w)) || '';
      modalVeiculo({ novo: true, marca: '', modelo: ws.filter(w => w !== ano).join(' '), anos: ano }, v => escolherVeiculo(v.id));
    }
  };
}

function trocaPasso2() {
  const v = veic(T.veiculoId);
  const total = totalItens(T.itens);
  const sugest = v ? [v.filtroAr, v.filtroComb].map(prod).filter(p => p && !T.itens.some(i => i.produtoId === p.id)) : [];
  const avisos = [];
  if (v && !prod(v.filtroOleo)) avisos.push('Nenhum filtro de óleo cadastrado para este veículo. Edite em <a href="#veiculos">Veículos</a> para o app lembrar da próxima vez.');
  T.itens.forEach(i => { const p = prod(i.produtoId); if (p && typeof p.estoque === 'number' && p.estoque < i.qtd) avisos.push(`Estoque baixo de <b>${esc(p.nome)}</b> (${fmtQtd(p.estoque)} ${esc(p.unidade)}).`); });

  V.innerHTML = `
    <div class="vehicle-head">
      <div class="avatar">${ic('car')}</div>
      <div class="grow" style="flex:1"><div class="title" style="font-size:18px;font-weight:800">${v ? esc(veicNome(v)) : 'Atendimento sem veículo'}</div>
        <div class="sub">${v ? esc(v.anos || '') + (v.litros ? ` · capacidade ${fmtQtd(num(v.litros))} L` : '') : 'Adicione os produtos manualmente'}</div></div>
      <button class="btn sm" data-act="trocar">Trocar</button>
    </div>
    ${v && v.conferido === false ? `<div class="notice section row between"><span><b>Aplicação a conferir.</b> Cadastrada pelo Claude${v.fonte ? ' a partir de: ' + esc(v.fonte) : ''}. Confira o filtro antes de usar.</span>
      <button class="btn sm ok" data-act="conferir">${ic('check')} Está certo</button></div>` : ''}
    ${v && v.obs ? `<div class="notice section">${esc(v.obs)}</div>` : ''}
    ${avisos.map(a => `<div class="notice section">${a}</div>`).join('')}

    <div class="card section">
      <h2>${ic('oil')} O que vai ser usado<span class="spacer"></span><button class="btn sm" data-act="add">${ic('plus')} Produto</button></h2>
      ${T.itens.length ? `<div class="table-wrap"><table>
        <thead><tr><th>Produto</th><th>Qtd</th><th class="right">Unit.</th><th class="right">Subtotal</th><th></th></tr></thead>
        <tbody>${T.itens.map((i, n) => {
          const p = prod(i.produtoId);
          const eqs = p ? equivalentesDe(p).filter(q => q.id !== i.produtoId) : [];
          return `<tr><td><b>${esc(i.nome)}</b><div class="tiny">${p ? esc(p.categoria) + (p.codigo ? ' · ' + esc(p.codigo) : '') : ''} ${p ? estoqueBadge(p) : ''}</div>
            ${eqs.length ? `<div class="row" style="margin-top:6px;gap:6px"><span class="tiny">Equivalentes:</span>${eqs.map(q =>
              `<button class="btn sm" data-act="swap" data-n="${n}" data-id="${q.id}" title="Usar este no lugar">${esc(q.nome)} · ${money(q.preco)} ${estoqueBadge(q)}</button>`).join('')}</div>` : ''}</td>
          <td><input type="number" min="0" step="0.5" value="${i.qtd}" data-qtd="${n}"></td>
          <td class="right">${money(i.preco)}</td><td class="right"><b>${money(i.qtd * i.preco)}</b></td>
          <td class="right"><button class="btn sm ghost danger" data-act="rm" data-n="${n}" title="Remover">${ic('trash')}</button></td></tr>`;
        }).join('')}</tbody></table></div>` : empty('box', 'Nenhum item. Toque em “+ Produto”.')}
      ${sugest.length ? `<div class="row section"><span class="small muted">Também cadastrado p/ este carro:</span>${sugest.map(p =>
        `<button class="btn sm" data-act="sug" data-id="${p.id}">${ic('plus')} ${esc(p.nome)} · ${money(p.preco)}</button>`).join('')}</div>` : ''}
    </div>

    <div class="card section">
      <h2>Dados do atendimento</h2>
      <div class="form-grid">
        <label class="field">Placa<input data-bind="placa" type="text" value="${esc(T.placa)}" style="text-transform:uppercase" placeholder="ABC1D23"></label>
        <label class="field">KM atual<input data-bind="km" type="number" inputmode="numeric" value="${esc(T.km)}" placeholder="Ex.: 85000"></label>
        <label class="field">Cliente (nome)<input data-bind="clienteNome" type="text" value="${esc(T.clienteNome)}" placeholder="Opcional"></label>
        <label class="field">Pagamento<select data-bind="pagamento" data-rerender>${opts(PAGAMENTOS.map(x => [x, x]), T.pagamento)}</select></label>
        ${T.pagamento === 'A prazo' ? clienteSelect(T.clienteId) : ''}
        <label class="field full">Observação<input data-bind="obs" type="text" value="${esc(T.obs)}" placeholder="Opcional"></label>
      </div>
      <div class="total-bar"><span>Total</span><span class="price">${money(total)}</span></div>
      <div class="row section">
        <button class="btn ghost" data-act="cancelar">Cancelar</button>
        <span style="flex:1"></span>
        <button class="btn primary big" data-act="finalizar" ${T.itens.length ? '' : 'disabled'}>${ic('check')} Finalizar troca</button>
      </div>
    </div>`;

  V.oninput = e => {
    const b = e.target.dataset.bind;
    if (b) T[b] = b === 'placa' ? e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '') : e.target.value;
  };
  V.onchange = e => {
    if (e.target.dataset.qtd !== undefined) { T.itens[+e.target.dataset.qtd].qtd = Math.max(0, num(e.target.value)); rerender(); }
    if (e.target.hasAttribute('data-rerender')) { T[e.target.dataset.bind] = e.target.value; rerender(); }
  };
  V.onclick = e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const act = b.dataset.act;
    if (act === 'trocar') { T.veiculoId = ''; T.semVeiculo = false; T.itens = []; rerender(); }
    if (act === 'rm') { T.itens.splice(+b.dataset.n, 1); rerender(); }
    if (act === 'sug') { T.itens.push(itemDe(prod(b.dataset.id))); rerender(); }
    if (act === 'swap') { const n = +b.dataset.n; T.itens[n] = itemDe(prod(b.dataset.id), T.itens[n].qtd); rerender(); }
    if (act === 'conferir' && v) { v.conferido = true; save(); toast('Aplicação confirmada!'); rerender(); }
    if (act === 'add') modalEscolherProduto(p => { T.itens.push(itemDe(p, p.categoria === 'Óleo' ? 1 : 1)); rerender(); });
    if (act === 'novo-cliente') modalCliente(null, c => { T.clienteId = c.id; rerender(); });
    if (act === 'cancelar') { if (confirm('Descartar esta troca?')) { T = novaTroca(); rerender(); } }
    if (act === 'finalizar') {
      const itens = T.itens.filter(i => i.qtd > 0);
      if (!itens.length) return toast('Adicione ao menos um item.');
      if (T.pagamento === 'A prazo' && !T.clienteId) return toast('Escolha o cliente da nota a prazo.');
      const c = cliente(T.clienteId);
      registrarAtendimento({
        tipo: 'troca', veiculoId: T.veiculoId, veiculoNome: v ? veicNome(v) : 'Sem veículo', placa: T.placa, km: T.km,
        clienteNome: T.pagamento === 'A prazo' && c ? c.nome : T.clienteNome, clienteId: T.pagamento === 'A prazo' ? T.clienteId : '',
        pagamento: T.pagamento, obs: T.obs, itens,
      });
      T = novaTroca(); toast('Troca registrada!'); rerender();
    }
  };
}

function clienteSelect(sel) {
  return `<label class="field full">Cliente da nota a prazo
    <div class="row" style="flex-wrap:nowrap">
      <select data-bind="clienteId">${opts(DB.clientes.slice().sort((a, b) => a.nome.localeCompare(b.nome)).map(c => [c.id, c.nome]), sel, '— escolha o cliente —')}</select>
      <button type="button" class="btn" data-act="novo-cliente">${ic('plus')}</button>
    </div></label>`;
}

function modalEscolherProduto(onPick, categoria) {
  openModal(`<h2>Adicionar produto</h2>
    <div class="search-big">${ic('search')}<input id="mq" type="search" placeholder="Buscar produto…" autocomplete="off"></div>
    <div id="mlist" class="list section" style="max-height:50vh;overflow:auto"></div>
    <div class="actions"><button class="btn" data-close>Fechar</button></div>`, m => {
    const q = $('#mq', m), list = $('#mlist', m);
    const draw = () => {
      const t = norm(q.value).trim().split(/\s+/).filter(Boolean);
      const ps = DB.produtos.filter(p => (!categoria || p.categoria === categoria) && t.every(w => norm(textoBusca(p)).includes(w)))
        .sort((a, b) => a.nome.localeCompare(b.nome)).slice(0, 60);
      list.innerHTML = ps.map(p => `<div class="item click" data-id="${p.id}"><div class="grow"><div class="title">${esc(p.nome)}</div>
        <div class="sub">${esc(p.categoria)}${p.codigo ? ' · ' + esc(p.codigo) : ''} ${estoqueBadge(p)}</div></div><div class="price">${money(p.preco)}</div></div>`).join('')
        || empty('search', 'Nada encontrado.');
    };
    q.oninput = draw; draw(); q.focus();
    m.onclick = e => {
      if (e.target.closest('[data-close]')) return closeModal();
      const it = e.target.closest('[data-id]'); if (!it) return;
      closeModal(); onPick(prod(it.dataset.id));
    };
  });
}

// =====================================================================
// LAVAGEM — registro e quadro (aguardando → lavando → pronto → entregue)
// =====================================================================
const novaLav = () => ({ sel: [], placa: '', veiculo: '', clienteNome: '', pagamento: 'Na entrega', clienteId: '' });
let L = novaLav();

function viewLavagem() {
  const servicos = DB.produtos.filter(p => p.categoria === 'Lavagem').sort((a, b) => a.preco - b.preco);
  const total = sum(L.sel.map(prod).filter(Boolean), p => p.preco);
  const hj = today();
  const lavs = DB.atendimentos.filter(a => a.tipo === 'lavagem' && (a.status !== 'entregue' || a.data === hj));

  V.innerHTML = `
    <div class="card">
      <h2>${ic('wash')} Nova lavagem</h2>
      ${servicos.length ? `<div class="chips">${servicos.map(p =>
        `<button class="chip ${L.sel.includes(p.id) ? 'active' : ''}" data-act="sel" data-id="${p.id}">${esc(p.nome)} · ${money(p.preco)}</button>`).join('')}</div>`
        : `<div class="notice">Cadastre os tipos de lavagem em <a href="#produtos">Produtos</a> com a categoria “Lavagem”.</div>`}
      <div class="form-grid section">
        <label class="field">Placa<input data-bind="placa" type="text" value="${esc(L.placa)}" style="text-transform:uppercase" placeholder="ABC1D23"></label>
        <label class="field">Veículo<input data-bind="veiculo" type="text" value="${esc(L.veiculo)}" placeholder="Ex.: Gol prata"></label>
        <label class="field">Cliente<input data-bind="clienteNome" type="text" value="${esc(L.clienteNome)}" placeholder="Opcional"></label>
        <label class="field">Pagamento<select data-bind="pagamento" data-rerender>${opts(['Na entrega', ...PAGAMENTOS].map(x => [x, x]), L.pagamento)}</select></label>
        ${L.pagamento === 'A prazo' ? clienteSelect(L.clienteId) : ''}
      </div>
      <div class="total-bar"><span>Total</span><span class="price">${money(total)}</span></div>
      <div class="row section"><span style="flex:1"></span><button class="btn primary big" data-act="registrar" ${L.sel.length ? '' : 'disabled'}>${ic('plus')} Registrar lavagem</button></div>
    </div>

    <div class="board section">
      ${STATUS_LAV.map(([st, nome, cor]) => {
        const cards = lavs.filter(a => a.status === st);
        return `<div class="col"><h3><span>${nome}</span><span class="badge ${cor}">${cards.length}</span></h3>
          ${cards.map(a => `<div class="wash">
            <div class="row between">${a.placa ? `<span class="plate">${esc(a.placa)}</span>` : '<span class="tiny">sem placa</span>'}<span class="tiny">${esc(a.hora)}</span></div>
            <div class="title" style="font-weight:700">${esc(a.veiculoNome || '—')}</div>
            <div class="sub small muted">${esc(a.itens.map(i => i.nome).join(' + '))}${a.clienteNome ? ' · ' + esc(a.clienteNome) : ''}</div>
            <div class="row between"><b>${money(a.total)}</b><span class="badge ${a.pagamento === 'Na entrega' ? 'amber' : 'green'}">${esc(a.pagamento)}</span></div>
            <div class="row">
              ${st === 'aguardando' ? `<button class="btn sm primary" data-act="st" data-id="${a.id}" data-to="lavando">Iniciar</button>` : ''}
              ${st === 'lavando' ? `<button class="btn sm ok" data-act="st" data-id="${a.id}" data-to="pronto">Pronto</button>` : ''}
              ${st === 'pronto' ? `<button class="btn sm primary" data-act="entregar" data-id="${a.id}">Entregar</button>` : ''}
              <span style="flex:1"></span>
              ${st !== 'entregue' ? `<button class="btn sm ghost danger" data-act="del" data-id="${a.id}" title="Excluir">${ic('trash')}</button>` : ''}
            </div>
          </div>`).join('') || '<div class="tiny" style="padding:6px">—</div>'}
        </div>`;
      }).join('')}
    </div>`;

  V.oninput = e => { const b = e.target.dataset.bind; if (b) L[b] = b === 'placa' ? e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '') : e.target.value; };
  V.onchange = e => { if (e.target.hasAttribute('data-rerender')) { L[e.target.dataset.bind] = e.target.value; rerender(); } };
  V.onclick = e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const act = b.dataset.act, a = DB.atendimentos.find(x => x.id === b.dataset.id);
    if (act === 'sel') { const i = L.sel.indexOf(b.dataset.id); i >= 0 ? L.sel.splice(i, 1) : L.sel.push(b.dataset.id); rerender(); }
    if (act === 'novo-cliente') modalCliente(null, c => { L.clienteId = c.id; rerender(); });
    if (act === 'registrar') {
      if (L.pagamento === 'A prazo' && !L.clienteId) return toast('Escolha o cliente da nota a prazo.');
      const c = cliente(L.clienteId);
      registrarAtendimento({
        tipo: 'lavagem', status: 'aguardando', placa: L.placa, veiculoNome: L.veiculo,
        clienteNome: L.pagamento === 'A prazo' && c ? c.nome : L.clienteNome, clienteId: L.pagamento === 'A prazo' ? L.clienteId : '',
        pagamento: L.pagamento, itens: L.sel.map(prod).filter(Boolean).map(p => itemDe(p)),
      });
      L = novaLav(); toast('Lavagem registrada!'); rerender();
    }
    if (act === 'st' && a) { a.status = b.dataset.to; save(); rerender(); }
    if (act === 'del' && a && confirm('Excluir esta lavagem?')) { excluirAtendimento(a.id); rerender(); }
    if (act === 'entregar' && a) {
      if (a.pagamento !== 'Na entrega') { a.status = 'entregue'; a.horaEntrega = nowTime(); save(); toast('Entregue!'); return rerender(); }
      modalPagamentoEntrega(a);
    }
  };
}

function modalPagamentoEntrega(a) {
  openModal(`<h2>Receber lavagem — ${money(a.total)}</h2>
    <div class="form-grid">
      <label class="field full">Forma de pagamento<select name="pagamento" id="mp">${opts(PAGAMENTOS.map(x => [x, x]), 'Dinheiro')}</select></label>
      <div class="full" id="mcli" hidden>${clienteSelect('').replace('data-bind="clienteId"', 'name="clienteId"').replace('data-act="novo-cliente"', 'data-act="novo-cliente-m"')}</div>
    </div>
    <div class="actions"><button class="btn" data-close>Cancelar</button><button class="btn primary" data-ok>${ic('check')} Confirmar entrega</button></div>`, m => {
    $('#mp', m).onchange = e => { $('#mcli', m).hidden = e.target.value !== 'A prazo'; };
    m.onclick = e => {
      if (e.target.closest('[data-close]')) return closeModal();
      if (e.target.closest('[data-act="novo-cliente-m"]')) { closeModal(); return modalCliente(null, () => modalPagamentoEntrega(a)); }
      if (!e.target.closest('[data-ok]')) return;
      const f = formData(m);
      if (f.pagamento === 'A prazo' && !f.clienteId) return toast('Escolha o cliente.');
      a.pagamento = f.pagamento; a.status = 'entregue'; a.horaEntrega = nowTime();
      if (f.pagamento === 'A prazo') { a.clienteId = f.clienteId; a.clienteNome = cliente(f.clienteId).nome; lancarNotaDoAtendimento(a); }
      save(); closeModal(); toast('Entregue!'); rerender();
    };
  });
}

// =====================================================================
// NOTAS A PRAZO — clientes, saldo devedor, notas e pagamentos
// =====================================================================
let notasBusca = '';
function viewNotas(id) {
  if (id) return viewCliente(id);
  const lista = DB.clientes.map(c => ({ c, s: saldo(c.id) }))
    .filter(({ c }) => norm(`${c.nome} ${c.telefone} ${c.documento}`).includes(norm(notasBusca)))
    .sort((a, b) => b.s - a.s || a.c.nome.localeCompare(b.c.nome));
  const totalReceber = sum(DB.clientes, c => Math.max(0, saldo(c.id)));

  V.innerHTML = `
    <div class="grid cols-2">
      <div class="card stat accent"><span class="label">Total a receber</span><span class="value">${money(totalReceber)}</span><span class="hint">soma das notas em aberto</span></div>
      <div class="card stat"><span class="label">Clientes com saldo</span><span class="value">${DB.clientes.filter(c => saldo(c.id) > 0.005).length}</span><span class="hint">de ${DB.clientes.length} cadastrados</span></div>
    </div>
    <div class="card section">
      <div class="row" style="flex-wrap:nowrap">
        <input id="nb" type="search" placeholder="Buscar cliente…" value="${esc(notasBusca)}">
        <button class="btn primary" data-act="novo">${ic('plus')} Cliente</button>
      </div>
      <div class="list section">${lista.map(({ c, s }) => `
        <a class="item click" href="#notas/${c.id}" style="text-decoration:none;color:inherit">
          <div class="avatar">${esc(initials(c.nome))}</div>
          <div class="grow"><div class="title">${esc(c.nome)}</div><div class="sub">${esc(c.telefone || c.documento || '')}</div></div>
          <span class="badge ${s > 0.005 ? 'red' : 'green'}" style="font-size:14px">${s > 0.005 ? money(s) : 'Em dia'}</span>
        </a>`).join('') || empty('notes', 'Nenhum cliente encontrado.')}</div>
    </div>`;
  const nb = $('#nb');
  nb.oninput = () => { notasBusca = nb.value; const pos = nb.selectionStart; rerender(); const n = $('#nb'); n.focus(); n.setSelectionRange(pos, pos); };
  V.onclick = e => { if (e.target.closest('[data-act="novo"]')) modalCliente(null, c => { location.hash = '#notas/' + c.id; }); };
}

function extratoTexto(c) {
  const movs = DB.movimentos.filter(m => m.clienteId === c.id).sort((a, b) => a.data.localeCompare(b.data));
  const linhas = movs.map(m => `${fmtDate(m.data)}  ${m.tipo === 'nota' ? 'Nota' + (m.numero ? ' ' + m.numero : '') : 'Pagamento'}  ${m.tipo === 'nota' ? '' : '-'}${money(m.valor)}${m.descricao ? '  (' + m.descricao + ')' : ''}`);
  return `*${DB.config.nome}*\nExtrato — ${c.nome}\n\n${linhas.join('\n')}\n\n*Saldo em aberto: ${money(saldo(c.id))}*`;
}

function viewCliente(id) {
  const c = cliente(id);
  if (!c) { V.innerHTML = empty('notes', 'Cliente não encontrado.'); return; }
  const s = saldo(c.id);
  const movs = DB.movimentos.filter(m => m.clienteId === c.id).sort((a, b) => b.data.localeCompare(a.data));
  $('#pageTitle').textContent = c.nome;

  V.innerHTML = `
    <a href="#notas" class="btn ghost sm no-print" style="margin-bottom:10px">${ic('back')} Clientes</a>
    <div class="saldo-box ${s > 0.005 ? '' : 'zero'}">
      <div class="small" style="opacity:.9">Saldo em aberto · ${esc(c.nome)}</div>
      <div class="value">${money(Math.max(0, s))}</div>
      ${s < -0.005 ? `<div class="small">Crédito do cliente: ${money(-s)}</div>` : ''}
      ${c.telefone ? `<div class="small" style="opacity:.9">${esc(c.telefone)}</div>` : ''}
    </div>
    <div class="row section no-print">
      <button class="btn ok" data-act="pagar">${ic('cash')} Registrar pagamento</button>
      <button class="btn" data-act="nota">${ic('plus')} Lançar nota</button>
      <button class="btn" data-act="copiar">${ic('copy')} Copiar extrato</button>
      <span style="flex:1"></span>
      <button class="btn sm ghost" data-act="editar">${ic('edit')} Editar</button>
    </div>
    <div class="card section">
      <h2>Histórico</h2>
      ${movs.length ? `<div class="list">${movs.map(m => `
        <div class="item">
          <span class="badge ${m.tipo === 'nota' ? 'red' : 'green'}">${m.tipo === 'nota' ? 'Nota' : 'Pago'}</span>
          <div class="grow"><div class="title">${m.tipo === 'nota' ? (m.numero ? 'Nº ' + esc(m.numero) + ' — ' : '') + esc(m.descricao || 'Nota') : 'Pagamento' + (m.forma ? ' · ' + esc(m.forma) : '')}</div>
          <div class="sub">${fmtDate(m.data)}${m.recebidoPor ? ' · recebido por ' + esc(m.recebidoPor) : ''}${m.tipo === 'pagamento' && m.descricao ? ' · ' + esc(m.descricao) : ''}</div></div>
          <div class="price" style="color:${m.tipo === 'nota' ? 'var(--accent)' : 'var(--ok)'}">${m.tipo === 'nota' ? '' : '−'}${money(m.valor)}</div>
          <button class="btn sm ghost danger no-print" data-act="delmov" data-id="${m.id}" title="Excluir">${ic('trash')}</button>
        </div>`).join('')}</div>` : empty('notes', 'Nenhuma nota lançada.')}
    </div>`;

  V.onclick = e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const act = b.dataset.act;
    if (act === 'pagar') modalMovimento(c, 'pagamento');
    if (act === 'nota') modalMovimento(c, 'nota');
    if (act === 'copiar') copiar(extratoTexto(c));
    if (act === 'editar') modalCliente(c, () => rerender());
    if (act === 'delmov' && confirm('Excluir este lançamento?')) { DB.movimentos = DB.movimentos.filter(m => m.id !== b.dataset.id); save(); rerender(); }
  };
}

function modalMovimento(c, tipo) {
  const s = saldo(c.id);
  const pag = tipo === 'pagamento';
  openModal(`<h2>${pag ? 'Registrar pagamento' : 'Lançar nota'} — ${esc(c.nome)}</h2>
    <div class="form-grid">
      <label class="field">Valor (R$)<input name="valor" type="number" step="0.01" inputmode="decimal" value="${pag && s > 0 ? s.toFixed(2) : ''}"></label>
      <label class="field">Data<input name="data" type="date" value="${today()}"></label>
      ${pag ? `<label class="field">Forma<select name="forma">${opts(PAGAMENTOS.filter(x => x !== 'A prazo').map(x => [x, x]), 'Dinheiro')}</select></label>
        <label class="field">Recebido por<input name="recebidoPor" type="text" placeholder="Seu nome"></label>
        <label class="field full">Observação<input name="descricao" type="text" placeholder="Ex.: notas retiradas depois"></label>`
      : `<label class="field">Nº da nota<input name="numero" type="text"></label>
        <label class="field">Descrição<input name="descricao" type="text" placeholder="Ex.: abastecimento"></label>`}
    </div>
    ${pag ? `<div class="notice info section">Saldo atual: <b>${money(s)}</b>. As notas físicas podem ser retiradas depois com o gerente.</div>` : ''}
    <div class="actions"><button class="btn" data-close>Cancelar</button><button class="btn ${pag ? 'ok' : 'primary'}" data-ok>${ic('check')} Salvar</button></div>`, m => {
    m.onclick = e => {
      if (e.target.closest('[data-close]')) return closeModal();
      if (!e.target.closest('[data-ok]')) return;
      const f = formData(m);
      const valor = num(f.valor);
      if (valor <= 0) return toast('Informe um valor.');
      DB.movimentos.push({ id: uid(), clienteId: c.id, tipo, valor, data: f.data || today(), numero: f.numero || '', descricao: f.descricao || '', forma: f.forma || '', recebidoPor: f.recebidoPor || '' });
      save(); closeModal(); toast(pag ? 'Pagamento registrado!' : 'Nota lançada!'); rerender();
    };
  });
}

function modalCliente(c, onSave) {
  const novo = !c; c = c || { nome: '', telefone: '', documento: '', obs: '' };
  openModal(`<h2>${novo ? 'Novo cliente' : 'Editar cliente'}</h2>
    <div class="form-grid">
      <label class="field full">Nome / Empresa<input name="nome" type="text" value="${esc(c.nome)}"></label>
      <label class="field">Telefone<input name="telefone" type="tel" value="${esc(c.telefone)}"></label>
      <label class="field">CPF / CNPJ<input name="documento" type="text" value="${esc(c.documento)}"></label>
      <label class="field full">Observação<input name="obs" type="text" value="${esc(c.obs)}"></label>
    </div>
    <div class="actions">${novo ? '' : '<button class="btn danger" data-del>Excluir</button><span style="flex:1"></span>'}
      <button class="btn" data-close>Cancelar</button><button class="btn primary" data-ok>Salvar</button></div>`, m => {
    m.onclick = e => {
      if (e.target.closest('[data-close]')) return closeModal();
      if (e.target.closest('[data-del]')) {
        if (Math.abs(saldo(c.id)) > 0.005) return toast('Cliente tem saldo em aberto.');
        if (!confirm('Excluir cliente e seu histórico?')) return;
        DB.clientes = DB.clientes.filter(x => x.id !== c.id); DB.movimentos = DB.movimentos.filter(x => x.clienteId !== c.id);
        save(); closeModal(); location.hash = '#notas'; return;
      }
      if (!e.target.closest('[data-ok]')) return;
      const f = formData(m);
      if (!f.nome) return toast('Informe o nome.');
      if (novo) { c = { id: uid(), ...f }; DB.clientes.push(c); } else { Object.assign(c, f); delete c.exemplo; }
      save(); closeModal(); onSave && onSave(c);
    };
  });
}

// =====================================================================
// PRODUTOS E PREÇOS
// =====================================================================
let prodFiltro = { q: '', cat: '' };
function viewProdutos() {
  const t = norm(prodFiltro.q).trim().split(/\s+/).filter(Boolean);
  const lista = DB.produtos.filter(p => (!prodFiltro.cat || p.categoria === prodFiltro.cat) &&
    t.every(w => norm(textoBusca(p)).includes(w))).sort((a, b) => a.categoria.localeCompare(b.categoria) || a.nome.localeCompare(b.nome));
  const cats = [...new Set([...CATEGORIAS, ...DB.produtos.map(p => p.categoria)])].filter(c => DB.produtos.some(p => p.categoria === c));
  const baixos = DB.produtos.filter(p => typeof p.estoque === 'number' && p.estoque <= 2).length;

  V.innerHTML = `
    <div class="card">
      <div class="row" style="flex-wrap:nowrap">
        <input id="pq" type="search" placeholder="Buscar produto, código ou marca…" value="${esc(prodFiltro.q)}">
        <button class="btn primary" data-act="novo">${ic('plus')} Produto</button>
      </div>
      <div class="chips section">
        <button class="chip ${!prodFiltro.cat ? 'active' : ''}" data-cat="">Todos (${DB.produtos.length})</button>
        ${cats.map(c => `<button class="chip ${prodFiltro.cat === c ? 'active' : ''}" data-cat="${esc(c)}">${esc(c)}</button>`).join('')}
      </div>
      ${baixos ? `<div class="notice section">${baixos} produto(s) com estoque baixo (2 ou menos).</div>` : ''}
      <div class="list section">${lista.map(p => `
        <div class="item click" data-edit="${p.id}">
          <div class="grow"><div class="title">${esc(p.nome)}</div>
          <div class="sub">${esc(p.categoria)}${p.codigo ? ' · ' + esc(p.codigo) : ''}${p.marca ? ' · ' + esc(p.marca) : ''} ${estoqueBadge(p)}</div></div>
          <div class="price">${money(p.preco)}</div>
        </div>`).join('') || empty('box', 'Nenhum produto.')}</div>
    </div>`;
  const pq = $('#pq');
  pq.oninput = () => { prodFiltro.q = pq.value; const pos = pq.selectionStart; rerender(); const n = $('#pq'); n.focus(); n.setSelectionRange(pos, pos); };
  V.onclick = e => {
    const chip = e.target.closest('[data-cat]'); if (chip) { prodFiltro.cat = chip.dataset.cat; return rerender(); }
    if (e.target.closest('[data-act="novo"]')) return modalProduto(null, rerender);
    const ed = e.target.closest('[data-edit]'); if (ed) modalProduto(prod(ed.dataset.edit), rerender);
  };
}

function modalProduto(p, onSave) {
  const novo = !p;
  p = p || { nome: '', categoria: prodFiltro.cat || 'Óleo', marca: '', codigo: '', equivalentes: '', preco: '', estoque: '', unidade: 'un' };
  openModal(`<h2>${novo ? 'Novo produto' : 'Editar produto'}</h2>
    <div class="form-grid">
      <label class="field full">Nome<input name="nome" type="text" value="${esc(p.nome)}"></label>
      <label class="field">Categoria<select name="categoria">${opts([...new Set([...CATEGORIAS, p.categoria])].map(c => [c, c]), p.categoria)}</select></label>
      <label class="field">Preço de venda (R$)<input name="preco" type="number" step="0.01" inputmode="decimal" value="${p.preco}"></label>
      <label class="field">Marca<input name="marca" type="text" value="${esc(p.marca)}"></label>
      <label class="field">Código / Referência<input name="codigo" type="text" value="${esc(p.codigo)}"></label>
      <label class="field full">Códigos equivalentes (outras marcas)<input name="equivalentes" type="text" value="${esc(p.equivalentes || '')}" placeholder="Separe por vírgula. Ex.: código da Tecfil, Fram, Mann, Wega…"></label>
      <label class="field">Estoque<input name="estoque" type="number" step="0.5" inputmode="decimal" value="${p.estoque ?? ''}" placeholder="vazio = não controla"></label>
      <label class="field">Unidade<select name="unidade">${opts([['un', 'Unidade'], ['L', 'Litro'], ['cx', 'Caixa'], ['serv', 'Serviço']], p.unidade)}</select></label>
    </div>
    <div class="actions">${novo ? '' : '<button class="btn danger" data-del>Excluir</button><span style="flex:1"></span>'}
      <button class="btn" data-close>Cancelar</button><button class="btn primary" data-ok>Salvar</button></div>`, m => {
    m.onclick = e => {
      if (e.target.closest('[data-close]')) return closeModal();
      if (e.target.closest('[data-del]')) {
        if (!confirm(`Excluir "${p.nome}"?`)) return;
        DB.produtos = DB.produtos.filter(x => x.id !== p.id); save(); closeModal(); return onSave && onSave();
      }
      if (!e.target.closest('[data-ok]')) return;
      const f = formData(m);
      if (!f.nome) return toast('Informe o nome.');
      const dados = { ...f, preco: num(f.preco), estoque: f.estoque === '' ? null : num(f.estoque) };
      if (novo) DB.produtos.push({ id: uid(), ...dados }); else { Object.assign(p, dados); delete p.exemplo; }
      save(); closeModal(); toast('Produto salvo!'); onSave && onSave();
    };
  });
}

// =====================================================================
// VEÍCULOS E FILTROS — qual filtro/óleo cada carro usa
// =====================================================================
let veicBusca = '';
function viewVeiculos() {
  const t = norm(veicBusca).trim().split(/\s+/).filter(Boolean);
  const lista = DB.veiculos.filter(v => veiculoCombina(v, t))
    .sort((a, b) => veicNome(a).localeCompare(veicNome(b)));
  const MAX_VEIC = 60, mostrados = lista.slice(0, MAX_VEIC);
  V.innerHTML = `
    <div class="notice info">Cadastre aqui cada modelo de carro com o filtro e o óleo que ele usa. Na tela de <a href="#troca">Troca de óleo</a>, ao escolher o carro, o app já monta tudo que vai ser usado.</div>
    <div class="card section">
      <div class="row" style="flex-wrap:nowrap">
        <input id="vq" type="search" placeholder="Buscar marca, modelo, motor, ano…" value="${esc(veicBusca)}">
        <button class="btn primary" data-act="novo">${ic('plus')} Veículo</button>
      </div>
      ${lista.length > MAX_VEIC ? `<p class="muted section">Mostrando ${MAX_VEIC} de ${lista.length} veículos. Digite modelo, motor ou ano para achar o carro (ex.: <b>corolla 2015</b>).</p>` : ''}
      <div class="list section">${mostrados.map(v => {
        const fo = prod(v.filtroOleo), ol = prod(v.oleo), fa = prod(v.filtroAr);
        return `<div class="item click" data-edit="${v.id}">
          <div class="avatar">${esc(initials(v.marca))}</div>
          <div class="grow"><div class="title">${esc(veicNome(v))} <span class="tiny">${esc(v.anos || '')}</span>${v.conferido === false ? ' <span class="badge amber">a conferir</span>' : ''}</div>
          <div class="sub">${fo ? `${ic('filter').replace('<svg', '<svg style="width:13px;height:13px;vertical-align:-2px"')} ${esc(fo.nome)}` : '<span class="badge amber">sem filtro</span>'}
          · ${ol ? `${esc(ol.nome)} ${fmtQtd(num(v.litros))}L` : 'sem óleo'}${fa ? ' · ' + esc(fa.nome) : ''}</div></div>
          <button class="btn sm" data-usar="${v.id}">Usar na troca</button>
        </div>`;
      }).join('') || empty('car', 'Nenhum veículo cadastrado.')}</div>
    </div>`;
  const vq = $('#vq');
  vq.oninput = () => { veicBusca = vq.value; const pos = vq.selectionStart; rerender(); const n = $('#vq'); n.focus(); n.setSelectionRange(pos, pos); };
  V.onclick = e => {
    const u = e.target.closest('[data-usar]');
    if (u) { T = novaTroca(); escolherVeiculo(u.dataset.usar); location.hash = '#troca'; return; }
    if (e.target.closest('[data-act="novo"]')) return modalVeiculo(null, rerender);
    const ed = e.target.closest('[data-edit]'); if (ed) modalVeiculo(veic(ed.dataset.edit), rerender);
  };
}

// v = veículo existente (editar) ou { novo: true, ...campos pré-preenchidos } / null (novo).
function modalVeiculo(atual, onSave) {
  const novo = !atual || atual.novo;
  let v = novo
    ? { marca: '', modelo: '', motor: '', anos: '', filtroOleo: '', oleo: '', litros: '', filtroAr: '', filtroComb: '', obs: '', ...(atual || {}) }
    : atual;
  openModal(`<h2>${novo ? 'Novo veículo' : 'Editar veículo'}</h2>
    <div class="form-grid">
      <label class="field">Marca<input name="marca" type="text" value="${esc(v.marca)}" placeholder="Ex.: Volkswagen"></label>
      <label class="field">Modelo<input name="modelo" type="text" value="${esc(v.modelo)}" placeholder="Ex.: Gol"></label>
      <label class="field">Motor<input name="motor" type="text" value="${esc(v.motor)}" placeholder="Ex.: 1.0 8V"></label>
      <label class="field">Anos<input name="anos" type="text" value="${esc(v.anos)}" placeholder="Ex.: 2009-2016"></label>
      <label class="field full">Filtro de óleo<select name="filtroOleo">${prodOpts('Filtro de óleo', v.filtroOleo)}</select></label>
      <label class="field">Óleo recomendado<select name="oleo">${prodOpts('Óleo', v.oleo)}</select></label>
      <label class="field">Litros de óleo<input name="litros" type="number" step="0.1" inputmode="decimal" value="${esc(v.litros)}"></label>
      <label class="field">Filtro de ar<select name="filtroAr">${prodOpts('Filtro de ar', v.filtroAr)}</select></label>
      <label class="field">Filtro de combustível<select name="filtroComb">${prodOpts('Filtro de combustível', v.filtroComb)}</select></label>
      <label class="field full">Observação<input name="obs" type="text" value="${esc(v.obs)}" placeholder="Ex.: usar arruela nova no bujão"></label>
      ${v.conferido === false ? `<p class="notice full small">Aplicação cadastrada pelo Claude${v.fonte ? ' (' + esc(v.fonte) + ')' : ''}. Ao salvar, ela fica marcada como conferida.</p>` : ''}
    </div>
    <p class="tiny">Não achou o filtro na lista? Cadastre antes em Produtos com a categoria “Filtro de óleo”.</p>
    <div class="actions">${novo ? '' : '<button class="btn danger" data-del>Excluir</button><span style="flex:1"></span>'}
      <button class="btn" data-close>Cancelar</button><button class="btn primary" data-ok>Salvar</button></div>`, m => {
    m.onclick = e => {
      if (e.target.closest('[data-close]')) return closeModal();
      if (e.target.closest('[data-del]')) {
        if (!confirm(`Excluir ${veicNome(v)}?`)) return;
        DB.veiculos = DB.veiculos.filter(x => x.id !== v.id); save(); closeModal(); return onSave && onSave();
      }
      if (!e.target.closest('[data-ok]')) return;
      const f = formData(m);
      if (!f.marca || !f.modelo) return toast('Informe marca e modelo.');
      f.litros = num(f.litros); f.conferido = true;
      if (novo) { v = { id: uid(), ...f }; DB.veiculos.push(v); } else { Object.assign(v, f); delete v.exemplo; }
      save(); closeModal(); toast('Veículo salvo!'); onSave && onSave(v);
    };
  });
}

// =====================================================================
// RELATÓRIO DO DIA — para lançar no sistema principal
// =====================================================================
let relData = '';
function dadosRelatorio(d) {
  const at = DB.atendimentos.filter(a => a.data === d).sort((a, b) => a.hora.localeCompare(b.hora));
  const porPag = {};
  at.forEach(a => { porPag[a.pagamento] = (porPag[a.pagamento] || 0) + a.total; });
  const itens = {};
  at.forEach(a => a.itens.forEach(i => {
    const k = i.produtoId + '|' + i.preco;
    itens[k] = itens[k] || { nome: i.nome, codigo: (prod(i.produtoId) || {}).codigo || '', qtd: 0, preco: i.preco, total: 0 };
    itens[k].qtd += i.qtd; itens[k].total += i.qtd * i.preco;
  }));
  const receb = DB.movimentos.filter(m => m.tipo === 'pagamento' && m.data === d);
  const notas = DB.movimentos.filter(m => m.tipo === 'nota' && m.data === d);
  return {
    at, porPag, itens: Object.values(itens).sort((a, b) => a.nome.localeCompare(b.nome)), receb, notas,
    trocas: at.filter(a => a.tipo === 'troca'), lavs: at.filter(a => a.tipo === 'lavagem'),
  };
}
function relatorioTexto(d, r) {
  const L = [];
  L.push(`${DB.config.nome.toUpperCase()} — Relatório de ${fmtDate(d)}`, '');
  L.push(`Total de atendimentos: ${money(sum(r.at, a => a.total))}`);
  L.push(`Trocas de óleo: ${r.trocas.length} — ${money(sum(r.trocas, a => a.total))}`);
  L.push(`Lavagens: ${r.lavs.length} — ${money(sum(r.lavs, a => a.total))}`, '');
  L.push('POR FORMA DE PAGAMENTO');
  Object.entries(r.porPag).forEach(([k, v]) => L.push(`  ${k}: ${money(v)}`));
  L.push('', 'ITENS / SERVIÇOS');
  r.itens.forEach(i => L.push(`  ${fmtQtd(i.qtd)}x ${i.nome}${i.codigo ? ' [' + i.codigo + ']' : ''} — ${money(i.total)}`));
  if (r.receb.length) {
    L.push('', 'RECEBIMENTOS DE NOTAS A PRAZO');
    r.receb.forEach(m => L.push(`  ${(cliente(m.clienteId) || {}).nome || '?'} — ${money(m.valor)} (${m.forma || '-'})${m.recebidoPor ? ' por ' + m.recebidoPor : ''}`));
    L.push(`  Total recebido: ${money(sum(r.receb, m => m.valor))}`);
  }
  return L.join('\n');
}
function viewRelatorio() {
  const d = relData || today();
  const r = dadosRelatorio(d);
  const total = sum(r.at, a => a.total);
  V.innerHTML = `
    <div class="row no-print">
      <input id="rd" type="date" value="${d}" style="max-width:200px">
      <span style="flex:1"></span>
      <button class="btn" data-act="copiar">${ic('copy')} Copiar resumo</button>
      <button class="btn" data-act="csv">${ic('download')} CSV</button>
      <button class="btn" data-act="imprimir">${ic('print')} Imprimir</button>
    </div>
    <h2 style="margin:16px 0 0">Relatório de ${fmtDate(d)}</h2>
    <div class="grid cols-4 section">
      <div class="card stat accent"><span class="label">Total</span><span class="value">${money(total)}</span><span class="hint">${r.at.length} atendimento(s)</span></div>
      <div class="card stat"><span class="label">Trocas de óleo</span><span class="value">${r.trocas.length}</span><span class="hint">${money(sum(r.trocas, a => a.total))}</span></div>
      <div class="card stat"><span class="label">Lavagens</span><span class="value">${r.lavs.length}</span><span class="hint">${money(sum(r.lavs, a => a.total))}</span></div>
      <div class="card stat"><span class="label">Recebido de notas</span><span class="value">${money(sum(r.receb, m => m.valor))}</span><span class="hint">${r.receb.length} pagamento(s)</span></div>
    </div>
    <div class="grid cols-2 section">
      <div class="card"><h2>Por forma de pagamento</h2>
        ${Object.keys(r.porPag).length ? `<table><tbody>${Object.entries(r.porPag).map(([k, v]) =>
          `<tr><td>${esc(k)}${k === 'Na entrega' ? ' <span class="badge amber">ainda não recebido</span>' : ''}</td><td class="right"><b>${money(v)}</b></td></tr>`).join('')}</tbody></table>` : empty('cash', 'Sem vendas.')}
      </div>
      <div class="card"><h2>Recebimentos de notas a prazo</h2>
        ${r.receb.length ? `<table><tbody>${r.receb.map(m => `<tr><td>${esc((cliente(m.clienteId) || {}).nome || '?')}<div class="tiny">${esc(m.forma || '')}${m.recebidoPor ? ' · ' + esc(m.recebidoPor) : ''}</div></td><td class="right"><b>${money(m.valor)}</b></td></tr>`).join('')}</tbody></table>` : empty('notes', 'Nenhum pagamento de nota.')}
      </div>
    </div>
    <div class="card section"><h2>Itens e serviços (para lançar no sistema)</h2>
      ${r.itens.length ? `<div class="table-wrap"><table><thead><tr><th>Qtd</th><th>Produto</th><th>Código</th><th class="right">Unit.</th><th class="right">Total</th></tr></thead>
      <tbody>${r.itens.map(i => `<tr><td><b>${fmtQtd(i.qtd)}</b></td><td>${esc(i.nome)}</td><td>${esc(i.codigo)}</td><td class="right">${money(i.preco)}</td><td class="right"><b>${money(i.total)}</b></td></tr>`).join('')}</tbody></table></div>` : empty('box', 'Nenhum item.')}
    </div>
    <div class="card section"><h2>Atendimentos</h2>
      ${r.at.length ? `<div class="table-wrap"><table><thead><tr><th>Hora</th><th>Tipo</th><th>Veículo</th><th>Pagamento</th><th class="right">Total</th><th class="no-print"></th></tr></thead>
      <tbody>${r.at.map(a => `<tr><td>${esc(a.hora)}</td><td>${a.tipo === 'troca' ? 'Troca' : 'Lavagem'}</td>
        <td>${a.placa ? `<span class="plate">${esc(a.placa)}</span> ` : ''}${esc(a.veiculoNome || '')}${a.km ? `<div class="tiny">${esc(a.km)} km</div>` : ''}</td>
        <td>${esc(a.pagamento)}${a.clienteNome ? `<div class="tiny">${esc(a.clienteNome)}</div>` : ''}</td>
        <td class="right"><b>${money(a.total)}</b></td>
        <td class="right no-print"><button class="btn sm ghost danger" data-del="${a.id}" title="Excluir">${ic('trash')}</button></td></tr>`).join('')}</tbody></table></div>` : empty('chart', 'Nenhum atendimento neste dia.')}
    </div>`;

  $('#rd').onchange = e => { relData = e.target.value; rerender(); };
  V.onclick = e => {
    const del = e.target.closest('[data-del]');
    if (del && confirm('Excluir este atendimento? O estoque volta e a nota a prazo ligada a ele é removida.')) { excluirAtendimento(del.dataset.del); return rerender(); }
    const b = e.target.closest('[data-act]'); if (!b) return;
    if (b.dataset.act === 'copiar') copiar(relatorioTexto(d, r));
    if (b.dataset.act === 'imprimir') window.print();
    if (b.dataset.act === 'csv') {
      const linhas = [['Data', 'Hora', 'Tipo', 'Placa', 'Veiculo', 'KM', 'Cliente', 'Pagamento', 'Itens', 'Total']];
      r.at.forEach(a => linhas.push([fmtDate(a.data), a.hora, a.tipo, a.placa, a.veiculoNome, a.km || '', a.clienteNome || '', a.pagamento,
        a.itens.map(i => `${fmtQtd(i.qtd)}x ${i.nome}`).join(' + '), a.total.toFixed(2).replace('.', ',')]));
      const csv = '﻿' + linhas.map(l => l.map(c => `"${String(c ?? '').replace(/"/g, '""')}"`).join(';')).join('\r\n');
      baixar(`relatorio-${d}.csv`, csv, 'text/csv');
    }
  };
}

// =====================================================================
// MAIS (celular) e CONFIGURAÇÕES
// =====================================================================
function viewMais() {
  V.innerHTML = `<div class="more-grid">${['produtos', 'veiculos', 'relatorio', 'config'].map(k =>
    `<a class="card" href="#${k}" style="text-decoration:none;color:inherit;display:flex;flex-direction:column;gap:10px;font-weight:700">
      <span style="color:var(--accent)">${ic(ROUTES[k].ic).replace('<svg', '<svg style="width:28px;height:28px"')}</span>${ROUTES[k].t}</a>`).join('')}</div>`;
}

function viewConfig() {
  V.innerHTML = `
    <div class="card">
      <h2>Posto</h2>
      <div class="row" style="flex-wrap:nowrap"><input id="cfgNome" type="text" value="${esc(DB.config.nome)}"><button class="btn primary" data-act="nome">Salvar</button></div>
    </div>
    ${window.Sync && Sync.user ? `<div class="card section"><h2>Conta e sincronização</h2>
      <p class="muted small">Conectado como <b>${esc(Sync.user.email)}</b>. Os dados ficam no banco online e aparecem em todos os aparelhos. Este aparelho guarda uma cópia para funcionar sem internet.</p>
      <div class="row"><button class="btn" data-act="sincronizar">Sincronizar agora</button><button class="btn danger" data-act="sair">Sair deste aparelho</button></div></div>` : ''}
    ${temExemplos() ? `<div class="card section"><h2>Dados de exemplo</h2>
      <p class="muted small">O app veio com alguns produtos, filtros, carros e um cliente de exemplo para você ver como funciona. Os filtros de exemplo NÃO são aplicações reais.</p>
      <button class="btn danger" data-act="exemplos">${ic('trash')} Apagar dados de exemplo</button></div>` : ''}
    <div class="card section">
      <h2>Backup</h2>
      <p class="muted small">Salva uma cópia de todos os dados num arquivo. Restaurar um backup substitui os dados atuais${window.Sync && Sync.user ? ' em todos os aparelhos' : ''}.</p>
      <div class="row">
        <button class="btn" data-act="exportar">${ic('download')} Salvar backup</button>
        <label class="btn">${ic('upload')} Restaurar backup<input id="imp" type="file" accept=".json,application/json" hidden></label>
      </div>
    </div>
    <div class="card section">
      <h2>Zona de perigo</h2>
      <button class="btn danger" data-act="zerar">${ic('trash')} Apagar todos os dados${window.Sync && Sync.user ? ' (em todos os aparelhos)' : ''}</button>
    </div>
    <p class="tiny section">Posto Rossi · versão 1.0 · ${DB.produtos.length} produtos · ${DB.veiculos.length} veículos · ${DB.clientes.length} clientes</p>`;

  $('#imp').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const d = JSON.parse(await f.text());
      if (!d.produtos || !d.atendimentos) throw new Error('arquivo inválido');
      if (!confirm('Substituir TODOS os dados deste aparelho pelos do backup?')) return;
      DB = d; save(); load(); applyBrand(); toast('Backup restaurado!'); rerender();
    } catch (err) { alert('Não foi possível ler o backup: ' + err.message); }
  };
  V.onclick = e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const act = b.dataset.act;
    if (act === 'nome') { DB.config.nome = $('#cfgNome').value.trim() || 'Posto Rossi'; save(); applyBrand(); toast('Salvo!'); }
    if (act === 'exportar') baixar(`backup-postorossi-${today()}.json`, JSON.stringify(DB, null, 1), 'application/json');
    if (act === 'exemplos' && confirm('Apagar todos os dados de exemplo?')) {
      ['produtos', 'veiculos', 'clientes', 'movimentos'].forEach(k => { DB[k] = DB[k].filter(x => !x.exemplo); });
      const ids = new Set(DB.clientes.map(c => c.id));
      DB.movimentos = DB.movimentos.filter(m => ids.has(m.clienteId));
      save(); toast('Exemplos apagados.'); rerender();
    }
    if (act === 'sair' && confirm('Sair deste aparelho? Os dados continuam no banco online.')) Sync.sair();
    if (act === 'sincronizar') Sync.resync().then(() => toast('Sincronizado!'));
    if (act === 'zerar' && confirm('Apagar TUDO' + (window.Sync && Sync.user ? ' de todos os aparelhos' : '') + '? Isso não pode ser desfeito.') && confirm('Tem certeza? Faça um backup antes.')) {
      DB = { config: DB.config, produtos: [], veiculos: [], atendimentos: [], clientes: [], movimentos: [] };
      save(); toast('Dados apagados.'); rerender();
    }
  };
}

// ---------- Inicialização ----------
function applyBrand() { $('#brandName').textContent = DB.config.nome; }
load();
buildNav();
applyBrand();
$('#todayLabel').textContent = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' });
window.addEventListener('hashchange', route);
// Com banco online: pede login (se preciso), mostra a cópia local e depois sincroniza.
if (window.Sync) Sync.start(route); else route();

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
