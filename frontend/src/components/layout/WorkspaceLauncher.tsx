import React, { useEffect, useMemo, useState } from 'react';
import { Activity, ArrowRight, Building2, Factory, ShieldCheck, Wrench, AlertCircle, RefreshCw, LockKeyhole } from 'lucide-react';
import { Session } from '@supabase/supabase-js';
import { accessApi, AccessRequestRow, WorkspaceMembership } from '../../api/accessApi';

type NavigationTarget = 'application' | 'production' | 'admin';

type Props = {
  session: Session;
  selectedCompany: string;
  onNavigate: (screen: NavigationTarget) => void;
};

const roleLabel = (role: string) => ({
  ADMIN_EMPRESA: 'Administrador de empresa',
  SUPERVISOR: 'Supervisor de mantenimiento',
  TECNICO: 'Técnico de mantenimiento',
  PRODUCCION: 'Producción',
  JEFATURA: 'Jefatura de planta',
} as Record<string, string>)[role] ?? role;

export const WorkspaceLauncher: React.FC<Props> = ({ session, selectedCompany, onNavigate }) => {
  const [memberships, setMemberships] = useState<WorkspaceMembership[]>([]);
  const [requests, setRequests] = useState<AccessRequestRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [myMemberships, myRequests] = await Promise.all([
        accessApi.me(),
        accessApi.myRequests(),
      ]);
      setMemberships(myMemberships);
      setRequests(myRequests);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo cargar el software asignado.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, [session.user.id]);

  const companyMemberships = useMemo(
    () => memberships.filter(item => item.companyName.trim().toUpperCase() === selectedCompany.trim().toUpperCase()),
    [memberships, selectedCompany]
  );
  const membership = companyMemberships[0];
  const applications = membership?.applications ?? [];
  const pendingRequests = requests.filter(request =>
    request.companyName.trim().toUpperCase() === selectedCompany.trim().toUpperCase() &&
    request.status === 'PENDIENTE'
  );

  return (
    <section id="software" className="scroll-mt-24">
      {membership && (
        <div className="mb-5 flex items-start gap-3 rounded-2xl border border-blue-100 bg-gradient-to-r from-white to-blue-50 p-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-blue-700"><Activity className="h-5 w-5"/></div>
          <div>
            <p className="text-[10px] font-extrabold tracking-[.18em] text-blue-700">RECOMENDACIÓN PARA TU ROL</p>
            <p className="mt-1 text-sm font-semibold text-slate-900">{roleLabel(membership.role)}</p>
            <p className="mt-1 text-sm leading-relaxed text-slate-600">
              {membership.role === 'ADMIN_EMPRESA'
                ? 'Revisa las solicitudes de acceso y confirma que cada trabajador tenga asignadas solo las áreas y aplicaciones que necesita.'
                : membership.role === 'SUPERVISOR'
                ? 'Prioriza las incidencias críticas, distribuye la carga de trabajo y verifica que cada intervención termine con su checklist.'
                : membership.role === 'TECNICO'
                ? 'Registra el hallazgo antes de intervenir, documenta el trabajo realizado y completa el checklist antes de liberar el equipo.'
                : membership.role === 'PRODUCCION'
                ? 'Comunica las detenciones de línea con hora, equipo y causa para que mantenimiento pueda responder con trazabilidad.'
                : 'Compara disponibilidad, detenciones y tiempos de reparación por área antes de definir prioridades operacionales.'}
            </p>
          </div>
        </div>
      )}

      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold tracking-[.2em] text-sky-700">APLICACIONES ASIGNADAS</p>
          <h2 className="mt-2 text-2xl font-extrabold text-slate-900">Software disponible</h2>
          <p className="mt-1 text-sm text-slate-600">Selecciona una herramienta para entrar a tu espacio de trabajo.</p>
        </div>
        <button onClick={() => void load()} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-sky-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-sky-50 disabled:opacity-60">
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Actualizar
        </button>
      </div>

      {error && (
        <div role="alert" className="mb-4 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <div className="flex-1">{error}<p className="mt-1 text-xs">Comprueba la conexión de la API y vuelve a intentar.</p></div>
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-sky-100 bg-white p-8 text-center text-sm text-slate-500">Consultando tus permisos y aplicaciones…</div>
      ) : !membership ? (
        <div className="rounded-2xl border border-sky-100 bg-white p-6 sm:p-8">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700"><LockKeyhole className="h-5 w-5" /></div>
            <div>
              <h3 className="font-bold text-slate-900">Todavía no tienes software asignado en {selectedCompany}</h3>
              <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-600">
                {selectedCompany.toUpperCase() === 'ANDINA'
                  ? 'Tu sesión está activa, pero no encontramos una membresía empresarial habilitada para esta cuenta. Un administrador debe asignarte un área, un rol y una aplicación.'
                  : 'Esta empresa aparece en el catálogo de referencia para futuras asociaciones. En esta versión académica solo ANDINA tiene un espacio de trabajo habilitado.'}
              </p>
            </div>
          </div>
          {pendingRequests.length > 0 && (
            <div className="mt-5 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
              Tienes {pendingRequests.length} solicitud(es) pendiente(s) para esta empresa.
            </div>
          )}
          {requests.length > 0 && (
            <div className="mt-5 border-t border-slate-100 pt-4">
              <p className="mb-2 text-xs font-bold tracking-wide text-slate-500">HISTORIAL DE SOLICITUDES</p>
              <div className="space-y-2">
                {requests.slice(0, 4).map(request => (
                  <div key={request.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs">
                    <span className="text-slate-700">{request.companyName} · {request.application} · {request.area}</span>
                    <strong className={request.status === 'APROBADA' ? 'text-emerald-700' : request.status === 'RECHAZADA' ? 'text-red-700' : 'text-amber-700'}>{request.status}</strong>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : applications.length === 0 ? (
        <div className="rounded-2xl border border-sky-100 bg-white p-6 text-sm text-slate-600">
          La empresa está asociada a tu cuenta, pero aún no hay aplicaciones asignadas a esta membresía. Solicita al administrador que configure tus permisos.
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-sky-100 bg-white shadow-sm">
          {applications.map((application, index) => {
            const isProduction = application.codigo === 'PRODUCCION';
            const Icon = isProduction ? Factory : Wrench;
            const description = isProduction
              ? 'Consulta las áreas, líneas y equipos que forman parte de la operación productiva.'
              : 'Órdenes, incidencias, activos, repuestos, indicadores y simulación industrial.';
            return (
              <button
                key={application.codigo}
                onClick={() => onNavigate(isProduction ? 'production' : 'application')}
                className="group flex w-full items-center gap-4 border-b border-slate-100 p-5 text-left transition last:border-b-0 hover:bg-sky-50/70 sm:p-6"
              >
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-100 to-blue-100 text-blue-700">
                  <Icon className="h-6 w-6" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-base font-bold text-slate-900">{application.nombre}</span>
                  <span className="mt-1 block text-sm text-slate-500">{description}</span>
                  <span className="mt-2 block text-[11px] font-semibold tracking-wide text-sky-700">
                    {membership.companyName} · {roleLabel(membership.role)}
                  </span>
                </span>
                <span className="hidden items-center gap-2 text-sm font-bold text-blue-700 sm:flex">Abrir <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" /></span>
                <ArrowRight className="h-5 w-5 shrink-0 text-blue-600 sm:hidden" />
              </button>
            );
          })}
          {membership.role === 'ADMIN_EMPRESA' && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-sky-50/60 px-5 py-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-700"><ShieldCheck className="h-4 w-4 text-blue-700" /> Administración de trabajadores y permisos</div>
              <button onClick={() => onNavigate('admin')} className="text-xs font-bold text-blue-700 hover:underline">Administrar empresa <ArrowRight className="inline h-3.5 w-3.5" /></button>
            </div>
          )}
        </div>
      )}

      <p className="mt-4 flex items-center gap-2 text-[11px] text-slate-500">
        <Activity className="h-3.5 w-3.5 text-sky-700" />
        Las aplicaciones se muestran según la membresía y los permisos devueltos por AMaint.
      </p>
    </section>
  );
};
