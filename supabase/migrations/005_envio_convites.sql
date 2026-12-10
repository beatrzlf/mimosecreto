-- Envio automático de convites por email (pela função enviar-convite).
alter table amigo_oculto.participantes add column if not exists convite_enviado_em timestamptz;

-- Dados para montar o email. Só funciona com o link do organizador.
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
  -- trava de segurança contra abuso: no máximo 300 convites por dia no site todo
  select count(*) into hoje from amigo_oculto.participantes where convite_enviado_em > now() - interval '24 hours';
  if hoje >= 300 then raise exception 'Limite de convites do dia atingido. Tente de novo amanhã.'; end if;
  select coalesce(nome, email) into host from amigo_oculto.participantes where evento_id = e.id and e_host limit 1;
  return json_build_object('email', p.email, 'nome', p.nome, 'token', p.token, 'organizador', host,
    'evento', json_build_object('nome', e.nome, 'teto', e.teto, 'categoria', e.categoria,
      'data_sorteio', e.data_sorteio, 'hora_sorteio', to_char(e.hora_sorteio, 'HH24:MI'),
      'sorteio_automatico', e.sorteio_automatico, 'data_evento', e.data_evento));
end $$;

create or replace function public.amigo_marcar_convite_enviado(p_admin_token text, p_participante uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare e amigo_oculto.eventos;
begin
  e := amigo_oculto.evento_por_admin(p_admin_token);
  update amigo_oculto.participantes set convite_enviado_em = now() where id = p_participante and evento_id = e.id;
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
    'participantes', coalesce((select json_agg(json_build_object('id', p.id, 'email', p.email, 'nome', p.nome,
        'token', p.token, 'e_host', p.e_host, 'preenchido', p.confirmado_em is not null,
        'convite_enviado_em', p.convite_enviado_em) order by p.criado_em)
        from amigo_oculto.participantes p where p.evento_id = e.id), '[]'),
    'exclusoes', coalesce((select json_agg(json_build_object('a', x.a, 'b', x.b))
        from amigo_oculto.exclusoes x where x.evento_id = e.id), '[]'));
end $$;

do $$ declare f text; begin
  for f in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname like 'amigo\_%' loop
    execute format('revoke all on function %s from public', f);
    execute format('grant execute on function %s to anon, authenticated', f);
  end loop;
end $$;
