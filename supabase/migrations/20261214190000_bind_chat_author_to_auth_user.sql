-- AMaint · Evita suplantación del remitente en el chat interno.
drop policy if exists "Miembros envian mensajes a su empresa" on public.chat_mensaje;

create policy "Miembros envian mensajes a su empresa"
on public.chat_mensaje
for insert
to authenticated
with check (
  usuario_id = (select auth.uid())
  and nombre_usuario = coalesce(
    nullif((select auth.jwt() -> 'user_metadata' ->> 'full_name'), ''),
    nullif(split_part(coalesce((select auth.jwt() ->> 'email'), ''), '@', 1), ''),
    'Usuario'
  )
  and exists (
    select 1
    from public.usuario_empresa ue
    where ue.empresa_id = chat_mensaje.empresa_id
      and ue.usuario_id = (select auth.uid())
      and ue.activo = true
  )
);
