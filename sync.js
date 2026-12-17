'use strict';
/* =====================================================================
   Sincronização com o Supabase.
   - O app continua trabalhando no objeto DB (app.js) e chamando save().
   - save() chama Sync.schedule(); aqui comparamos DB com a última versão
     confirmada pelo servidor ("snap") e enviamos só o que mudou.
   - Mudanças de outros aparelhos chegam pelo Realtime e entram no DB.
   - Sem internet: tudo fica salvo no aparelho e é enviado quando voltar.
   ===================================================================== */

const SNAPKEY = 'postorossi:snap';
const SB_CFG = window.POSTO_SUPABASE || {};

// Colunas de cada tabela e seus valores padrão (nomes do banco, snake_case).
const TABELAS = {
  produtos: { id: '', nome: '', categoria: 'Outros', marca: '', codigo: '', equivalentes: '', preco: 0, estoque: null, unidade: 'un', exemplo: false },
  veiculos: { id: '', marca: '', modelo: '', motor: '', anos: '', filtro_oleo: '', oleo: '', litros: 0, filtro_ar: '', filtro_comb: '', obs: '', conferido: true, fonte: '', exemplo: false },
  clientes: { id: '', nome: '', telefone: '', documento: '', obs: '', exemplo: false },
  atendimentos: { id: '', tipo: 'troca', data: null, hora: '', placa: '', veiculo_id: '', veiculo_nome: '', km: '', cliente_nome: '', cliente_id: '', pagamento: '', itens: [], total: 0, status: null, hora_entrega: null, obs: '' },
  movimentos: { id: '', cliente_id: '', tipo: 'nota', data: null, valor: 0, numero: '', descricao: '', forma: '', recebido_por: '', atendimento_id: '', exemplo: false },
};
const ORDEM = ['produtos', 'veiculos', 'clientes', 'atendimentos', 'movimentos'];
const NUMERICAS = new Set(['preco', 'estoque', 'litros', 'total', 'valor']);
const STATUS_TXT = { ok: 'Sincronizado', enviando: 'Sincronizando…', offline: 'Sem internet · salvo no aparelho', erro: 'Erro ao sincronizar' };

const camel = s => s.replace(/_([a-z])/g, (_, c) => c.toUpperCase());

function toRow(t, o) {
  const row = {};
  for (const [col, def] of Object.entries(TABELAS[t])) {
    let v = o[camel(col)];
    if (v === undefined || (v === null && def !== null)) v = def;
    if (NUMERICAS.has(col) && v !== null) v = Number(v) || 0;
    if (typeof def === 'string' && typeof v !== 'string' && v !== null) v = String(v);
    row[col] = v;
  }
  return row;
}
function fromRow(t, row) {
  const o = {};
  for (const col of Object.keys(TABELAS[t])) {
    let v = row[col];
    if (NUMERICAS.has(col) && v !== null && v !== undefined) v = Number(v);
    o[camel(col)] = v;
  }
  return o;
}
const hash = (t, o) => JSON.stringify(toRow(t, o));
const snapVazio = () => Object.fromEntries([...ORDEM.map(t => [t, {}]), ['config', '']]);

const Sync = {
  sb: null, user: null, snap: null, busy: false, again: false, timer: null, channel: null, ouvindo: false,

  ativo() { return !!(SB_CFG.url && SB_CFG.key && window.supabase); },

  setStatus(s) {
    const el = document.getElementById('syncStatus');
    if (el) { el.className = 'sync ' + s; el.textContent = STATUS_TXT[s] || ''; el.hidden = !s; }
  },
  lerSnap() { try { this.snap = JSON.parse(localStorage.getItem(SNAPKEY)); } catch { this.snap = null; } },
  gravarSnap() { localStorage.setItem(SNAPKEY, JSON.stringify(this.snap)); },
  gravarLocal() { localStorage.setItem(KEY, JSON.stringify(DB)); },
  avisarTela() { if (window.onRemoteChange) window.onRemoteChange(); },

  async start(onReady) {
    if (!this.ativo()) { onReady(); return; }
    this.sb = supabase.createClient(SB_CFG.url, SB_CFG.key);
    this.lerSnap();
    this.sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT' && this.user) this.limparESair(); });
    const { data: { session } } = await this.sb.auth.getSession();
    if (!session) return this.mostrarLogin(onReady);
    this.user = session.user;
    onReady();                 // mostra já o que está no aparelho
    await this.depoisDoLogin();
  },

  async depoisDoLogin() {
    await this.push();         // envia o que ficou pendente
    await this.pull();         // pega a versão mais nova
    this.assinar();
    if (!this.ouvindo) {
      this.ouvindo = true;
      window.addEventListener('online', () => this.resync());
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') this.resync(); });
    }
  },
  async resync() { if (!this.user) return; await this.push(); await this.pull(); },

  async buscarTudo(t) {
    const linhas = [];
    for (let de = 0; ; de += 1000) {
      const { data, error } = await this.sb.from(t).select('*').order('id').range(de, de + 999);
      if (error) throw error;
      linhas.push(...data);
      if (data.length < 1000) return linhas;
    }
  },

  async pull() {
    if (!this.user) return;
    try {
      this.setStatus('enviando');
      const res = {};
      for (const t of ORDEM) res[t] = await this.buscarTudo(t);
      const { data: cfg, error } = await this.sb.from('config').select('nome').eq('id', 1).maybeSingle();
      if (error) throw error;

      // Primeiro aparelho a conectar num banco vazio: envia o que já tem aqui.
      if (!this.snap && ORDEM.every(t => !res[t].length)) {
        this.snap = snapVazio(); this.gravarSnap();
        return await this.push();
      }
      ORDEM.forEach(t => { DB[t] = res[t].map(r => fromRow(t, r)); });
      if (cfg) DB.config.nome = cfg.nome;
      this.snap = snapVazio();
      ORDEM.forEach(t => DB[t].forEach(o => { this.snap[t][o.id] = hash(t, o); }));
      this.snap.config = JSON.stringify({ nome: DB.config.nome });
      this.gravarSnap(); this.gravarLocal();
      this.setStatus('ok');
      this.avisarTela();
    } catch (e) { this.falha(e); }
  },

  schedule() {
    if (!this.user) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.push(), 300);
  },

  async push() {
    if (!this.sb || !this.user || !this.snap) return;
    if (this.busy) { this.again = true; return; }
    this.busy = true;
    try {
      do {
        this.again = false;
        const cfgH = JSON.stringify({ nome: DB.config.nome });
        if (this.snap.config !== cfgH) {
          this.setStatus('enviando');
          const { error } = await this.sb.from('config').upsert({ id: 1, nome: DB.config.nome });
          if (error) throw error;
          this.snap.config = cfgH; this.gravarSnap();
        }
        for (const t of ORDEM) {                       // novos e alterados
          const mudou = DB[t].map(o => toRow(t, o)).filter(r => this.snap[t][r.id] !== JSON.stringify(r));
          if (!mudou.length) continue;
          this.setStatus('enviando');
          const { error } = await this.sb.from(t).upsert(mudou);
          if (error) throw error;
          mudou.forEach(r => { this.snap[t][r.id] = JSON.stringify(r); });
          this.gravarSnap();
        }
        for (const t of [...ORDEM].reverse()) {        // apagados
          const existe = new Set(DB[t].map(o => o.id));
          const ids = Object.keys(this.snap[t]).filter(id => !existe.has(id));
          for (let i = 0; i < ids.length; i += 100) {
            const lote = ids.slice(i, i + 100);
            this.setStatus('enviando');
            const { error } = await this.sb.from(t).delete().in('id', lote);
            if (error) throw error;
            lote.forEach(id => delete this.snap[t][id]);
            this.gravarSnap();
          }
        }
      } while (this.again);
      this.setStatus('ok');
    } catch (e) { this.falha(e); }
    finally { this.busy = false; }
  },

  falha(e) {
    const semRede = !navigator.onLine || e instanceof TypeError || /fetch|network/i.test(e && e.message);
    this.setStatus(semRede ? 'offline' : 'erro');
    if (!semRede) console.error('Sincronização:', e);
    clearTimeout(this.retry);
    this.retry = setTimeout(() => this.resync(), 20000);
  },

  assinar() {
    if (this.channel) return;
    this.channel = this.sb.channel('posto-db')
      .on('postgres_changes', { event: '*', schema: 'public' }, p => this.mudancaRemota(p))
      .subscribe(st => { if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') this.setStatus('offline'); });
  },

  mudancaRemota(p) {
    const t = p.table;
    if (t === 'config') {
      if (!p.new || !p.new.nome) return;
      DB.config.nome = p.new.nome; this.snap.config = JSON.stringify({ nome: p.new.nome });
    } else if (TABELAS[t]) {
      if (p.eventType === 'DELETE') {
        const id = p.old && p.old.id; if (!id) return;
        DB[t] = DB[t].filter(o => o.id !== id); delete this.snap[t][id];
      } else {
        const novo = fromRow(t, p.new);
        const atual = DB[t].find(o => o.id === novo.id);
        // Se este aparelho tem uma alteração ainda não enviada desse item, mantém a daqui.
        if (atual && this.snap[t][novo.id] !== undefined && hash(t, atual) !== this.snap[t][novo.id]) return;
        if (atual) Object.assign(atual, novo); else DB[t].push(novo);
        this.snap[t][novo.id] = hash(t, novo);
      }
    } else return;
    this.gravarSnap(); this.gravarLocal(); this.avisarTela();
  },

  // ---------- Login ----------
  mostrarLogin(onReady) {
    let el = document.getElementById('login');
    if (!el) { el = document.createElement('div'); el.id = 'login'; el.className = 'login'; document.body.appendChild(el); }
    el.hidden = false;
    el.innerHTML = `<form class="login-card" autocomplete="on">
        <img src="icons/icon.svg" alt="" class="brand-logo" style="width:64px;height:64px">
        <h1>Posto Rossi</h1>
        <p class="muted small">Entre com o login do posto</p>
        <label class="field">E-mail<input name="email" type="email" autocomplete="username" required></label>
        <label class="field">Senha<input name="senha" type="password" autocomplete="current-password" required></label>
        <div class="login-erro" hidden></div>
        <button class="btn primary big block" type="submit">Entrar</button>
      </form>`;
    const form = el.querySelector('form'), erro = el.querySelector('.login-erro'), btn = el.querySelector('button');
    form.onsubmit = async e => {
      e.preventDefault();
      erro.hidden = true; btn.disabled = true; btn.textContent = 'Entrando…';
      const { data, error } = await this.sb.auth.signInWithPassword({ email: form.email.value.trim(), password: form.senha.value });
      btn.disabled = false; btn.textContent = 'Entrar';
      if (error) {
        erro.textContent = /invalid/i.test(error.message) ? 'E-mail ou senha incorretos.' : 'Não foi possível entrar: ' + error.message;
        erro.hidden = false; return;
      }
      this.user = data.user;
      el.hidden = true; el.innerHTML = '';
      if (onReady) onReady();
      await this.depoisDoLogin();
    };
  },

  async sair() {
    await this.sb.auth.signOut();
    this.limparESair();
  },
  limparESair() {
    // Ao sair, apaga a cópia local para ninguém ver os dados neste aparelho.
    localStorage.removeItem(KEY); localStorage.removeItem(SNAPKEY);
    location.reload();
  },
};
window.Sync = Sync;
