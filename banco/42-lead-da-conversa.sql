-- Lead do WhatsApp vira card: a mensagem recebida com "(código X)" de uma campanha ligada entra pela campanha, como o formulário. Precisa do 34.
-- Vale para teste e produção. Sem código, nada muda.
alter table public.captacao_envios add column conversa_id uuid references public.conversas on delete set null;
create index on public.captacao_envios(conversa_id) where conversa_id is not null;

-- Uma vez por conversa e campanha. Qualquer falha aqui fica só no aviso do banco: a mensagem recebida nunca se perde por causa do card.
create function public.tg_lead_da_conversa() returns trigger language plpgsql security definer set search_path='' as $$
declare cod text := (regexp_match(new.texto,'\(c[oó]digo\s+([A-Za-z0-9_-]{3,60})\)','i'))[1]; v public.conversas; k public.campanhas; c public.contatos; r uuid; dono text; neg uuid; begin
  if cod is null then return null; end if;
  begin
    select * into v from public.conversas where id=new.conversa_id;
    select a.* into k from public.campanha_aberta(cod) a where a.empresa_id=v.empresa_id;
    if k.id is null or exists(select 1 from public.captacao_envios z where z.conversa_id=v.id and z.campanha_id=k.id) then return null; end if;
    select * into c from public.contatos where id=v.contato_id;
    if public.chave_telefone(c.telefone) is null then return null; end if;
    -- Não há caixinha de aceite numa conversa: fica registrado que a pessoa começou o contato. Ela não entra na lista de ofertas.
    r := public.entrar_lead(k,c.nome,c.telefone,null,null,'{}','[]','WhatsApp','{}','Iniciou a conversa pelo WhatsApp',coalesce((select l.politica from public.captacao_lgpd l where l.empresa_id=v.empresa_id),''),null);
    if r is null then return null; end if;
    update public.captacao_envios set conversa_id=v.id where id=r returning responsavel, negocio_id into dono, neg;
    update public.negocio_historico set texto=replace(replace(texto,'Chegou pelo formulário ','Chegou pelo WhatsApp, pela campanha '),'Enviou de novo o formulário ','Chamou pelo WhatsApp, pela campanha ')
      where negocio_id=neg and tipo='nota' and criado_em=now() and (texto like 'Chegou pelo formulário %' or texto like 'Enviou de novo o formulário %');
    -- O vendedor da vez já fica com a conversa, se ele atende conversas e ninguém a assumiu.
    if dono is not null and public.equipe_ativa(v.empresa_id,dono) then update public.conversas set atendente=dono, situacao='aberta' where id=v.id and atendente is null and situacao<>'encerrada'; end if;
  exception when others then raise warning 'lead da conversa %: %', new.conversa_id, sqlerrm; end;
  return null; end $$;
create trigger lead_da_conversa after insert on public.mensagens for each row when (new.direcao='entrada' and new.texto is not null) execute function public.tg_lead_da_conversa();
revoke all on function public.tg_lead_da_conversa() from public, anon, authenticated;
