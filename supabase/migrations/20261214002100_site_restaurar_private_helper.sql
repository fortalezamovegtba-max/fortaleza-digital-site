-- Keep the site backup restore RPC compatible with the private RLS helper schema.
-- The helper was moved from public to private by migration 20261214001418.
-- Preserve SECURITY INVOKER, function grants, transaction behavior and payload validation.
CREATE OR REPLACE FUNCTION public.site_restaurar(p_site text, p_dados jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path TO ''
AS $function$
DECLARE
  v_set jsonb;
  n_t int;
  n_f int;
  n_i int;
  n_p int;
  k text;
BEGIN
  IF p_site IS NULL OR p_site NOT IN ('digital', 'move') THEN
    RAISE EXCEPTION 'Site inválido.';
  END IF;

  IF NOT private.site_eh_dono(p_site) THEN
    RAISE EXCEPTION 'Só o dono do site pode restaurar um backup.';
  END IF;

  IF p_dados IS NULL OR jsonb_typeof(p_dados) <> 'object' THEN
    RAISE EXCEPTION 'Arquivo de backup inválido.';
  END IF;
  IF coalesce(p_dados->>'versao', '') <> '1'
     OR (p_dados->>'site') IS DISTINCT FROM p_site THEN
    RAISE EXCEPTION 'Este backup não é deste site ou é de uma versão que o painel não reconhece.';
  END IF;

  FOREACH k IN ARRAY ARRAY['texts', 'fotos', 'itens', 'posts'] LOOP
    IF jsonb_typeof(p_dados->k) IS DISTINCT FROM 'array' THEN
      RAISE EXCEPTION 'Backup incompleto: falta a lista "%".', k;
    END IF;
    IF jsonb_array_length(p_dados->k) > 5000 THEN
      RAISE EXCEPTION 'Backup grande demais na lista "%".', k;
    END IF;
  END LOOP;

  -- All changes remain in one transaction: any failure rolls everything back.
  DELETE FROM public.site_fotos WHERE site = p_site;
  DELETE FROM public.site_itens WHERE site = p_site;
  DELETE FROM public.site_posts WHERE site = p_site;
  DELETE FROM public.site_texts WHERE site = p_site;

  INSERT INTO public.site_texts (site, key, value)
  SELECT p_site, r.key, r.value
  FROM jsonb_populate_recordset(NULL::public.site_texts, p_dados->'texts') r;
  GET DIAGNOSTICS n_t = ROW_COUNT;

  INSERT INTO public.site_itens
  SELECT *
  FROM jsonb_populate_recordset(NULL::public.site_itens,
    (SELECT coalesce(jsonb_agg(e || jsonb_build_object('site', p_site)), '[]'::jsonb)
     FROM jsonb_array_elements(p_dados->'itens') e));
  GET DIAGNOSTICS n_i = ROW_COUNT;

  INSERT INTO public.site_fotos
  SELECT *
  FROM jsonb_populate_recordset(NULL::public.site_fotos,
    (SELECT coalesce(jsonb_agg(e || jsonb_build_object('site', p_site)), '[]'::jsonb)
     FROM jsonb_array_elements(p_dados->'fotos') e));
  GET DIAGNOSTICS n_f = ROW_COUNT;

  INSERT INTO public.site_posts
  SELECT *
  FROM jsonb_populate_recordset(NULL::public.site_posts,
    (SELECT coalesce(jsonb_agg(e || jsonb_build_object('site', p_site)), '[]'::jsonb)
     FROM jsonb_array_elements(p_dados->'posts') e));
  GET DIAGNOSTICS n_p = ROW_COUNT;

  v_set := p_dados->'settings';
  IF jsonb_typeof(v_set) = 'array' THEN
    v_set := v_set->0;
  END IF;
  IF jsonb_typeof(v_set) = 'object' THEN
    INSERT INTO public.site_settings (site, sections_order, sections_off)
    VALUES (p_site,
            coalesce(v_set->>'sections_order', ''),
            coalesce(v_set->>'sections_off', ''))
    ON CONFLICT (site) DO UPDATE
      SET sections_order = excluded.sections_order,
          sections_off = excluded.sections_off;
  END IF;

  RETURN jsonb_build_object(
    'textos', n_t,
    'itens', n_i,
    'fotos', n_f,
    'publicacoes', n_p
  );
END;
$function$;
