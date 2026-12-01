import { createClient } from '@supabase/supabase-js';

const DEMO_PASSWORD = 'AndinaDemo2026!';

const DEMO_USERS = [
  { email: 'camila.rojas@andina-demo.test', name: 'Camila Rojas', role: 'SUPERVISOR', area: 'Mantenimiento Industrial', applications: ['MANTENIMIENTO'] },
  { email: 'ignacio.reyes@andina-demo.test', name: 'Ignacio Reyes', role: 'SUPERVISOR', area: 'Mantenimiento Industrial', applications: ['MANTENIMIENTO'] },
  { email: 'diego.munoz@andina-demo.test', name: 'Diego Muñoz', role: 'TECNICO', area: 'Mantenimiento Industrial', applications: ['MANTENIMIENTO'] },
  { email: 'valentina.soto@andina-demo.test', name: 'Valentina Soto', role: 'TECNICO', area: 'Mantenimiento Industrial', applications: ['MANTENIMIENTO'] },
  { email: 'matias.perez@andina-demo.test', name: 'Matías Pérez', role: 'TECNICO', area: 'Mantenimiento Industrial', applications: ['MANTENIMIENTO'] },
  { email: 'fernanda.torres@andina-demo.test', name: 'Fernanda Torres', role: 'TECNICO', area: 'Mantenimiento Industrial', applications: ['MANTENIMIENTO'] },
  { email: 'javier.contreras@andina-demo.test', name: 'Javier Contreras', role: 'PRODUCCION', area: 'Producción Industrial', applications: ['PRODUCCION'] },
  { email: 'paula.morales@andina-demo.test', name: 'Paula Morales', role: 'PRODUCCION', area: 'Producción Industrial', applications: ['PRODUCCION'] },
  { email: 'rodrigo.fuentes@andina-demo.test', name: 'Rodrigo Fuentes', role: 'JEFATURA', area: 'BOTH', applications: ['MANTENIMIENTO', 'PRODUCCION'] },
  { email: 'daniela.vargas@andina-demo.test', name: 'Daniela Vargas', role: 'JEFATURA', area: 'BOTH', applications: ['MANTENIMIENTO', 'PRODUCCION'] },
] as const;

export default async function handler(req: any, res: any) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const expectedToken = process.env.AMAINT_DEMO_SEED_TOKEN;
  const suppliedToken = typeof req.query?.token === 'string' ? req.query.token : '';
  if (!expectedToken || suppliedToken !== expectedToken) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    return res.status(500).json({ error: 'Supabase admin environment is incomplete.' });
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  try {
    const { data: company, error: companyError } = await admin
      .from('empresa')
      .select('id, nombre_comercial, razon_social')
      .eq('rut', 'DEMO001')
      .eq('activo', true)
      .maybeSingle();

    if (companyError || !company) {
      return res.status(500).json({ error: companyError?.message || 'Empresa ANDINA no encontrada.' });
    }

    const { data: plants, error: plantError } = await admin
      .from('planta').select('id').eq('empresa_id', company.id).eq('activo', true);
    if (plantError || !plants?.length) {
      return res.status(500).json({ error: plantError?.message || 'ANDINA no tiene plantas activas.' });
    }

    const { data: areas, error: areaError } = await admin
      .from('area').select('id,nombre').in('planta_id', plants.map((plant: any) => plant.id)).eq('activo', true);
    if (areaError || !areas?.length) {
      return res.status(500).json({ error: areaError?.message || 'ANDINA no tiene áreas activas.' });
    }

    const maintenanceArea = areas.find((area: any) => /mantenimiento/i.test(area.nombre));
    const productionArea = areas.find((area: any) => /producci[oó]n/i.test(area.nombre));
    if (!maintenanceArea || !productionArea) {
      return res.status(500).json({ error: 'Faltan las áreas Mantenimiento Industrial o Producción Industrial.' });
    }

    const { data: appRows, error: appError } = await admin
      .from('aplicacion').select('id,codigo').in('codigo', ['MANTENIMIENTO', 'PRODUCCION']).eq('activa', true);
    if (appError || !appRows?.length) {
      return res.status(500).json({ error: appError?.message || 'No se encontraron las aplicaciones AMaint.' });
    }
    const applicationIds = new Map(appRows.map((item: any) => [item.codigo, item.id]));
    if (!applicationIds.has('MANTENIMIENTO') || !applicationIds.has('PRODUCCION')) {
      return res.status(500).json({ error: 'Falta habilitar Mantenimiento o Producción en el catálogo.' });
    }

    const { data: companyApps, error: companyAppsError } = await admin
      .from('empresa_aplicacion').select('aplicacion_id').eq('empresa_id', company.id).eq('activa', true);
    if (companyAppsError) return res.status(500).json({ error: companyAppsError.message });
    const enabledAppIds = new Set((companyApps ?? []).map((row: any) => Number(row.aplicacion_id)));
    if (!enabledAppIds.has(Number(applicationIds.get('MANTENIMIENTO'))) ||
        !enabledAppIds.has(Number(applicationIds.get('PRODUCCION')))) {
      return res.status(500).json({ error: 'ANDINA no tiene habilitadas ambas aplicaciones.' });
    }

    const { data: listed, error: listError } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    if (listError) return res.status(500).json({ error: listError.message });
    const knownUsers = new Map((listed.users ?? []).map((user: any) => [String(user.email ?? '').toLowerCase(), user]));
    const result = [];

    for (const spec of DEMO_USERS) {
      let user: any = knownUsers.get(spec.email.toLowerCase());
      let created = false;

      if (!user) {
        const { data, error } = await admin.auth.admin.createUser({
          email: spec.email,
          password: DEMO_PASSWORD,
          email_confirm: true,
          user_metadata: {
            full_name: spec.name,
            company_name: 'ANDINA',
            demo_account: true,
            demo_role: spec.role,
          },
        });
        if (error || !data.user) {
          result.push({ email: spec.email, name: spec.name, role: spec.role, error: error?.message || 'No se creó el usuario.' });
          continue;
        }
        user = data.user;
        created = true;
        knownUsers.set(spec.email.toLowerCase(), user);
      } else if (user.user_metadata?.demo_account === true) {
        const { data, error } = await admin.auth.admin.updateUserById(user.id, {
          password: DEMO_PASSWORD,
          email_confirm: true,
          user_metadata: {
            ...user.user_metadata,
            full_name: spec.name,
            company_name: 'ANDINA',
            demo_account: true,
            demo_role: spec.role,
          },
        });
        if (error || !data.user) {
          result.push({ email: spec.email, name: spec.name, role: spec.role, error: error?.message || 'No se pudo actualizar el usuario demo.' });
          continue;
        }
        user = data.user;
      } else {
        result.push({ email: spec.email, name: spec.name, role: spec.role, error: 'El correo ya existe y no está marcado como cuenta demo; no se modificó.' });
        continue;
      }

      const { data: existingMembership, error: membershipReadError } = await admin
        .from('usuario_empresa').select('id')
        .eq('usuario_id', user.id).eq('empresa_id', company.id).maybeSingle();

      if (membershipReadError) {
        result.push({ email: spec.email, name: spec.name, role: spec.role, error: membershipReadError.message });
        continue;
      }

      let membershipId: number;
      if (existingMembership) {
        membershipId = Number(existingMembership.id);
        const { error } = await admin.from('usuario_empresa')
          .update({ rol: spec.role, activo: true }).eq('id', membershipId);
        if (error) {
          result.push({ email: spec.email, name: spec.name, role: spec.role, error: error.message });
          continue;
        }
      } else {
        const { data, error } = await admin.from('usuario_empresa')
          .insert({ usuario_id: user.id, empresa_id: company.id, rol: spec.role, activo: true })
          .select('id').single();
        if (error || !data) {
          result.push({ email: spec.email, name: spec.name, role: spec.role, error: error?.message || 'No se pudo crear la membresía.' });
          continue;
        }
        membershipId = Number(data.id);
      }

      const userAreas = spec.area === 'BOTH'
        ? [maintenanceArea, productionArea]
        : [spec.area === 'Mantenimiento Industrial' ? maintenanceArea : productionArea];
      const areaAssignments = userAreas.map((area: any) => ({
        usuario_empresa_id: membershipId, area_id: area.id, activo: true,
      }));
      const appAssignments = spec.applications.map(code => ({
        usuario_empresa_id: membershipId, aplicacion_id: applicationIds.get(code), activo: true,
      }));

      const [areaWrite, appWrite] = await Promise.all([
        admin.from('usuario_area').upsert(areaAssignments, { onConflict: 'usuario_empresa_id,area_id' }),
        admin.from('usuario_aplicacion').upsert(appAssignments, { onConflict: 'usuario_empresa_id,aplicacion_id' }),
      ]);

      if (areaWrite.error || appWrite.error) {
        result.push({ email: spec.email, name: spec.name, role: spec.role, membershipId, error: areaWrite.error?.message || appWrite.error?.message });
        continue;
      }

      result.push({
        email: spec.email,
        name: spec.name,
        role: spec.role,
        membershipId,
        created,
        areas: userAreas.map((area: any) => area.nombre),
        applications: spec.applications,
      });
    }

    return res.status(200).json({
      company: company.nombre_comercial || company.razon_social,
      total: DEMO_USERS.length,
      succeeded: result.filter((item: any) => !item.error).length,
      accounts: result,
      passwordConfigured: true,
    });
  } catch (error: any) {
    return res.status(500).json({ error: error?.message || 'Unexpected provisioning error.' });
  }
}
