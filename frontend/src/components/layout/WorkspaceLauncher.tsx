import React, { useEffect, useMemo, useState } from 'react';
import { Bell, Building2, CheckCircle2, ClipboardList, Factory, LockKeyhole, ShieldCheck, Wrench, ArrowUpRight, AlertCircle } from 'lucide-react';
import { Session } from '@supabase/supabase-js';
import { accessApi, AvailableCompany, AccessRequestRow, WorkspaceMembership } from '../../api/accessApi';

type NavigationTarget = 'application' | 'production' | 'admin' | 'account';

type Props = {
  session: Session;
  onNavigate: (screen: NavigationTarget) => void;
};

export const WorkspaceLauncher: React.FC<Props> = ({ session, onNavigate }) => {
  const [memberships, setMemberships] = useState<WorkspaceMembership[]>([]);
  const [companies, setCompanies] = useState<AvailableCompany[]>([]);
  const [requests, setRequests] = useState<AccessRequestRow[]>([]);
  const [pendingAdminCount, setPendingAdminCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [showRequestForm, setShowRequestForm] = useState(false);
  const [companyRut, setCompanyRut] = useState('');
  const [areaId, setAreaId] = useState('');
  const [applicationCode, setApplicationCode] = useState('');
  const [requestedRole, setRequestedRole] = useState('TECNICO');
  const [reason, setReason] = useState('');

  const selectedCompany = useMemo(
    () => companies.find(company => company.rut === companyRut),
    [companies, companyRut]
  );
  const userName = String(session.user.user_metadata?.full_name || session.user.email?.split('@')[0] || 'Usuario');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [myMemberships, myRequests, availableCompanies] = await Promise.all([
        accessApi.me(),
        accessApi.myRequests(),
        accessApi.companies(),
      ]);
      setMemberships(myMemberships);
      setRequests(myRequests);
      setCompanies(availableCompanies);
      if (!companyRut && availableCompanies.length) {
        setCompanyRut(availableCompanies[0].rut);
        const firstApp = availableCompanies[0].applications[0]?.codigo ?? '';
        setApplicationCode(firstApp);
        if (firstApp === 'PRODUCCION') setRequestedRole('PRODUCCION');
      }
      const admins = myMemberships.filter(m => m.role === 'ADMIN_EMPRESA');
      const adminResponses = await Promise.all(admins.map(m => accessApi.administration(m.companyId)));
      setPendingAdminCount(adminResponses.reduce((total, response) => total + response.requests.length, 0));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo cargar tu espacio empresarial.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const changeCompany = (rut: string) => {
    setCompanyRut(rut);
    const company = companies.find(item => item.rut === rut);
    const firstApp = company?.applications[0]?.codigo ?? '';
    setApplicationCode(firstApp);
    setAreaId('');
    setRequestedRole(firstApp === 'PRODUCCION' ? 'PRODUCCION' : 'TECNICO');
  };

  const submitRequest = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedCompany || !areaId || !applicationCode) return;
    setSending(true);
    setNotice('');
    setError('');
    try {
      await accessApi.request({
        companyRut,
        areaId: Number(areaId),
        applicationCode,
        requestedRole,
        reason,
      });
      setNotice('Solicitud enviada. El administrador de la empresa debe aprobar tu acceso.');
      setReason('');
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo enviar la solicitud.');
    } finally {
      setSending(false);
    }
  };

  const roleName = (role: string) => ({
    ADMIN_EMPRESA: 'Administrador de empresa',
    SUPERVISOR: 'Supervisor de mantenimiento',
    TECNICO: 'Técnico de mantenimiento',
    PRODUCCION: 'Producción',
    JEFATURA: 'Jefatura de planta',
  } as Record<string, string>)[role] ?? role;

  return (
    <section id="workspace" className="scroll-mt-24 bg-gradient-to-br from-[#eff8ff] via-white to-[#e3f3ff] py-16">
      <div className="mx-auto max-w-7xl px-5 lg:px-8">
        <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold tracking-[.2em] text-sky-700">ESPACIO DE TRABAJO</p>
            <h2 className="mt-2 text-3xl font-extrabold text-slate-900">Hola, {userName}</h2>
            <p className="mt-2 text-sm text-slate-600">Tus empresas, áreas y aplicaciones disponibles en AMaint.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {pendingAdminCount > 0 && <button onClick={() => onNavigate('admin')} className="inline-flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900"><Bell className="h-4 w-4"/>{pendingAdminCount} solicitud(es) por revisar</button>}
            <button onClick={() => onNavigate('account')} className="inline-flex items-center gap-2 rounded-xl border border-sky-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-sky-50"><span className="flex h-7 w-7 items-center justify-center rounded-full bg-sky-100 text-xs font-extrabold text-sky-800">{userName.slice(0,2).toUpperCase()}</span> Mi perfil</button>
          </div>
        </div>

        {error && <div role="alert" className="mb-5 flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"><AlertCircle className="h-5 w-5 shrink-0"/>{error}<button onClick={() => void load()} className="ml-auto underline">Reintentar</button></div>}
        {notice && <div className="mb-5 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"><CheckCircle2 className="h-5 w-5"/>{notice}</div>}

        {loading ? <div className="rounded-2xl border border-sky-100 bg-white p-8 text-center text-sm text-slate-500">Cargando empresas y permisos…</div> : memberships.length > 0 ? (
          <div className="grid gap-5 lg:grid-cols-2">
            {memberships.map(membership => (
              <article key={membership.membershipId} className="rounded-2xl border border-sky-100 bg-white p-6 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3"><div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-blue-700 text-white"><Building2 className="h-6 w-6"/></div><div><h3 className="text-xl font-extrabold text-slate-900">{membership.companyName}</h3><p className="mt-1 text-xs text-slate-500">{roleName(membership.role)} · {membership.rut}</p></div></div>
                  {membership.role === 'ADMIN_EMPRESA' && <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold text-blue-800"><ShieldCheck className="mr-1 inline h-3 w-3"/>ADMIN</span>}
                </div>
                <div className="mt-5 flex flex-wrap gap-2">{membership.areas.map(area => <span key={area.id} className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-600">{area.nombre || area.name}</span>)}</div>
                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  {membership.applications.map(app => (
                    <button key={app.codigo} onClick={() => onNavigate(app.codigo === 'PRODUCCION' ? 'production' : 'application')} className="group rounded-xl border border-sky-100 bg-gradient-to-br from-white to-sky-50 p-4 text-left transition hover:-translate-y-0.5 hover:border-sky-300 hover:shadow-lg">
                      <div className="flex items-center justify-between"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-100 text-sky-700">{app.codigo === 'PRODUCCION' ? <Factory className="h-5 w-5"/> : <Wrench className="h-5 w-5"/>}</span><ArrowUpRight className="h-4 w-4 text-slate-400 transition group-hover:text-blue-600"/></div>
                      <h4 className="mt-3 font-bold text-slate-900">{app.nombre}</h4>
                      <p className="mt-1 text-xs text-slate-500">{app.codigo === 'PRODUCCION' ? 'Áreas, líneas y equipos productivos' : 'Activos, incidencias y mantenimiento'}</p>
                    </button>
                  ))}
                </div>
                {membership.role === 'ADMIN_EMPRESA' && <button onClick={() => onNavigate('admin')} className="mt-4 flex w-full items-center justify-between rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm font-semibold text-blue-800 hover:bg-blue-100"><span className="flex items-center gap-2"><LockKeyhole className="h-4 w-4"/>Administrar trabajadores y aplicaciones</span><ArrowUpRight className="h-4 w-4"/></button>}
              </article>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-sky-100 bg-white p-6 shadow-sm sm:p-8">
            <div className="flex items-center gap-3"><div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-700"><LockKeyhole className="h-6 w-6"/></div><div><h3 className="text-lg font-bold text-slate-900">Tu cuenta todavía no tiene una empresa asignada</h3><p className="mt-1 text-sm text-slate-500">Solicita acceso a una organización y espera la aprobación de su administrador.</p></div></div>
          </div>
        )}

        {(memberships.length === 0 || showRequestForm) && (
          <form onSubmit={submitRequest} className="mt-5 rounded-2xl border border-sky-100 bg-white p-6 shadow-sm">
            <div className="mb-5"><h3 className="font-bold text-slate-900">Solicitar acceso empresarial</h3><p className="mt-1 text-xs text-slate-500">La solicitud se envía al administrador de la empresa seleccionada.</p></div>
            <div className="grid gap-4 md:grid-cols-2">
              <label className="text-sm font-semibold text-slate-700">Empresa
                <select required value={companyRut} onChange={event => changeCompany(event.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 bg-white p-3 font-normal">
                  <option value="">Seleccionar empresa</option>
                  {companies.map(company => <option key={company.id} value={company.rut}>{company.name}</option>)}
                </select>
              </label>
              <label className="text-sm font-semibold text-slate-700">Área
                <select required value={areaId} onChange={event => setAreaId(event.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 bg-white p-3 font-normal">
                  <option value="">Seleccionar área</option>
                  {(selectedCompany?.areas ?? []).map(area => <option key={area.id} value={area.id}>{area.name || area.nombre}</option>)}
                </select>
              </label>
              <label className="text-sm font-semibold text-slate-700">Aplicación
                <select required value={applicationCode} onChange={event => { setApplicationCode(event.target.value); setRequestedRole(event.target.value === 'PRODUCCION' ? 'PRODUCCION' : 'TECNICO'); }} className="mt-2 w-full rounded-lg border border-slate-300 bg-white p-3 font-normal">
                  <option value="">Seleccionar aplicación</option>
                  {(selectedCompany?.applications ?? []).map(app => <option key={app.codigo} value={app.codigo}>{app.nombre}</option>)}
                </select>
              </label>
              <label className="text-sm font-semibold text-slate-700">Rol solicitado
                <select value={requestedRole} onChange={event => setRequestedRole(event.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 bg-white p-3 font-normal">
                  {(applicationCode === 'PRODUCCION' ? ['PRODUCCION','JEFATURA'] : ['TECNICO','SUPERVISOR','JEFATURA']).map(role => <option key={role} value={role}>{role === 'TECNICO' ? 'Técnico' : role === 'SUPERVISOR' ? 'Supervisor' : role === 'PRODUCCION' ? 'Producción' : 'Jefatura'}</option>)}
                </select>
              </label>
              <label className="text-sm font-semibold text-slate-700 md:col-span-2">Motivo (opcional)
                <textarea value={reason} onChange={event => setReason(event.target.value)} maxLength={500} rows={2} className="mt-2 w-full rounded-lg border border-slate-300 p-3 font-normal" placeholder="Indica tu área o función dentro de la organización."/>
              </label>
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-3"><button disabled={sending || loading} className="rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white hover:bg-blue-500 disabled:opacity-60">{sending ? 'Enviando…' : 'Enviar solicitud'}</button>{memberships.length > 0 && <button type="button" onClick={() => setShowRequestForm(false)} className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600">Cancelar</button>}</div>
          </form>
        )}

        {memberships.length > 0 && !showRequestForm && <button onClick={() => setShowRequestForm(true)} className="mt-5 text-sm font-semibold text-blue-700 hover:underline">Solicitar acceso a otra empresa, área o aplicación</button>}

        {requests.length > 0 && <section className="mt-8"><h3 className="mb-3 font-bold text-slate-900">Estado de tus solicitudes</h3><div className="grid gap-3 md:grid-cols-2">{requests.map(request => <div key={request.id} className="rounded-xl border border-slate-200 bg-white p-4"><div className="flex items-center justify-between gap-3"><strong className="text-sm text-slate-800">{request.companyName}</strong><span className={`rounded-full px-2 py-1 text-[10px] font-bold ${request.status === 'APROBADA' ? 'bg-emerald-100 text-emerald-800' : request.status === 'RECHAZADA' ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-800'}`}>{request.status}</span></div><p className="mt-1 text-xs text-slate-500">{request.application} · {request.area} · {request.requestedRole}</p></div>)}</div></section>}
      </div>
    </section>
  );
};
