-- Tabela de teste só para conferir a conexão do app com o banco.
create table public.todos (
  id bigint generated always as identity primary key,
  title text not null
);

alter table public.todos enable row level security;

grant select on public.todos to anon, authenticated;

create policy "Qualquer um pode ler os todos de teste"
  on public.todos for select
  to anon, authenticated
  using (true);

insert into public.todos (title) values ('Conexão com o Supabase funcionando!');
