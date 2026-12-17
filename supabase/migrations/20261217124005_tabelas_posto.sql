-- Tabelas do app Posto Rossi.
-- Os ids são gerados pelo próprio app (texto), para funcionar igual ao armazenamento local.
-- Acesso: só usuários logados (o login do posto). Cadastro público fica desligado no Auth,
-- então só entra quem o dono criar no painel do Supabase.

create table public.config (
  id smallint primary key default 1 check (id = 1),
  nome text not null default 'Posto Rossi',
  updated_at timestamptz not null default now()
);
insert into public.config (id) values (1);

create table public.produtos (
  id text primary key,
  nome text not null,
  categoria text not null,
  marca text not null default '',
  codigo text not null default '',
  preco numeric(12, 2) not null default 0,
  estoque numeric(12, 2),            -- null = não controla estoque
  unidade text not null default 'un',
  exemplo boolean not null default false,
  updated_at timestamptz not null default now()
);

create table public.veiculos (
  id text primary key,
  marca text not null,
  modelo text not null,
  motor text not null default '',
  anos text not null default '',
  filtro_oleo text not null default '',  -- id de produto (sem FK: produto pode ser apagado)
  oleo text not null default '',
  litros numeric(6, 2) not null default 0,
  filtro_ar text not null default '',
  filtro_comb text not null default '',
  obs text not null default '',
  exemplo boolean not null default false,
  updated_at timestamptz not null default now()
);

create table public.clientes (
  id text primary key,
  nome text not null,
  telefone text not null default '',
  documento text not null default '',
  obs text not null default '',
  exemplo boolean not null default false,
  updated_at timestamptz not null default now()
);

create table public.atendimentos (
  id text primary key,
  tipo text not null check (tipo in ('troca', 'lavagem')),
  data date not null,
  hora text not null default '',
  placa text not null default '',
  veiculo_id text not null default '',
  veiculo_nome text not null default '',
  km text not null default '',
  cliente_nome text not null default '',
  cliente_id text not null default '',
  pagamento text not null,
  itens jsonb not null default '[]'::jsonb,   -- [{produtoId, nome, qtd, preco}]
  total numeric(12, 2) not null default 0,
  status text,                                -- lavagem: aguardando/lavando/pronto/entregue
  hora_entrega text,
  obs text not null default '',
  updated_at timestamptz not null default now()
);
create index atendimentos_data_idx on public.atendimentos (data);

create table public.movimentos (
  id text primary key,
  cliente_id text not null references public.clientes (id) on delete cascade,
  tipo text not null check (tipo in ('nota', 'pagamento')),
  data date not null,
  valor numeric(12, 2) not null check (valor >= 0),
  numero text not null default '',
  descricao text not null default '',
  forma text not null default '',
  recebido_por text not null default '',
  atendimento_id text not null default '',
  exemplo boolean not null default false,
  updated_at timestamptz not null default now()
);
create index movimentos_cliente_idx on public.movimentos (cliente_id);
create index movimentos_data_idx on public.movimentos (data);

-- updated_at automático
create function public.tocar_updated_at() returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['config', 'produtos', 'veiculos', 'clientes', 'atendimentos', 'movimentos'] loop
    execute format('create trigger %I before update on public.%I for each row execute function public.tocar_updated_at()', t || '_updated_at', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy %L on public.%I for select to authenticated using (true)', 'Equipe do posto le', t);
    execute format('create policy %L on public.%I for insert to authenticated with check (true)', 'Equipe do posto cria', t);
    execute format('create policy %L on public.%I for update to authenticated using (true) with check (true)', 'Equipe do posto altera', t);
    execute format('create policy %L on public.%I for delete to authenticated using (true)', 'Equipe do posto apaga', t);
    execute format('alter publication supabase_realtime add table public.%I', t);
  end loop;
end;
$$;

revoke execute on function public.tocar_updated_at() from public, anon, authenticated;
