-- Serializa gravações do snapshot do CRM para impedir perda de atualizações concorrentes.
-- Esta definição já foi aplicada e conferida no projeto Supabase xefeimjmvofeujcqlnuv.
CREATE OR REPLACE FUNCTION public.crm_snapshot_gravar(p_token text, p_dono text, p_dados text)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
declare
  v bigint;
  atual cofre.snapshot;
begin
  -- Confere o segredo antes de acessar ou bloquear o snapshot.
  perform cofre._confere(p_token);

  if p_dono is null or length(p_dono) > 100 then
    raise exception 'dono_invalido';
  end if;

  if p_dados is null or length(p_dados) > 60000000 then
    raise exception 'dados_invalidos';
  end if;

  -- Serializa gravações concorrentes: evita duas requisições lerem a
  -- mesma versão e uma sobrescrever silenciosamente a outra.
  select *
    into atual
    from cofre.snapshot
   where id = 1
   for update;

  if atual.dono is distinct from p_dono then
    raise exception 'outro_dono';
  end if;

  if atual.dados is not null
     and not exists (
       select 1
         from cofre.historico
        where criado_em > now() - interval '55 minutes'
     ) then
    insert into cofre.historico (versao, dados)
    values (atual.versao, atual.dados);

    delete from cofre.historico
     where criado_em < now() - interval '15 days';

    delete from cofre.historico h
     where h.criado_em < now() - interval '48 hours'
       and exists (
         select 1
           from cofre.historico o
          where date_trunc('day', o.criado_em) = date_trunc('day', h.criado_em)
            and o.criado_em < h.criado_em
       );
  end if;

  update cofre.snapshot
     set dados = p_dados,
         versao = versao + 1,
         atualizado_em = now()
   where id = 1
     and dono = p_dono
  returning versao into v;

  if v is null then
    raise exception 'outro_dono';
  end if;

  return json_build_object('versao', v);
end
$function$;
