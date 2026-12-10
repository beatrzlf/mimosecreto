-- Mimo Secreto: funções chamadas pelo site (/rest/v1/rpc/amigo_*).
-- Acesso por tokens secretos: admin_token (organizador) e token (participante).

create or replace function public.amigo_criar_evento(
  p_nome text, p_teto numeric, p_data_sorteio date, p_data_evento date, p_categoria text,
  p_host_email text, p_host_nome text, p_host_participa boolean default true)
returns json language plpgsql volatile security definer set search_path = '' as $$
declare e amigo_oculto.eventos; ptoken text;
begin
  if coalesce(trim(p_nome),'') = '' then raise exception 'Dê um nome ao evento'; end if;
  insert into amigo_oculto.eventos(nome, teto, data_sorteio, data_evento, categoria)
    values (trim(p_nome), p_teto, p_data_sorteio, p_data_evento, nullif(trim(p_categoria),''))
    returning * into e;
  if p_host_participa and coalesce(trim(p_host_email),'') <> '' then
    insert into amigo_oculto.participantes(evento_id, email, nome, e_host)
      values (e.id, lower(trim(p_host_email)), nullif(trim(p_host_nome),''), true)
      returning token into ptoken;
  end if;
  return json_build_object('admin_token', e.admin_token, 'participante_token', ptoken);
end $$;

create or replace function public.amigo_painel(p_admin_token text)
returns json language plpgsql volatile security definer set search_path = '' as $$
declare e amigo_oculto.eventos;
begin
  e := amigo_oculto.evento_por_admin(p_admin_token);
  if e.sorteado_em is null and e.data_sorteio is not null
     and e.data_sorteio <= (now() at time zone 'America/Sao_Paulo')::date then
    begin perform amigo_oculto.realizar_sorteio(e.id); exception when others then null; end;
    e := amigo_oculto.evento_por_admin(p_admin_token);
  end if;
  return json_build_object(
    'evento', json_build_object('id', e.id, 'nome', e.nome, 'teto', e.teto, 'data_sorteio', e.data_sorteio,
       'data_evento', e.data_evento, 'categoria', e.categoria, 'sorteado_em', e.sorteado_em),
    'participantes', coalesce((select json_agg(json_build_object('id', p.id, 'email', p.email, 'nome', p.nome,
        'token', p.token, 'e_host', p.e_host, 'preenchido', p.confirmado_em is not null) order by p.criado_em)
        from amigo_oculto.participantes p where p.evento_id = e.id), '[]'),
    'exclusoes', coalesce((select json_agg(json_build_object('a', x.a, 'b', x.b))
        from amigo_oculto.exclusoes x where x.evento_id = e.id), '[]'));
end $$;

create or replace function public.amigo_atualizar_evento(p_admin_token text,
  p_nome text, p_teto numeric, p_data_sorteio date, p_data_evento date, p_categoria text)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare e amigo_oculto.eventos;
begin
  e := amigo_oculto.evento_por_admin(p_admin_token);
  if coalesce(trim(p_nome),'') = '' then raise exception 'Dê um nome ao evento'; end if;
  update amigo_oculto.eventos set nome = trim(p_nome), teto = p_teto, data_sorteio = p_data_sorteio,
    data_evento = p_data_evento, categoria = nullif(trim(p_categoria),'') where id = e.id;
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
  insert into amigo_oculto.participantes(evento_id, email, nome)
    values (e.id, lower(trim(p_email)), nullif(trim(p_nome),''))
    on conflict (evento_id, email) do nothing returning * into p;
  if p.id is null then raise exception 'Esse email já está na lista'; end if;
  return json_build_object('id', p.id, 'token', p.token);
end $$;

create or replace function public.amigo_remover_participante(p_admin_token text, p_participante uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare e amigo_oculto.eventos;
begin
  e := amigo_oculto.evento_por_admin(p_admin_token);
  if e.sorteado_em is not null then raise exception 'O sorteio já foi feito'; end if;
  delete from amigo_oculto.participantes where id = p_participante and evento_id = e.id;
end $$;

create or replace function public.amigo_definir_exclusao(p_admin_token text, p_a uuid, p_b uuid, p_ativa boolean)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare e amigo_oculto.eventos;
begin
  e := amigo_oculto.evento_por_admin(p_admin_token);
  if e.sorteado_em is not null then raise exception 'O sorteio já foi feito'; end if;
  if p_a = p_b then raise exception 'Escolha duas pessoas diferentes'; end if;
  if (select count(*) from amigo_oculto.participantes where id in (p_a,p_b) and evento_id = e.id) <> 2 then
    raise exception 'Participante não encontrado'; end if;
  if p_ativa then
    insert into amigo_oculto.exclusoes(evento_id, a, b) values (e.id, least(p_a,p_b), greatest(p_a,p_b))
      on conflict do nothing;
  else
    delete from amigo_oculto.exclusoes where evento_id = e.id and a = least(p_a,p_b) and b = greatest(p_a,p_b);
  end if;
end $$;

create or replace function public.amigo_sortear(p_admin_token text)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare e amigo_oculto.eventos;
begin
  e := amigo_oculto.evento_por_admin(p_admin_token);
  if e.sorteado_em is not null then raise exception 'O sorteio já foi feito'; end if;
  perform amigo_oculto.realizar_sorteio(e.id);
end $$;

create or replace function public.amigo_desfazer_sorteio(p_admin_token text)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare e amigo_oculto.eventos;
begin
  e := amigo_oculto.evento_por_admin(p_admin_token);
  delete from amigo_oculto.sorteio where evento_id = e.id;
  update amigo_oculto.eventos set sorteado_em = null, data_sorteio = null where id = e.id;
end $$;

create or replace function public.amigo_minha_pagina(p_token text)
returns json language plpgsql volatile security definer set search_path = '' as $$
declare me amigo_oculto.participantes; e amigo_oculto.eventos; amigo json;
begin
  select * into me from amigo_oculto.participantes where token = p_token;
  if not found then raise exception 'Convite não encontrado' using errcode = 'P0002'; end if;
  select * into e from amigo_oculto.eventos where id = me.evento_id;
  if e.sorteado_em is null and e.data_sorteio is not null
     and e.data_sorteio <= (now() at time zone 'America/Sao_Paulo')::date then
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
       'data_evento', e.data_evento, 'categoria', e.categoria, 'sorteado', e.sorteado_em is not null),
    'eu', json_build_object('email', me.email, 'nome', me.nome, 'endereco', me.endereco, 'desejos', me.desejos,
       'preenchido', me.confirmado_em is not null),
    'participantes', coalesce((select json_agg(json_build_object('nome', coalesce(p.nome, 'Convidado(a)'),
        'preenchido', p.confirmado_em is not null) order by p.criado_em)
        from amigo_oculto.participantes p where p.evento_id = e.id), '[]'),
    'amigo', amigo);
end $$;

create or replace function public.amigo_salvar_perfil(p_token text, p_nome text, p_endereco text, p_desejos text)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if coalesce(trim(p_nome),'') = '' then raise exception 'Preencha seu nome'; end if;
  update amigo_oculto.participantes
     set nome = trim(p_nome), endereco = nullif(trim(p_endereco),''), desejos = nullif(trim(p_desejos),''),
         confirmado_em = coalesce(confirmado_em, now())
   where token = p_token;
  if not found then raise exception 'Convite não encontrado'; end if;
end $$;

do $$ declare f text; begin
  for f in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname like 'amigo\_%' loop
    execute format('revoke all on function %s from public', f);
    execute format('grant execute on function %s to anon, authenticated', f);
  end loop;
  for f in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'amigo_oculto' loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
  end loop;
end $$;
