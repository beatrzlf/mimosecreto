-- Email automático com o resultado do sorteio ("Você tirou…").
alter table amigo_oculto.participantes add column if not exists resultado_enviado_em timestamptz;

-- O sorteio, ao terminar, pede para a função enviar-resultado mandar os emails.
-- O pedido (pg_net) só sai depois que a transação confirma; se o sorteio falhar, nada é enviado.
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
      begin
        perform net.http_post(
          url := 'https://qsifhvndycpnygldixpk.supabase.co/functions/v1/enviar-resultado',
          body := jsonb_build_object('evento_id', p_evento),
          headers := '{"Content-Type": "application/json"}'::jsonb,
          timeout_milliseconds := 60000);
      exception when others then
        raise warning 'Não foi possível pedir o envio dos resultados: %', sqlerrm;
      end;
      return true;
    end if;
  end loop;
  raise exception 'Não foi possível sortear respeitando todas as exclusões. Tente remover alguma exclusão.';
end $$;
revoke all on function amigo_oculto.realizar_sorteio(uuid) from public, anon, authenticated;

-- Desfazer o sorteio libera os emails de resultado para o próximo sorteio.
create or replace function public.amigo_desfazer_sorteio(p_admin_token text)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare e amigo_oculto.eventos;
begin
  e := amigo_oculto.evento_por_admin(p_admin_token);
  delete from amigo_oculto.sorteio where evento_id = e.id;
  update amigo_oculto.participantes set resultado_enviado_em = null where evento_id = e.id;
  update amigo_oculto.eventos set sorteado_em = null, data_sorteio = null, hora_sorteio = null where id = e.id;
end $$;
revoke all on function public.amigo_desfazer_sorteio(text) from public;
grant execute on function public.amigo_desfazer_sorteio(text) to anon, authenticated;
