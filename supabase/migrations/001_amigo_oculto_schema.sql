-- Mimo Secreto: tabelas num esquema próprio, sem acesso direto pela API.
create schema if not exists amigo_oculto;
revoke all on schema amigo_oculto from public, anon, authenticated;

create or replace function amigo_oculto.novo_token() returns text language sql volatile set search_path = '' as $$
  select replace(gen_random_uuid()::text,'-','') || replace(gen_random_uuid()::text,'-','')
$$;

create table amigo_oculto.eventos (
  id uuid primary key default gen_random_uuid(),
  admin_token text not null unique default amigo_oculto.novo_token(),
  nome text not null check (length(nome) between 1 and 120),
  teto numeric(10,2) check (teto is null or teto >= 0),
  data_sorteio date,
  data_evento date,
  categoria text check (length(categoria) <= 200),
  sorteado_em timestamptz,
  criado_em timestamptz not null default now()
);

create table amigo_oculto.participantes (
  id uuid primary key default gen_random_uuid(),
  evento_id uuid not null references amigo_oculto.eventos(id) on delete cascade,
  token text not null unique default amigo_oculto.novo_token(),
  email text not null check (length(email) <= 254),
  nome text check (length(nome) <= 120),
  endereco text check (length(endereco) <= 500),
  desejos text check (length(desejos) <= 2000),
  e_host boolean not null default false,
  confirmado_em timestamptz,
  criado_em timestamptz not null default now(),
  unique (evento_id, email)
);
create index on amigo_oculto.participantes(evento_id);

-- Exclusões valem nos dois sentidos: guardamos o par ordenado (a < b).
create table amigo_oculto.exclusoes (
  evento_id uuid not null references amigo_oculto.eventos(id) on delete cascade,
  a uuid not null references amigo_oculto.participantes(id) on delete cascade,
  b uuid not null references amigo_oculto.participantes(id) on delete cascade,
  primary key (evento_id, a, b),
  check (a < b)
);

create table amigo_oculto.sorteio (
  evento_id uuid not null references amigo_oculto.eventos(id) on delete cascade,
  quem_da uuid primary key references amigo_oculto.participantes(id) on delete cascade,
  quem_recebe uuid not null references amigo_oculto.participantes(id) on delete cascade
);

alter table amigo_oculto.eventos enable row level security;
alter table amigo_oculto.participantes enable row level security;
alter table amigo_oculto.exclusoes enable row level security;
alter table amigo_oculto.sorteio enable row level security;
revoke all on all tables in schema amigo_oculto from public, anon, authenticated;

create or replace function amigo_oculto.evento_por_admin(p_token text) returns amigo_oculto.eventos
language plpgsql stable security definer set search_path = '' as $$
declare e amigo_oculto.eventos;
begin
  select * into e from amigo_oculto.eventos where admin_token = p_token;
  if not found then raise exception 'Evento não encontrado' using errcode = 'P0002'; end if;
  return e;
end $$;

-- Sorteio: embaralha até achar uma combinação em que ninguém tira a si mesmo
-- nem alguém de uma exclusão.
create or replace function amigo_oculto.realizar_sorteio(p_evento uuid) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare
  ids uuid[]; rec uuid[]; bloqueios text[];
  n int; tentativa int; i int; ok boolean;
begin
  perform 1 from amigo_oculto.eventos where id = p_evento and sorteado_em is null for update;
  if not found then return false; end if;

  select array_agg(id order by random()) into ids from amigo_oculto.participantes where evento_id = p_evento;
  n := coalesce(array_length(ids,1),0);
  if n < 2 then raise exception 'São necessários pelo menos 2 participantes para sortear'; end if;

  select coalesce(array_agg(a::text||'|'||b::text), '{}') into bloqueios from amigo_oculto.exclusoes where evento_id = p_evento;

  for tentativa in 1..20000 loop
    select array_agg(x order by random()) into rec from unnest(ids) x;
    ok := true;
    for i in 1..n loop
      if ids[i] = rec[i]
         or (least(ids[i]::text, rec[i]::text) || '|' || greatest(ids[i]::text, rec[i]::text)) = any(bloqueios) then
        ok := false; exit;
      end if;
    end loop;
    if ok then
      insert into amigo_oculto.sorteio(evento_id, quem_da, quem_recebe)
        select p_evento, ids[k], rec[k] from generate_series(1,n) k;
      update amigo_oculto.eventos set sorteado_em = now() where id = p_evento;
      return true;
    end if;
  end loop;
  raise exception 'Não foi possível sortear respeitando todas as exclusões. Tente remover alguma exclusão.';
end $$;
