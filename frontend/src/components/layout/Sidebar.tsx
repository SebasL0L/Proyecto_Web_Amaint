import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { ViewPath } from '../../types';
import { ClipboardList, QrCode, AlertTriangle, CheckSquare, Network, Users, Package, Activity, DollarSign, Terminal, Factory, Wrench, ShieldCheck, Gauge } from 'lucide-react';
import { supabase } from '../../lib/supabase';

interface NavItem {
  id: ViewPath;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: string[];
}

const ALL_ROLES = ['ADMIN_EMPRESA','SUPERVISOR','TECNICO','PRODUCCION','JEFATURA'];

export const Sidebar: React.FC = () => {
  const { currentView, setCurrentView } = useApp();
  const [role, setRole] = useState('TECNICO');
  const [companyName, setCompanyName] = useState('Espacio empresarial');

  useEffect(() => {
    let active = true;
    const loadAccess = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data: memberships } = await supabase
        .from('usuario_empresa')
        .select('empresa_id,rol')
        .eq('usuario_id', user.id)
        .eq('activo', true)
        .limit(1);
      const membership = memberships?.[0];
      if (!membership || !active) return;
      setRole(String(membership.rol));
      const { data: company } = await supabase
        .from('empresa')
        .select('razon_social,nombre_comercial')
        .eq('id', membership.empresa_id)
        .maybeSingle();
      if (active && company) setCompanyName(company.nombre_comercial || company.razon_social || 'Empresa');
    };
    void loadAccess();
    return () => { active = false; };
  }, []);

  const groups = useMemo(() => {
    const items: NavItem[] = [
      { id: 'mis-ots-dashboard', label: 'Resumen de trabajo', icon: ClipboardList, roles: ['ADMIN_EMPRESA','SUPERVISOR','TECNICO','JEFATURA'] },
      { id: 'reportar-falla', label: 'Reportar incidencia', icon: AlertTriangle, roles: ALL_ROLES },
      { id: 'checklist-cierre', label: 'Checklist de trabajo', icon: CheckSquare, roles: ['ADMIN_EMPRESA','SUPERVISOR','TECNICO','JEFATURA'] },
      { id: 'escaner-qr-activos', label: 'Escanear activo', icon: QrCode, roles: ALL_ROLES },
      { id: 'jerarquia-de-activos', label: 'Estructura industrial', icon: Network, roles: ['ADMIN_EMPRESA','SUPERVISOR','TECNICO','JEFATURA'] },
      { id: 'asignacion-de-ots', label: 'Asignación de trabajos', icon: Users, roles: ['ADMIN_EMPRESA','SUPERVISOR','JEFATURA'] },
      { id: 'bodega-repuestos', label: 'Inventario y repuestos', icon: Package, roles: ['ADMIN_EMPRESA','SUPERVISOR','JEFATURA'] },
      { id: 'kpis-confiabilidad', label: 'Indicadores', icon: Activity, roles: ['ADMIN_EMPRESA','SUPERVISOR','JEFATURA'] },
      { id: 'costos-disponibilidad', label: 'Costos y disponibilidad', icon: DollarSign, roles: ['ADMIN_EMPRESA','JEFATURA'] },
      { id: 'sincronizacion-logs', label: 'Actividad y sincronización', icon: Terminal, roles: ['ADMIN_EMPRESA','SUPERVISOR','JEFATURA'] },
      { id: 'simulador-industrial', label: 'Simulador industrial', icon: Gauge, roles: ['ADMIN_EMPRESA','SUPERVISOR','JEFATURA'] },
      { id: 'administracion-empresa', label: 'Administrar empresa', icon: ShieldCheck, roles: ['ADMIN_EMPRESA'] },
      { id: 'produccion-industrial', label: 'Producción', icon: Factory, roles: ['ADMIN_EMPRESA','PRODUCCION'] },
    ];
    const visible = items.filter(item => item.roles.includes(role));
    const groupDefinitions = [
      { title: 'OPERACIÓN', ids: ['mis-ots-dashboard','reportar-falla','checklist-cierre','escaner-qr-activos'] },
      { title: 'EMPRESA Y ACTIVOS', ids: ['jerarquia-de-activos','asignacion-de-ots','bodega-repuestos','produccion-industrial','administracion-empresa'] },
      { title: 'ANÁLISIS Y SIMULACIÓN', ids: ['kpis-confiabilidad','costos-disponibilidad','simulador-industrial','sincronizacion-logs'] },
    ];
    return groupDefinitions.map(group => ({
      title: group.title,
      items: visible.filter(item => group.ids.includes(item.id)),
    })).filter(group => group.items.length > 0);
  }, [role]);

  return <aside className="w-64 bg-surface-container-lowest border-r border-outline/10 shrink-0 h-[calc(100vh-65px)] overflow-y-auto">
    <div className="p-4 border-b border-outline/10">
      <div className="flex items-center gap-2 text-sm font-semibold"><Factory className="w-4 h-4 text-primary"/> {companyName}</div>
      <p className="text-xs text-on-surface-variant mt-1">AMaint · {role.replaceAll('_',' ')}</p>
    </div>
    <nav className="p-3 space-y-6">
      {groups.map(group => <section key={group.title}>
        <h2 className="px-3 mb-2 text-[10px] font-bold tracking-widest text-outline">{group.title}</h2>
        <div className="space-y-1">
          {group.items.map(item => {
            const Icon = item.icon;
            const active = currentView === item.id;
            return <button key={item.id} onClick={() => setCurrentView(item.id)} className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-left transition ${active ? 'bg-primary/10 text-primary border-l-2 border-primary font-semibold' : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container'}`}>
              <Icon className="w-4 h-4 shrink-0"/><span>{item.label}</span>
            </button>;
          })}
        </div>
      </section>)}
    </nav>
    <div className="mx-3 mt-3 mb-5 rounded-xl bg-surface-container-low p-3 text-xs text-on-surface-variant">
      <div className="flex items-center gap-2 font-semibold text-on-surface mb-1"><Wrench className="w-3.5 h-3.5 text-primary"/> AMaint</div>
      La navegación se organiza según tu rol dentro de la empresa.
    </div>
  </aside>;
};
