-- Apelido (o que aparece no sorteio e nas listas) e nome completo (vai junto do endereço).
-- A coluna "nome" passa a guardar o nome completo.
alter table amigo_oculto.participantes add column if not exists apelido text check (length(apelido) <= 60);
update amigo_oculto.participantes set apelido = left(nome, 60) where apelido is null and nome is not null;

-- Nome que aparece para os outros
create or replace function amigo_oculto.nome_exibicao(p amigo_oculto.participantes) returns text
language sql immutable set search_path = '' as $$ select coalesce(p.apelido, p.nome, p.email) $$;
revoke all on function amigo_oculto.nome_exibicao(amigo_oculto.participantes) from public, anon, authenticated;

create or replace function public.amigo_criar_evento(
  p_nome text, p_teto numeric, p_data_sorteio date, p_data_evento date, p_categoria text,
  p_host_email text, p_host_nome text, p_host_participa boolean default true, p_hora_sorteio time default null,
  p_sorteio_automatico boolean default true)
returns json language plpgsql volatile security definer set search_path = '' as $$
declare e amigo_oculto.eventos; ptoken text;
begin
  if coalesce(trim(p_nome),'') = '' then raise exception 'Dê um nome ao evento'; end if;
  insert into amigo_oculto.eventos(nome, teto, data_sorteio, hora_sorteio, data_evento, categoria, sorteio_automatico)
    values (trim(p_nome), p_teto, p_data_sorteio, p_hora_sorteio, p_data_evento, nullif(trim(p_categoria),''),
            coalesce(p_sorteio_automatico, true))
    returning * into e;
  if p_host_participa and coalesce(trim(p_host_email),'') <> '' then
    insert into amigo_oculto.participantes(evento_id, email, apelido, e_host)
      values (e.id, lower(trim(p_host_email)), nullif(left(trim(p_host_nome), 60),''), true)
      returning token into ptoken;
  end if;
  return json_build_object('admin_token', e.admin_token, 'participante_token', ptoken);
end $$;

create or replace function public.amigo_adicionar_participante(p_admin_token text, p_email text, p_nome text)
returns json language plpgsql volatile security definer set search_path = '' as $$
declare e amigo_oculto.eventos; p amigo_oculto.participantes;
begin
  e := amigo_oculto.evento_por_admin(p_admin_token);
  if e.sorteado_em is not null then raise exception 'O sorteio já foi feito'; end if;
  if lower(trim(p_email)) !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Email inválido'; end if;
  if (select count(*) from amigo_oculto.participantes where evento_id = e.id) >= 100 then
    raise exception 'Limite de 100 participantes'; end if;
  insert into amigo_oculto.participantes(evento_id, email, apelido)
    values (e.id, lower(trim(p_email)), nullif(left(trim(p_nome), 60),''))
    on conflict (evento_id, email) do nothing returning * into p;
  if p.id is null then raise exception 'Esse email já está na lista'; end if;
  return json_build_object('id', p.id, 'token', p.token);
end $$;

drop function if exists public.amigo_salvar_perfil(text, text, text, text);
create function public.amigo_salvar_perfil(p_token text, p_nome text, p_endereco text, p_desejos text, p_apelido text default null)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if coalesce(trim(p_apelido),'') = '' then raise exception 'Preencha seu apelido'; end if;
  if coalesce(trim(p_nome),'') = '' then raise exception 'Preencha seu nome completo'; end if;
  update amigo_oculto.participantes
     set apelido = left(trim(p_apelido), 60), nome = trim(p_nome),
         endereco = nullif(trim(p_endereco),''), desejos = nullif(trim(p_desejos),''),
         confirmado_em = coalesce(confirmado_em, now())
   where token = p_token;
  if not found then raise exception 'Convite não encontrado'; end if;
end $$;

create or replace function public.amigo_painel(p_admin_token text)
returns json language plpgsql volatile security definer set search_path = '' as $$
declare e amigo_oculto.eventos;
begin
  e := amigo_oculto.evento_por_admin(p_admin_token);
  if amigo_oculto.sorteio_vencido(e) then
    begin perform amigo_oculto.realizar_sorteio(e.id); exception when others then null; end;
    e := amigo_oculto.evento_por_admin(p_admin_token);
  end if;
  return json_build_object(
    'evento', json_build_object('id', e.id, 'nome', e.nome, 'teto', e.teto, 'data_sorteio', e.data_sorteio,
       'hora_sorteio', to_char(e.hora_sorteio, 'HH24:MI'), 'sorteio_automatico', e.sorteio_automatico,
       'data_evento', e.data_evento, 'categoria', e.categoria, 'sorteado_em', e.sorteado_em),
    'participantes', coalesce((select json_agg(json_build_object('id', p.id, 'email', p.email,
        'nome', coalesce(p.apelido, p.nome), 'apelido', p.apelido, 'nome_completo', p.nome,
        'token', p.token, 'e_host', p.e_host, 'preenchido', p.confirmado_em is not null,
        'convite_enviado_em', p.convite_enviado_em) order by p.criado_em)
        from amigo_oculto.participantes p where p.evento_id = e.id), '[]'),
    'exclusoes', coalesce((select json_agg(json_build_object('a', x.a, 'b', x.b))
        from amigo_oculto.exclusoes x where x.evento_id = e.id), '[]'));
end $$;

create or replace function public.amigo_minha_pagina(p_token text)
returns json language plpgsql volatile security definer set search_path = '' as $$
declare me amigo_oculto.participantes; e amigo_oculto.eventos; amigo json;
begin
  select * into me from amigo_oculto.participantes where token = p_token;
  if not found then raise exception 'Convite não encontrado' using errcode = 'P0002'; end if;
  select * into e from amigo_oculto.eventos where id = me.evento_id;
  if amigo_oculto.sorteio_vencido(e) then
    begin perform amigo_oculto.realizar_sorteio(e.id); exception when others then null; end;
    select * into e from amigo_oculto.eventos where id = me.evento_id;
  end if;
  if e.sorteado_em is not null then
    select json_build_object('nome', coalesce(r.apelido, r.nome, r.email), 'nome_completo', r.nome,
                             'endereco', r.endereco, 'desejos', r.desejos)
      into amigo
      from amigo_oculto.sorteio s join amigo_oculto.participantes r on r.id = s.quem_recebe
      where s.quem_da = me.id;
  end if;
  return json_build_object(
    'evento', json_build_object('nome', e.nome, 'teto', e.teto, 'data_sorteio', e.data_sorteio,
       'hora_sorteio', to_char(e.hora_sorteio, 'HH24:MI'), 'sorteio_automatico', e.sorteio_automatico,
       'data_evento', e.data_evento, 'categoria', e.categoria, 'sorteado', e.sorteado_em is not null),
    'eu', json_build_object('email', me.email, 'nome', coalesce(me.apelido, me.nome), 'apelido', me.apelido,
       'nome_completo', me.nome, 'endereco', me.endereco, 'desejos', me.desejos,
       'preenchido', me.confirmado_em is not null),
    'participantes', coalesce((select json_agg(json_build_object('nome', coalesce(p.apelido, p.nome, 'Convidado(a)'),
        'preenchido', p.confirmado_em is not null, 'voce', p.id = me.id) order by p.criado_em)
        from amigo_oculto.participantes p where p.evento_id = e.id), '[]'),
    'amigo', amigo);
end $$;

create or replace function public.amigo_dados_convite(p_admin_token text, p_participante uuid)
returns json language plpgsql volatile security definer set search_path = '' as $$
declare e amigo_oculto.eventos; p amigo_oculto.participantes; host text; hoje int;
begin
  e := amigo_oculto.evento_por_admin(p_admin_token);
  select * into p from amigo_oculto.participantes where id = p_participante and evento_id = e.id;
  if not found then raise exception 'Participante não encontrado'; end if;
  if p.convite_enviado_em > now() - interval '1 minute' then
    raise exception 'O convite para essa pessoa acabou de ser enviado. Espere um minutinho para mandar de novo.';
  end if;
  select count(*) into hoje from amigo_oculto.participantes where convite_enviado_em > now() - interval '24 hours';
  if hoje >= 300 then raise exception 'Limite de convites do dia atingido. Tente de novo amanhã.'; end if;
  select coalesce(h.apelido, h.nome, h.email) into host from amigo_oculto.participantes h where h.evento_id = e.id and h.e_host limit 1;
  return json_build_object('email', p.email, 'nome', coalesce(p.apelido, p.nome), 'token', p.token, 'organizador', host,
    'evento', json_build_object('nome', e.nome, 'teto', e.teto, 'categoria', e.categoria,
      'data_sorteio', e.data_sorteio, 'hora_sorteio', to_char(e.hora_sorteio, 'HH24:MI'),
      'sorteio_automatico', e.sorteio_automatico, 'data_evento', e.data_evento));
end $$;

do $$ declare f text; begin
  for f in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname like 'amigo\_%' loop
    execute format('revoke all on function %s from public', f);
    execute format('grant execute on function %s to anon, authenticated', f);
  end loop;
end $$;
