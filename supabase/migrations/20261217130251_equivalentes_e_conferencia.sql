-- Conversões entre marcas: códigos equivalentes de cada produto (ex.: "PSL55, W712/83, PH5949").
alter table public.produtos
  add column equivalentes text not null default '';

-- Aplicações cadastradas pelo Claude a partir de catálogos ficam "a conferir" até alguém confirmar.
alter table public.veiculos
  add column conferido boolean not null default true,
  add column fonte text not null default '';
