import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity, AlertTriangle, CheckSquare, ChevronUp, ClipboardList, DollarSign,
  Factory, MessageCircle, MoreHorizontal, Network, Package, QrCode,
  ShieldCheck, Terminal, Users, Wrench, X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ViewPath } from '../../types';
import { supabase } from '../../lib/supabase';

interface NavItem {
  id: ViewPath;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: string[];
}

const ALL_ROLES = ['ADMIN_EMPRESA', 'SUPERVISOR', 'TECNICO', 'PRODUCCION', 'JEFATURA'];

const roleNames: Record<string, string> = {
  ADMIN_EMPRESA: 'Administrador de empresa',
  SUPERVISOR: 'Supervisor de mantenimiento',
  TECNICO: 'Técnico de mantenimiento',
  PRODUCCION: 'Producción',
  JEFATURA: 'Jefatura de planta',
};

export const Sidebar: React.FC = () => {
  const { currentView, setCurrentView } = useApp();
  const [role, setRole] = useState('TECNICO');
  const [companyName, setCompanyName] = useState('Espacio empresarial');
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    let active = true;
    const loadAccess = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: memberships, error } = await supabase
        .from('usuario_empresa')
        .select('empresa_id, rol')
        .eq('usuario_id', user.id)
        .eq('activo', true)
        .limit(1);

      if (error || !memberships?.[0] || !active) return;
      const membership = memberships[0];
      setRole(String(membership.rol));

      const { data: company } = await supabase
        .from('empresa')
        .select('razon_social, nombre_comercial')
        .eq('id', membership.empresa_id)
        .maybeSingle();

      if (active && company) setCompanyName(company.nombre_comercial || company.razon_social || 'Empresa');
    };

    void loadAccess();
    return () => { active = false; };
  }, []);

  const groups = useMemo(() => {
    const items: NavItem[] = [
      { id: 'mis-ots-dashboard', label: 'Resumen de trabajo', icon: ClipboardList, roles: ['ADMIN_EMPRESA', 'SUPERVISOR', 'TECNICO', 'JEFATURA'] },
      { id: 'reportar-falla', label: 'Reportar incidencia', icon: AlertTriangle, roles: ALL_ROLES },
      { id: 'checklist-cierre', label: 'Checklist de trabajo', icon: CheckSquare, roles: ['ADMIN_EMPRESA', 'SUPERVISOR', 'TECNICO', 'JEFATURA'] },
      { id: 'escaner-qr-activos', label: 'Identificar activo', icon: QrCode, roles: ALL_ROLES },
      { id: 'jerarquia-de-activos', label: 'Estructura industrial', icon: Network, roles: ['ADMIN_EMPRESA', 'SUPERVISOR', 'TECNICO', 'JEFATURA'] },
      { id: 'asignacion-de-ots', label: 'Asignación de trabajos', icon: Users, roles: ['ADMIN_EMPRESA', 'SUPERVISOR', 'JEFATURA'] },
      { id: 'bodega-repuestos', label: 'Inventario y repuestos', icon: Package, roles: ['ADMIN_EMPRESA', 'SUPERVISOR', 'JEFATURA'] },
      { id: 'produccion-industrial', label: 'Producción', icon: Factory, roles: ['ADMIN_EMPRESA', 'PRODUCCION', 'JEFATURA'] },
      { id: 'kpis-confiabilidad', label: 'Indicadores', icon: Activity, roles: ['ADMIN_EMPRESA', 'SUPERVISOR', 'JEFATURA'] },
      { id: 'costos-disponibilidad', label: 'Costos y disponibilidad', icon: DollarSign, roles: ['ADMIN_EMPRESA', 'JEFATURA'] },
      { id: 'simulador-industrial', label: 'Simulador industrial', icon: Activity, roles: ['ADMIN_EMPRESA', 'SUPERVISOR', 'JEFATURA'] },
      { id: 'sincronizacion-logs', label: 'Actividad y sincronización', icon: Terminal, roles: ['ADMIN_EMPRESA', 'SUPERVISOR', 'JEFATURA'] },
      { id: 'administracion-empresa', label: 'Administrar empresa', icon: ShieldCheck, roles: ['ADMIN_EMPRESA'] },
      { id: 'chat-empresa', label: 'Chat de empresa', icon: MessageCircle, roles: ALL_ROLES },
    ];

    const visible = items.filter(item => item.roles.includes(role));
    const groupDefinitions = [
      { title: 'OPERACIÓN', ids: ['mis-ots-dashboard', 'reportar-falla', 'checklist-cierre', 'escaner-qr-activos'] },
      { title: 'EMPRESA Y ACTIVOS', ids: ['jerarquia-de-activos', 'asignacion-de-ots', 'bodega-repuestos', 'produccion-industrial', 'administracion-empresa'] },
      { title: 'ANÁLISIS Y SIMULACIÓN', ids: ['kpis-confiabilidad', 'costos-disponibilidad', 'simulador-industrial', 'sincronizacion-logs'] },
      { title: 'COMUNICACIÓN', ids: ['chat-empresa'] },
    ];

    return groupDefinitions.map(group => ({
      title: group.title,
      items: visible.filter(item => group.ids.includes(item.id)),
    })).filter(group => group.items.length > 0);
  }, [role]);

  const allItems = groups.flatMap(group => group.items);
  const quickItems = [
    allItems.find(item => item.id === 'mis-ots-dashboard') ?? allItems.find(item => item.id === 'produccion-industrial'),
    allItems.find(item => item.id === 'reportar-falla'),
    allItems.find(item => item.id === 'jerarquia-de-activos') ?? allItems.find(item => item.id === 'escaner-qr-activos'),
    allItems.find(item => item.id === 'chat-empresa'),
  ].filter((item, index, array): item is NavItem => Boolean(item) && array.findIndex(candidate => candidate?.id === item?.id) === index);

  const navigate = (view: ViewPath) => {
    setCurrentView(view);
    setMoreOpen(false);
  };

  return (
    <>
      <aside className="hidden h-[calc(100dvh-65px)] w-64 shrink-0 flex-col border-r border-outline/10 bg-surface-container-lowest md:flex">
        <div className="border-b border-outline/10 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-on-surface"><Factory className="h-4 w-4 text-primary" /> {companyName}</div>
          <p className="mt-1 text-xs text-on-surface-variant">AMaint · {roleNames[role] ?? role.replaceAll('_', ' ')}</p>
        </div>
        <nav className="flex-1 space-y-6 overflow-y-auto p-3">
          {groups.map(group => (
            <section key={group.title}>
              <h2 className="mb-2 px-3 text-[10px] font-bold tracking-widest text-outline">{group.title}</h2>
              <div className="space-y-1">
                {group.items.map(item => {
                  const Icon = item.icon;
                  const active = currentView === item.id;
                  return (
                    <button key={item.id} onClick={() => navigate(item.id)} aria-current={active ? 'page' : undefined}
                      className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition ${active ? 'border-l-2 border-primary bg-primary/10 font-semibold text-primary' : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'}`}>
                      <Icon className="h-4 w-4 shrink-0" /><span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </nav>
        <div className="m-3 rounded-xl bg-surface-container-low p-3 text-xs text-on-surface-variant">
          <div className="mb-1 flex items-center gap-2 font-semibold text-on-surface"><Wrench className="h-3.5 w-3.5 text-primary" /> AMaint</div>
          Tus herramientas se organizan según las funciones asignadas en la empresa.
        </div>
      </aside>

      <nav aria-label="Navegación móvil AMaint" className="fixed inset-x-0 bottom-0 z-50 grid border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_rgba(15,23,42,.08)] backdrop-blur md:hidden"
        style={{ gridTemplateColumns: `repeat(${quickItems.length + 1}, minmax(0, 1fr))` }}>
        {quickItems.map(item => {
          const Icon = item.icon;
          const active = currentView === item.id;
          return (
            <button key={item.id} onClick={() => navigate(item.id)} aria-current={active ? 'page' : undefined}
              className={`flex min-h-[60px] flex-col items-center justify-center gap-1 px-1 py-2 text-[10px] font-semibold ${active ? 'text-primary' : 'text-slate-500'}`}>
              <Icon className="h-5 w-5" />
              <span className="max-w-full truncate">{item.id === 'mis-ots-dashboard' ? 'Resumen' : item.id === 'reportar-falla' ? 'Incidencia' : item.id === 'jerarquia-de-activos' ? 'Activos' : item.id === 'produccion-industrial' ? 'Producción' : item.id === 'escaner-qr-activos' ? 'Escáner' : 'Chat'}</span>
            </button>
          );
        })}
        <button onClick={() => setMoreOpen(open => !open)} aria-expanded={moreOpen}
          className={`flex min-h-[60px] flex-col items-center justify-center gap-1 px-1 py-2 text-[10px] font-semibold ${moreOpen ? 'text-primary' : 'text-slate-500'}`}>
          {moreOpen ? <ChevronUp className="h-5 w-5" /> : <MoreHorizontal className="h-5 w-5" />}
          <span>Más</span>
        </button>
      </nav>

      {moreOpen && (
        <div className="fixed inset-0 z-[60] md:hidden">
          <button aria-label="Cerrar menú" onClick={() => setMoreOpen(false)} className="absolute inset-0 bg-slate-950/35" />
          <section className="absolute inset-x-0 bottom-[calc(60px+env(safe-area-inset-bottom))] max-h-[70dvh] overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-4 pb-6 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <div><p className="text-sm font-extrabold text-slate-900">{companyName}</p><p className="text-xs text-slate-500">{roleNames[role] ?? role}</p></div>
              <button onClick={() => setMoreOpen(false)} aria-label="Cerrar" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X className="h-5 w-5" /></button>
            </div>
            {groups.map(group => (
              <div key={group.title} className="mb-4">
                <p className="mb-2 px-2 text-[10px] font-extrabold tracking-widest text-slate-400">{group.title}</p>
                <div className="grid grid-cols-2 gap-2">
                  {group.items.map(item => {
                    const Icon = item.icon;
                    const active = currentView === item.id;
                    return (
                      <button key={item.id} onClick={() => navigate(item.id)}
                        className={`flex min-h-12 items-center gap-2 rounded-xl border px-3 py-3 text-left text-xs font-semibold ${active ? 'border-primary/30 bg-primary/10 text-primary' : 'border-slate-200 bg-slate-50 text-slate-700'}`}>
                        <Icon className="h-4 w-4 shrink-0" /><span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </section>
        </div>
      )}
    </>
  );
};
