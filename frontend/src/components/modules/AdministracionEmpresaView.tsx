import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Check, RefreshCw, ShieldCheck, Users, X, AlertCircle, Save } from 'lucide-react';
import { accessApi, CompanyAdministration, CompanyMember, WorkspaceMembership, AvailableCompany } from '../../api/accessApi';

type Draft = { role: string; areaIds: number[]; applicationCodes: string[] };

export const AdministracionEmpresaView: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [memberships, setMemberships] = useState<WorkspaceMembership[]>([]);
  const [company, setCompany] = useState<AvailableCompany | null>(null);
  const [data, setData] = useState<CompanyAdministration>({ members: [], requests: [] });
  const [drafts, setDrafts] = useState<Record<number, Draft>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<number | null>(null);
  const [processing, setProcessing] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [myMemberships, companies] = await Promise.all([accessApi.me(), accessApi.companies()]);
      const adminMembership = myMemberships.find(item => item.role === 'ADMIN_EMPRESA');
      if (!adminMembership) throw new Error('Tu usuario no tiene permisos de administrador de empresa.');
      const companyData = companies.find(item => item.id === adminMembership.companyId);
      if (!companyData) throw new Error('No se encontró la empresa asignada a tu administración.');
      const administration = await accessApi.administration(adminMembership.companyId);
      setMemberships(myMemberships);
      setCompany(companyData);
      setData(administration);
      setDrafts(Object.fromEntries(administration.members.map(member => [member.membershipId, {
        role: member.role,
        areaIds: member.areas.map(area => Number(area.id)),
        applicationCodes: member.applications.map(app => app.codigo),
      }])));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo cargar la administración de la empresa.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const updateDraft = (memberId: number, patch: Partial<Draft>) => {
    setDrafts(previous => ({ ...previous, [memberId]: { ...previous[memberId], ...patch } }));
  };

  const toggleNumber = (values: number[], value: number) =>
    values.includes(value) ? values.filter(item => item !== value) : [...values, value];
  const toggleString = (values: string[], value: string) =>
    values.includes(value) ? values.filter(item => item !== value) : [...values, value];

  const decide = async (requestId: number, status: 'APROBADA' | 'RECHAZADA') => {
    setProcessing(requestId);
    setError('');
    setNotice('');
    try {
      await accessApi.decide(requestId, status);
      setNotice(status === 'APROBADA' ? 'Acceso aprobado y asignaciones creadas.' : 'Solicitud rechazada.');
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo procesar la solicitud.');
    } finally {
      setProcessing(null);
    }
  };

  const saveMember = async (member: CompanyMember) => {
    if (!company) return;
    const draft = drafts[member.membershipId];
    if (!draft) return;
    setSaving(member.membershipId);
    setError('');
    setNotice('');
    try {
      await accessApi.updateMember(company.id, member.membershipId, draft);
      setNotice(`Permisos actualizados para ${member.name}.`);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudieron guardar los permisos.');
    } finally {
      setSaving(null);
    }
  };

  const roleOptions = [
    ['ADMIN_EMPRESA','Administrador de empresa'],
    ['SUPERVISOR','Supervisor de mantenimiento'],
    ['TECNICO','Técnico de mantenimiento'],
    ['PRODUCCION','Producción'],
    ['JEFATURA','Jefatura de planta'],
  ];

  return (
    <div className="min-h-screen bg-surface-container-low">
      <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-outline/15 bg-white/95 px-5 py-4 backdrop-blur">
        <div className="flex items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><ShieldCheck/></div><div><p className="font-extrabold text-on-surface">AMaint · Administración</p><p className="text-xs text-on-surface-variant">{company?.name || 'Empresa'}</p></div></div>
        <button onClick={onBack} className="inline-flex items-center gap-2 rounded-lg border border-outline/20 px-3 py-2 text-sm font-semibold text-on-surface hover:bg-surface-container"><ArrowLeft className="h-4 w-4"/> Mi espacio</button>
      </header>
      <main className="mx-auto max-w-7xl space-y-6 p-5 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-bold tracking-[.18em] text-primary">GESTIÓN DE EMPRESA</p><h1 className="mt-2 text-3xl font-extrabold text-on-surface">Trabajadores y permisos</h1><p className="mt-2 text-sm text-on-surface-variant">Administra membresías, roles, áreas y aplicaciones habilitadas para {company?.name || 'tu empresa'}.</p></div><button onClick={() => void load()} disabled={loading} className="inline-flex items-center gap-2 rounded-lg border border-outline/20 bg-white px-4 py-2 text-sm font-semibold hover:bg-surface-container disabled:opacity-50"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`}/> Actualizar</button></div>
        {error && <div role="alert" className="flex gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"><AlertCircle className="h-5 w-5 shrink-0"/>{error}</div>}
        {notice && <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">{notice}</div>}
        {loading ? <div className="rounded-2xl border border-outline/15 bg-white p-10 text-center text-sm text-on-surface-variant">Cargando solicitudes y trabajadores…</div> : (
          <>
            <section className="rounded-2xl border border-outline/15 bg-white p-5">
              <div className="mb-4 flex items-center justify-between"><div><h2 className="font-bold text-on-surface">Solicitudes pendientes</h2><p className="text-xs text-on-surface-variant">Los accesos solo se activan después de una aprobación.</p></div><span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">{data.requests.length} pendientes</span></div>
              {data.requests.length === 0 ? <p className="rounded-xl bg-surface-container-low p-4 text-sm text-on-surface-variant">No hay solicitudes pendientes.</p> : <div className="space-y-3">{data.requests.map(request => <article key={request.id} className="rounded-xl border border-outline/15 p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-bold text-on-surface">{request.name || 'Usuario'}</h3><p className="text-xs text-on-surface-variant">{request.email || request.userId}</p><p className="mt-2 text-sm text-on-surface">{request.application} · {request.area} · {request.requestedRole}</p>{request.reason && <p className="mt-1 text-xs text-on-surface-variant">Motivo: {request.reason}</p>}</div><div className="flex gap-2"><button onClick={() => void decide(request.id,'APROBADA')} disabled={processing !== null} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-50"><Check className="h-4 w-4"/> Aprobar</button><button onClick={() => void decide(request.id,'RECHAZADA')} disabled={processing !== null} className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-2 text-xs font-bold text-red-700 disabled:opacity-50"><X className="h-4 w-4"/> Rechazar</button></div></div></article>)}</div>}
            </section>
            <section className="rounded-2xl border border-outline/15 bg-white p-5">
              <div className="mb-4 flex items-center gap-3"><Users className="h-5 w-5 text-primary"/><div><h2 className="font-bold text-on-surface">Trabajadores y asignaciones</h2><p className="text-xs text-on-surface-variant">{data.members.length} membresías registradas</p></div></div>
              <div className="space-y-4">{data.members.map(member => {
                const draft = drafts[member.membershipId] ?? { role: member.role, areaIds: [], applicationCodes: [] };
                return <article key={member.membershipId} className="rounded-xl border border-outline/15 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2"><div>
                    <div className="flex flex-wrap items-center gap-2"><h3 className="font-bold text-on-surface">{member.name}</h3>{member.email?.endsWith('@andina-demo.test') && <span className="rounded-full border border-violet-200 bg-violet-50 px-2 py-0.5 text-[9px] font-extrabold tracking-wide text-violet-700">DEMO</span>}</div>
                    <p className="text-xs text-on-surface-variant">{member.email || member.userId}</p>
                  </div><span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${member.active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>{member.active ? 'ACTIVO' : 'INACTIVO'}</span></div>
                  <div className="mt-4 grid gap-4 lg:grid-cols-3">
                    <label className="text-xs font-semibold text-on-surface-variant">Rol
                      <select value={draft.role} onChange={event => updateDraft(member.membershipId,{role:event.target.value})} className="mt-1.5 w-full rounded-lg border border-outline/20 bg-white p-2.5 text-sm text-on-surface">{roleOptions.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select>
                    </label>
                    <div><p className="text-xs font-semibold text-on-surface-variant">Áreas</p><div className="mt-2 flex flex-wrap gap-2">{(company?.areas ?? []).map(area => <label key={area.id} className="flex items-center gap-1.5 rounded-lg bg-surface-container-low px-2 py-1.5 text-xs"><input type="checkbox" checked={draft.areaIds.includes(area.id)} onChange={()=>updateDraft(member.membershipId,{areaIds:toggleNumber(draft.areaIds,area.id)})}/>{area.name || area.nombre}</label>)}</div></div>
                    <div><p className="text-xs font-semibold text-on-surface-variant">Aplicaciones</p><div className="mt-2 flex flex-wrap gap-2">{(company?.applications ?? []).map(app => <label key={app.codigo} className="flex items-center gap-1.5 rounded-lg bg-surface-container-low px-2 py-1.5 text-xs"><input type="checkbox" checked={draft.applicationCodes.includes(app.codigo)} onChange={()=>updateDraft(member.membershipId,{applicationCodes:toggleString(draft.applicationCodes,app.codigo)})}/>{app.nombre}</label>)}</div></div>
                  </div>
                  <div className="mt-4 flex justify-end"><button onClick={()=>void saveMember(member)} disabled={saving !== null} className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-xs font-bold text-white disabled:opacity-50"><Save className="h-4 w-4"/>{saving === member.membershipId ? 'Guardando…' : 'Guardar permisos'}</button></div>
                </article>;
              })}</div>
            </section>
          </>
        )}
      </main>
    </div>
  );
};
