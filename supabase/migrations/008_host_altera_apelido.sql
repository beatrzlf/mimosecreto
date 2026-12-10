-- O organizador pode trocar o apelido de qualquer participante (inclusive depois do sorteio:
-- só muda o nome que aparece, não muda quem tirou quem).
create or replace function public.amigo_alterar_apelido(p_admin_token text, p_participante uuid, p_apelido text)
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare e amigo_oculto.eventos; v text := nullif(trim(p_apelido), '');
begin
  e := amigo_oculto.evento_por_admin(p_admin_token);
  if v is null then raise exception 'Escreva um apelido'; end if;
  if length(v) > 60 then raise exception 'Apelido muito longo (máximo 60 letras)'; end if;
  update amigo_oculto.participantes set apelido = v
   where id = p_participante and evento_id = e.id;
  if not found then raise exception 'Participante não encontrado'; end if;
end $$;

revoke all on function public.amigo_alterar_apelido(text, uuid, text) from public;
grant execute on function public.amigo_alterar_apelido(text, uuid, text) to anon, authenticated;
