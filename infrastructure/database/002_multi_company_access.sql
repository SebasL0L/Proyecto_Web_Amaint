-- AMaint: empresas, aplicaciones, áreas, membresías y solicitudes.
-- La migración conserva las políticas RLS previamente configuradas.

create table if not exists public.aplicacion (
  id bigserial primary key,
  codigo varchar(50) not null unique,
  nombre varchar(120) not null,
  descripcion text not null default '',
  activa boolean not null default true,
  fecha_creacion timestamptz not null default now()
);

create table if not exists public.empresa_aplicacion (
  empresa_id bigint not null references public.empresa(id) on delete cascade,
  aplicacion_id bigint not null references public.aplicacion(id) on delete cascade,
  activa boolean not null default true,
  fecha_asignacion timestamptz not null default now(),
  primary key (empresa_id, aplicacion_id)
);

create table if not exists public.usuario_area (
  usuario_empresa_id bigint not null references public.usuario_empresa(id) on delete cascade,
  area_id bigint not null references public.area(id) on delete cascade,
  activo boolean not null default true,
  fecha_asignacion timestamptz not null default now(),
  primary key (usuario_empresa_id, area_id)
);

create table if not exists public.usuario_aplicacion (
  usuario_empresa_id bigint not null references public.usuario_empresa(id) on delete cascade,
  aplicacion_id bigint not null references public.aplicacion(id) on delete cascade,
  activo boolean not null default true,
  fecha_asignacion timestamptz not null default now(),
  primary key (usuario_empresa_id, aplicacion_id)
);

create table if not exists public.solicitud_acceso (
  id bigserial primary key,
  usuario_id uuid not null references auth.users(id) on delete cascade,
  empresa_id bigint not null references public.empresa(id) on delete cascade,
  area_id bigint not null references public.area(id),
  aplicacion_id bigint not null references public.aplicacion(id),
  rol_solicitado varchar(40) not null
    check (rol_solicitado in ('SUPERVISOR','TECNICO','PRODUCCION','JEFATURA')),
  motivo text not null default '',
  estado varchar(20) not null default 'PENDIENTE'
    check (estado in ('PENDIENTE','APROBADA','RECHAZADA')),
  fecha_creacion timestamptz not null default now(),
  procesada_por uuid references auth.users(id),
  fecha_resolucion timestamptz
);

create unique index if not exists ux_solicitud_acceso_pendiente
  on public.solicitud_acceso(usuario_id, empresa_id, area_id, aplicacion_id)
  where estado = 'PENDIENTE';
create index if not exists ix_solicitud_acceso_empresa_estado
  on public.solicitud_acceso(empresa_id, estado, fecha_creacion desc);

update public.empresa
set nombre_comercial = 'ANDINA'
where id = 2 and rut = 'DEMO001';

insert into public.aplicacion(codigo, nombre, descripcion, activa)
values
  ('MANTENIMIENTO','Mantenimiento','Gestión de activos, incidencias, órdenes de trabajo, repuestos e indicadores.',true),
  ('PRODUCCION','Producción','Vista operacional de áreas productivas, líneas y equipos.',true)
on conflict (codigo) do update
set nombre = excluded.nombre, descripcion = excluded.descripcion, activa = excluded.activa;

insert into public.empresa_aplicacion(empresa_id, aplicacion_id, activa)
select 2, id, true from public.aplicacion where codigo in ('MANTENIMIENTO','PRODUCCION')
on conflict (empresa_id, aplicacion_id) do update set activa = true;

insert into public.usuario_area(usuario_empresa_id, area_id, activo)
select ue.id, a.id, true
from public.usuario_empresa ue
join public.area a on ((ue.rol = 'SUPERVISOR' and a.id = 1) or (ue.rol = 'ADMIN_EMPRESA' and a.id in (1,2)))
where ue.empresa_id = 2 and ue.activo = true
on conflict (usuario_empresa_id, area_id) do update set activo = true;

insert into public.usuario_aplicacion(usuario_empresa_id, aplicacion_id, activo)
select ue.id, ap.id, true
from public.usuario_empresa ue
join public.aplicacion ap on (
  (ue.rol in ('SUPERVISOR','TECNICO') and ap.codigo = 'MANTENIMIENTO')
  or (ue.rol = 'PRODUCCION' and ap.codigo = 'PRODUCCION')
  or (ue.rol in ('ADMIN_EMPRESA','JEFATURA') and ap.codigo in ('MANTENIMIENTO','PRODUCCION'))
)
where ue.empresa_id = 2 and ue.activo = true
on conflict (usuario_empresa_id, aplicacion_id) do update set activo = true;
