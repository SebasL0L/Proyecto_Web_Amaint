package cl.amaint.api.controller;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/acceso")
public class AccessController {

    private final JdbcTemplate jdbc;

    public AccessController(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public record AccessRequest(
            String companyRut,
            Long areaId,
            String applicationCode,
            String requestedRole,
            String reason
    ) {}

    public record DecisionRequest(String status) {}

    public record MemberUpdateRequest(
            String role,
            List<Long> areaIds,
            List<String> applicationCodes
    ) {}

    @GetMapping("/me")
    public List<Map<String, Object>> myMemberships(@AuthenticationPrincipal Jwt jwt) {
        String userId = userId(jwt);
        List<Map<String, Object>> memberships = jdbc.queryForList("""
                select ue.id as "membershipId",
                       ue.empresa_id as "companyId",
                       coalesce(nullif(e.nombre_comercial, ''), e.razon_social) as "companyName",
                       e.rut as rut,
                       ue.rol as role
                from public.usuario_empresa ue
                join public.empresa e on e.id = ue.empresa_id
                where ue.usuario_id = cast(? as uuid) and ue.activo = true and e.activo = true
                order by e.id, ue.id
                """, userId);

        for (Map<String, Object> membership : memberships) {
            long membershipId = ((Number) membership.get("membershipId")).longValue();
            membership.put("areas", jdbc.queryForList("""
                    select a.id, a.nombre
                    from public.usuario_area ua
                    join public.area a on a.id = ua.area_id
                    where ua.usuario_empresa_id = ? and ua.activo = true and a.activo = true
                    order by a.nombre
                    """, membershipId));
            membership.put("applications", jdbc.queryForList("""
                    select ap.codigo, ap.nombre
                    from public.usuario_aplicacion ua
                    join public.aplicacion ap on ap.id = ua.aplicacion_id
                    join public.empresa_aplicacion ea on ea.aplicacion_id = ap.id
                    where ua.usuario_empresa_id = ? and ua.activo = true
                      and ap.activa = true and ea.activa = true
                      and ea.empresa_id = cast(? as bigint)
                    order by ap.nombre
                    """, membershipId, membership.get("companyId")));
        }
        return memberships;
    }

    @GetMapping("/companies")
    public List<Map<String, Object>> companies() {
        List<Map<String, Object>> result = jdbc.queryForList("""
                select id, coalesce(nullif(nombre_comercial, ''), razon_social) as name, rut
                from public.empresa
                where activo = true
                order by name
                """);
        for (Map<String, Object> company : result) {
            long companyId = ((Number) company.get("id")).longValue();
            company.put("areas", jdbc.queryForList("""
                    select a.id, a.nombre as name
                    from public.area a
                    join public.planta p on p.id = a.planta_id
                    where p.empresa_id = cast(? as bigint) and a.activo = true and p.activo = true
                    order by a.nombre
                    """, companyId));
            company.put("applications", jdbc.queryForList("""
                    select ap.codigo, ap.nombre
                    from public.empresa_aplicacion ea
                    join public.aplicacion ap on ap.id = ea.aplicacion_id
                    where ea.empresa_id = cast(? as bigint) and ea.activa = true and ap.activa = true
                    order by ap.nombre
                    """, companyId));
        }
        return result;
    }

    @GetMapping("/requests/mine")
    public List<Map<String, Object>> myRequests(@AuthenticationPrincipal Jwt jwt) {
        return jdbc.queryForList("""
                select sa.id, sa.estado as status, sa.rol_solicitado as "requestedRole",
                       sa.motivo as reason, sa.fecha_creacion as "createdAt",
                       coalesce(nullif(e.nombre_comercial, ''), e.razon_social) as "companyName",
                       a.nombre as area, ap.nombre as application
                from public.solicitud_acceso sa
                join public.empresa e on e.id = sa.empresa_id
                join public.area a on a.id = sa.area_id
                join public.aplicacion ap on ap.id = sa.aplicacion_id
                where sa.usuario_id = cast(? as uuid)
                order by sa.fecha_creacion desc
                """, userId(jwt));
    }

    @PostMapping("/requests")
    @Transactional
    public ResponseEntity<Map<String, Object>> requestAccess(
            @AuthenticationPrincipal Jwt jwt,
            @RequestBody AccessRequest request) {

        String userId = userId(jwt);
        String rut = required(request.companyRut(), "Debes indicar el RUT o código de empresa.");
        String appCode = required(request.applicationCode(), "Debes seleccionar una aplicación.").toUpperCase();
        String role = required(request.requestedRole(), "Debes seleccionar un rol.").toUpperCase();

        if (!List.of("SUPERVISOR", "TECNICO", "PRODUCCION", "JEFATURA").contains(role)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El rol solicitado no es válido.");
        }
        if (request.areaId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Debes seleccionar un área.");
        }

        Long companyId = jdbc.query("""
                select id from public.empresa where upper(rut) = upper(?) and activo = true
                """, rs -> rs.next() ? rs.getLong(1) : null, rut);
        if (companyId == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "No encontramos una empresa activa con ese RUT o código.");
        }

        Long applicationId = jdbc.query("""
                select ap.id
                from public.aplicacion ap
                join public.empresa_aplicacion ea on ea.aplicacion_id = ap.id
                where ap.codigo = ? and ap.activa = true and ea.empresa_id = ? and ea.activa = true
                """, rs -> rs.next() ? rs.getLong(1) : null, appCode, companyId);
        if (applicationId == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La aplicación no está habilitada para esa empresa.");
        }

        Integer validArea = jdbc.queryForObject("""
                select count(*) from public.area a
                join public.planta p on p.id = a.planta_id
                where a.id = ? and p.empresa_id = ? and a.activo = true and p.activo = true
                """, Integer.class, request.areaId(), companyId);
        if (validArea == null || validArea == 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El área seleccionada no pertenece a la empresa.");
        }

        Long membershipId = jdbc.query("""
                select id from public.usuario_empresa
                where usuario_id = cast(? as uuid) and empresa_id = ? and activo = true
                limit 1
                """, rs -> rs.next() ? rs.getLong(1) : null, userId, companyId);

        if (membershipId != null) {
            Integer alreadyAssigned = jdbc.queryForObject("""
                    select count(*)
                    from public.usuario_area ua
                    join public.usuario_aplicacion ux on ux.usuario_empresa_id = ua.usuario_empresa_id
                    where ua.usuario_empresa_id = ? and ua.area_id = ?
                      and ua.activo = true and ux.aplicacion_id = ? and ux.activo = true
                    """, Integer.class, membershipId, request.areaId(), applicationId);
            if (alreadyAssigned != null && alreadyAssigned > 0) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Ya tienes acceso a esa aplicación y área.");
            }
        }

        Long existingRequest = jdbc.query("""
                select id from public.solicitud_acceso
                where usuario_id = cast(? as uuid) and empresa_id = ? and area_id = ?
                  and aplicacion_id = ? and estado = 'PENDIENTE'
                """, rs -> rs.next() ? rs.getLong(1) : null,
                userId, companyId, request.areaId(), applicationId);
        if (existingRequest != null) {
            return ResponseEntity.ok(Map.of("id", existingRequest, "status", "PENDIENTE"));
        }

        Long requestId = jdbc.queryForObject("""
                insert into public.solicitud_acceso
                  (usuario_id, empresa_id, area_id, aplicacion_id, rol_solicitado, motivo)
                values (cast(? as uuid), ?, ?, ?, ?, ?)
                returning id
                """, Long.class, userId, companyId, request.areaId(), applicationId, role,
                request.reason() == null ? "" : request.reason().trim());

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(Map.of("id", requestId, "status", "PENDIENTE"));
    }

    @GetMapping("/companies/{companyId}/admin")
    public Map<String, Object> companyAdministration(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable Long companyId) {

        requireCompanyAdmin(companyId, userId(jwt));

        List<Map<String, Object>> members = jdbc.queryForList("""
                select ue.id as "membershipId", ue.usuario_id as "userId",
                       coalesce(nullif(u.raw_user_meta_data ->> 'full_name', ''),
                                nullif(u.email, ''),
                                'Usuario ' || left(ue.usuario_id::text, 8)) as name,
                       u.email, ue.rol as role, ue.activo as active
                from public.usuario_empresa ue
                left join auth.users u on u.id = ue.usuario_id
                where ue.empresa_id = ? order by ue.activo desc, name
                """, companyId);

        for (Map<String, Object> member : members) {
            long id = ((Number) member.get("membershipId")).longValue();
            member.put("areas", jdbc.queryForList("""
                    select a.id, a.nombre as name from public.usuario_area ua
                    join public.area a on a.id = ua.area_id
                    where ua.usuario_empresa_id = ? and ua.activo = true order by a.nombre
                    """, id));
            member.put("applications", jdbc.queryForList("""
                    select ap.codigo, ap.nombre from public.usuario_aplicacion ua
                    join public.aplicacion ap on ap.id = ua.aplicacion_id
                    where ua.usuario_empresa_id = ? and ua.activo = true order by ap.nombre
                    """, id));
        }

        List<Map<String, Object>> requests = jdbc.queryForList("""
                select sa.id, sa.usuario_id as "userId",
                       coalesce(nullif(u.raw_user_meta_data ->> 'full_name', ''),
                                nullif(u.email, ''),
                                'Usuario ' || left(sa.usuario_id::text, 8)) as name,
                       u.email, sa.rol_solicitado as "requestedRole",
                       sa.motivo as reason, sa.estado as status,
                       sa.fecha_creacion as "createdAt",
                       a.id as "areaId", a.nombre as area,
                       ap.codigo as "applicationCode", ap.nombre as application
                from public.solicitud_acceso sa
                left join auth.users u on u.id = sa.usuario_id
                join public.area a on a.id = sa.area_id
                join public.aplicacion ap on ap.id = sa.aplicacion_id
                where sa.empresa_id = ? and sa.estado = 'PENDIENTE'
                order by sa.fecha_creacion
                """, companyId);

        return Map.of("members", members, "requests", requests);
    }

    @PostMapping("/requests/{requestId}/decision")
    @Transactional
    public Map<String, Object> decideRequest(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable Long requestId,
            @RequestBody DecisionRequest decision) {

        String adminId = userId(jwt);
        String status = required(decision.status(), "Debes indicar la decisión.").toUpperCase();
        if (!List.of("APROBADA", "RECHAZADA").contains(status)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La decisión no es válida.");
        }

        Map<String, Object> accessRequest = jdbc.query("""
                select id, usuario_id, empresa_id, area_id, aplicacion_id, rol_solicitado
                from public.solicitud_acceso where id = ? and estado = 'PENDIENTE' for update
                """, rs -> rs.next() ? Map.of(
                    "id", rs.getLong("id"),
                    "userId", rs.getString("usuario_id"),
                    "companyId", rs.getLong("empresa_id"),
                    "areaId", rs.getLong("area_id"),
                    "applicationId", rs.getLong("aplicacion_id"),
                    "role", rs.getString("rol_solicitado")
                ) : null, requestId);

        if (accessRequest == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "La solicitud ya no está pendiente o no existe.");
        }

        long companyId = ((Number) accessRequest.get("companyId")).longValue();
        requireCompanyAdmin(companyId, adminId);

        if ("APROBADA".equals(status)) {
            String requestedUserId = accessRequest.get("userId").toString();
            String requestedRole = accessRequest.get("role").toString();
            Long membershipId = jdbc.query("""
                    select id from public.usuario_empresa
                    where usuario_id = cast(? as uuid) and empresa_id = ? limit 1
                    """, rs -> rs.next() ? rs.getLong(1) : null, requestedUserId, companyId);

            if (membershipId == null) {
                membershipId = jdbc.queryForObject("""
                        insert into public.usuario_empresa(usuario_id, empresa_id, rol, activo, fecha_creacion)
                        values (cast(? as uuid), ?, ?, true, now()) returning id
                        """, Long.class, requestedUserId, companyId, requestedRole);
            } else {
                // Una asignación adicional no cambia el rol previamente aprobado del trabajador.
                jdbc.update("update public.usuario_empresa set activo = true where id = ?", membershipId);
            }

            jdbc.update("""
                    insert into public.usuario_area(usuario_empresa_id, area_id, activo)
                    values (?, ?, true) on conflict (usuario_empresa_id, area_id) do update set activo = true
                    """, membershipId, accessRequest.get("areaId"));
            jdbc.update("""
                    insert into public.usuario_aplicacion(usuario_empresa_id, aplicacion_id, activo)
                    values (?, ?, true) on conflict (usuario_empresa_id, aplicacion_id) do update set activo = true
                    """, membershipId, accessRequest.get("applicationId"));
        }

        jdbc.update("""
                update public.solicitud_acceso
                set estado = ?, procesada_por = cast(? as uuid), fecha_resolucion = now()
                where id = ?
                """, status, adminId, requestId);

        return Map.of("id", requestId, "status", status);
    }

    @PutMapping("/companies/{companyId}/members/{membershipId}")
    @Transactional
    public Map<String, Object> updateMember(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable Long companyId,
            @PathVariable Long membershipId,
            @RequestBody MemberUpdateRequest request) {

        requireCompanyAdmin(companyId, userId(jwt));
        String role = required(request.role(), "Debes seleccionar un rol.").toUpperCase();
        if (!List.of("ADMIN_EMPRESA", "SUPERVISOR", "TECNICO", "PRODUCCION", "JEFATURA").contains(role)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El rol no es válido.");
        }

        Integer belongs = jdbc.queryForObject("""
                select count(*) from public.usuario_empresa where id = ? and empresa_id = ?
                """, Integer.class, membershipId, companyId);
        if (belongs == null || belongs == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "No encontramos esa membresía en la empresa.");
        }

        List<Long> areaIds = request.areaIds() == null ? List.of() : request.areaIds();
        List<String> appCodes = request.applicationCodes() == null ? List.of() : request.applicationCodes();

        for (Long areaId : areaIds) {
            Integer validArea = jdbc.queryForObject("""
                    select count(*) from public.area a
                    join public.planta p on p.id = a.planta_id
                    where a.id = ? and p.empresa_id = ? and a.activo = true and p.activo = true
                    """, Integer.class, areaId, companyId);
            if (validArea == null || validArea == 0) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Una o más áreas no pertenecen a la empresa.");
            }
        }
        for (String appCode : appCodes) {
            Integer allowed = jdbc.queryForObject("""
                    select count(*) from public.aplicacion ap
                    join public.empresa_aplicacion ea on ea.aplicacion_id = ap.id
                    where ap.codigo = ? and ap.activa = true and ea.empresa_id = ? and ea.activa = true
                    """, Integer.class, appCode.toUpperCase(), companyId);
            if (allowed == null || allowed == 0) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La empresa no tiene habilitada la aplicación " + appCode + ".");
            }
        }

        jdbc.update("update public.usuario_empresa set rol = ? where id = ?", role, membershipId);
        jdbc.update("delete from public.usuario_area where usuario_empresa_id = ?", membershipId);
        jdbc.update("delete from public.usuario_aplicacion where usuario_empresa_id = ?", membershipId);

        for (Long areaId : areaIds) {
            jdbc.update("insert into public.usuario_area(usuario_empresa_id, area_id, activo) values (?, ?, true)",
                    membershipId, areaId);
        }
        for (String appCode : appCodes) {
            jdbc.update("""
                    insert into public.usuario_aplicacion(usuario_empresa_id, aplicacion_id, activo)
                    select ?, ap.id, true from public.aplicacion ap where ap.codigo = ?
                    """, membershipId, appCode.toUpperCase());
        }

        return Map.of("membershipId", membershipId, "role", role, "updated", true);
    }

    private void requireCompanyAdmin(Long companyId, String userId) {
        Integer count = jdbc.queryForObject("""
                select count(*) from public.usuario_empresa
                where usuario_id = cast(? as uuid) and empresa_id = ?
                  and rol = 'ADMIN_EMPRESA' and activo = true
                """, Integer.class, userId, companyId);
        if (count == null || count == 0) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Solo un administrador activo de esta empresa puede realizar esta operación.");
        }
    }

    private String userId(Jwt jwt) {
        if (jwt == null || jwt.getSubject() == null || jwt.getSubject().isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "No se pudo verificar la sesión.");
        }
        return jwt.getSubject();
    }

    private String required(String value, String message) {
        if (value == null || value.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
        }
        return value.trim();
    }
}
