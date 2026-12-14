-- Least privilege for the administrative roles.
-- Owner: full control, including destructive operations and backup restore.
-- Editor: create/update/publish content and handle contact requests, but cannot
-- delete content or contact records and cannot inspect user/reader contact data.
-- Reader: view site content and history only; no access to contact submissions.
--
-- This project is shared by the FDS and Fortaleza Move sites.

BEGIN;

-- Destructive content operations belong to the site owner only.
ALTER POLICY site_fotos_apagar
  ON public.site_fotos
  USING (private.site_eh_dono(site));

ALTER POLICY site_itens_apagar
  ON public.site_itens
  USING (private.site_eh_dono(site));

ALTER POLICY site_posts_apagar
  ON public.site_posts
  USING (private.site_eh_dono(site));

-- Contact details contain personal data: only owners and editors can read them.
ALTER POLICY site_leads_ler
  ON public.site_leads
  USING (private.site_pode_editar(site));

-- Deleting stored photo binaries is also owner-only.
ALTER POLICY "site fotos: editor apaga"
  ON storage.objects
  USING (
    bucket_id = 'site-fotos'
    AND (storage.foldername(name))[1] = ANY (ARRAY['digital'::text, 'move'::text])
    AND private.site_eh_dono((storage.foldername(name))[1])
  );

COMMENT ON POLICY site_fotos_apagar ON public.site_fotos
  IS 'Somente o dono do site pode excluir registros de fotos.';
COMMENT ON POLICY site_itens_apagar ON public.site_itens
  IS 'Somente o dono do site pode excluir itens.';
COMMENT ON POLICY site_posts_apagar ON public.site_posts
  IS 'Somente o dono do site pode excluir publicações.';
COMMENT ON POLICY site_leads_ler ON public.site_leads
  IS 'Somente dono e editor podem consultar contatos recebidos.';
COMMENT ON POLICY "site fotos: editor apaga" ON storage.objects
  IS 'Somente o dono do site pode excluir arquivos de fotos.';

COMMIT;
