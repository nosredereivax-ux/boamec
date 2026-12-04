alter table public.produtos add column if not exists imagem_url text;

insert into storage.buckets (id, name, public)
values ('produtos', 'produtos', true)
on conflict (id) do update set public = excluded.public;

drop policy if exists produtos_imagens_select on storage.objects;
create policy produtos_imagens_select on storage.objects
for select to public
using (bucket_id = 'produtos');

drop policy if exists produtos_imagens_write_own_company on storage.objects;
create policy produtos_imagens_write_own_company on storage.objects
for all to authenticated
using (
  bucket_id = 'produtos'
  and split_part(name, '/', 1) = public.usuario_empresa_id()::text
  and public.usuario_tem_permissao('produtos')
)
with check (
  bucket_id = 'produtos'
  and split_part(name, '/', 1) = public.usuario_empresa_id()::text
  and public.usuario_tem_permissao('produtos')
);
