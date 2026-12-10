-- Horário do sorteio (horário de Brasília). Sem horário = meia-noite.
alter table amigo_oculto.eventos add column if not exists hora_sorteio time;

create or replace function amigo_oculto.sorteio_vencido(e amigo_oculto.eventos) returns boolean
language sql stable set search_path = '' as $$
  select e.sorteado_em is null and e.data_sorteio is not null
     and (e.data_sorteio + coalesce(e.hora_sorteio, time '00:00')) <= (now() at time zone 'America/Sao_Paulo')
$$;
revoke all on function amigo_oculto.sorteio_vencido(amigo_oculto.eventos) from public, anon, authenticated;

drop function if exists public.amigo_criar_evento(text, numeric, date, date, text, text, text, boolean);
drop function if exists public.amigo_atualizar_evento(text, text, numeric, date, date, text);

create function public.amigo_criar_evento(
  p_nome text, p_teto numeric, p_data_sorteio date, p_data_evento date, p_categoria text,
  p_host_email text, p_host_nome text, p_host_participa boolean default true, p_hora_sorteio time default null)
returns json language plpgsql volatile security definer set search_path = '' as $$
declare e amigo_oculto.eventos; ptoken text;
begin
  if coalesce(trim(p_nome),'') = '' then raise exception 'Dê um nome ao evento'; end if;
  insert into amigo_oculto.eventos(nome, teto, data_sorteio, hora_sorteio, data_evento, categoria)
    values (trim(p_nome), p_teto, p_data_sorteio, p_hora_sorteio, p_data_evento, nullif(trim(p_categoria),''))
    returning * into e;
  if p_host_participa and coalesce(trim(p_host_email),'') <> '' then
    insert into amigo_oculto.participantes(evento_id, email, nome, e_host)
      values (e.id, lower(trim(p_host_email)), nullif(trim(p_host_nome),''), true)
      returning token into ptoken;
  end if;
  return json_build_object('admin_token', e.admin_token, 'participante_token', ptoken);
end $$;

create function public.amigo_atualizar_evento(p_admin_token text,
  p_nome text, p_teto numeric, p_data_sorteio date, p_data_evento date, p_categoria text, p_hora_sorteio time default null)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare e amigo_oculto.eventos;
begin
  e := amigo_oculto.evento_por_admin(p_admin_token);
  if coalesce(trim(p_nome),'') = '' then raise exception 'Dê um nome ao evento'; end if;
  update amigo_oculto.eventos set nome = trim(p_nome), teto = p_teto, data_sorteio = p_data_sorteio,
    hora_sorteio = p_hora_sorteio, data_evento = p_data_evento, categoria = nullif(trim(p_categoria),'')
  where id = e.id;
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
       'hora_sorteio', to_char(e.hora_sorteio, 'HH24:MI'),
       'data_evento', e.data_evento, 'categoria', e.categoria, 'sorteado_em', e.sorteado_em),
    'participantes', coalesce((select json_agg(json_build_object('id', p.id, 'email', p.email, 'nome', p.nome,
        'token', p.token, 'e_host', p.e_host, 'preenchido', p.confirmado_em is not null) order by p.criado_em)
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
    select json_build_object('nome', coalesce(r.nome, r.email), 'endereco', r.endereco, 'desejos', r.desejos)
      into amigo
      from amigo_oculto.sorteio s join amigo_oculto.participantes r on r.id = s.quem_recebe
      where s.quem_da = me.id;
  end if;
  return json_build_object(
    'evento', json_build_object('nome', e.nome, 'teto', e.teto, 'data_sorteio', e.data_sorteio,
       'hora_sorteio', to_char(e.hora_sorteio, 'HH24:MI'),
       'data_evento', e.data_evento, 'categoria', e.categoria, 'sorteado', e.sorteado_em is not null),
    'eu', json_build_object('email', me.email, 'nome', me.nome, 'endereco', me.endereco, 'desejos', me.desejos,
       'preenchido', me.confirmado_em is not null),
    'participantes', coalesce((select json_agg(json_build_object('nome', coalesce(p.nome, 'Convidado(a)'),
        'preenchido', p.confirmado_em is not null) order by p.criado_em)
        from amigo_oculto.participantes p where p.evento_id = e.id), '[]'),
    'amigo', amigo);
end $$;

-- desfazer também limpa o horário
create or replace function public.amigo_desfazer_sorteio(p_admin_token text)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare e amigo_oculto.eventos;
begin
  e := amigo_oculto.evento_por_admin(p_admin_token);
  delete from amigo_oculto.sorteio where evento_id = e.id;
  update amigo_oculto.eventos set sorteado_em = null, data_sorteio = null, hora_sorteio = null where id = e.id;
end $$;

do $$ declare f text; begin
  for f in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname like 'amigo\_%' loop
    execute format('revoke all on function %s from public', f);
    execute format('grant execute on function %s to anon, authenticated', f);
  end loop;
end $$;
