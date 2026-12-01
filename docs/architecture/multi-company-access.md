# Implementación inicial de acceso empresarial multiempresa

Fecha: 1 de diciembre de 2026

## Alcance entregado

La aplicación mantiene el inicio de sesión gestionado por Supabase Auth y consulta la membresía de empresa desde el backend Spring Boot. La empresa habilita aplicaciones; cada membresía obtiene áreas y aplicaciones asignadas. El frontend muestra solo las aplicaciones que devuelve el backend para esa cuenta.

## Tablas

- `aplicacion`: catálogo de módulos empresariales (Mantenimiento y Producción).
- `empresa_aplicacion`: aplicaciones que la empresa tiene habilitadas.
- `usuario_area`: áreas asignadas a una membresía empresarial.
- `usuario_aplicacion`: aplicaciones asignadas a una membresía empresarial.
- `solicitud_acceso`: peticiones de usuarios para incorporarse o recibir acceso adicional.

## Flujo de acceso

1. Una persona crea su identidad con Supabase Auth sin necesidad de crear una empresa.
2. Tras iniciar sesión, el frontend consulta `GET /api/acceso/me`.
3. Si no tiene membresía, solicita empresa, área, aplicación y rol en `POST /api/acceso/requests`.
4. Un administrador activo de esa empresa consulta `GET /api/acceso/companies/{id}/admin`.
5. Al aprobar, el backend crea o reactiva la membresía y asigna el área/aplicación. Al rechazar, conserva el historial de la solicitud.
6. El administrador puede modificar rol, áreas y aplicaciones de cada trabajador.

La aprobación valida el JWT de Supabase y exige que el usuario que resuelve la solicitud sea `ADMIN_EMPRESA` activo de la misma organización. Una solicitud de acceso adicional no cambia el rol actual del trabajador.

## Aplicaciones de demostración

- **Mantenimiento:** activos, incidencias, órdenes, repuestos e indicadores.
- **Producción:** consulta la jerarquía productiva de la empresa.

Los módulos que aún trabajan con estado local aparecen marcados explícitamente como datos de demostración. No deben interpretarse como datos operacionales reales ni como persistencia en Supabase.

## Protección de datos

La migración no modifica ni activa/desactiva políticas RLS. La API usa la conexión PostgreSQL del backend para ejecutar los casos de uso; el navegador no recibe credenciales privilegiadas. La configuración y validación de RLS para las nuevas tablas queda como trabajo posterior y no forma parte de esta entrega académica.

## Pendientes técnicos

- Activar/validar Supabase Realtime para notificación instantánea de nuevas solicitudes.
- Terminar persistencia real de órdenes, inventario, ejecución y métricas.
- Incorporar auditoría de cambios de permisos y flujos de desactivación de usuarios.
- Añadir pruebas automatizadas de permisos y aislamiento por organización.
