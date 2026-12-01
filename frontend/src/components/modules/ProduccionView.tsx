import React, { useEffect, useState } from 'react';
import { ArrowLeft, Factory, GitBranch, RefreshCw, Settings, Layers3, AlertCircle, Activity } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { accessApi } from '../../api/accessApi';

type ProductionArea = { id: number; nombre: string };
type ProductionLine = { id: number; nombre: string; area_id: number };
type ProductionMachine = { id: number; nombre: string; linea_id: number };

export const ProduccionView: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [areas, setAreas] = useState<ProductionArea[]>([]);
  const [lines, setLines] = useState<ProductionLine[]>([]);
  const [machines, setMachines] = useState<ProductionMachine[]>([]);
  const [companyName, setCompanyName] = useState('Espacio empresarial');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const memberships = await accessApi.me();
      const productionMembership = memberships.find(m =>
        m.applications.some(app => app.codigo === 'PRODUCCION')
      );
      if (!productionMembership) throw new Error('Tu usuario no tiene asignada la aplicación Producción.');
      setCompanyName(productionMembership.companyName);

      const { data: plants, error: plantError } = await supabase
        .from('planta').select('id').eq('empresa_id', productionMembership.companyId).eq('activo', true);
      if (plantError) throw plantError;
      const plantIds = (plants ?? []).map(p => p.id);
      if (!plantIds.length) { setAreas([]); setLines([]); setMachines([]); return; }

      const { data: areaRows, error: areaError } = await supabase
        .from('area').select('id,nombre').in('planta_id', plantIds).eq('activo', true).order('id');
      if (areaError) throw areaError;
      const productionAreas = (areaRows ?? []).filter(area => /producci[oó]n/i.test(area.nombre));
      const areaIds = productionAreas.map(a => a.id);
      setAreas(productionAreas);
      if (!areaIds.length) { setLines([]); setMachines([]); return; }

      const { data: lineRows, error: lineError } = await supabase
        .from('linea').select('id,nombre,area_id').in('area_id', areaIds).eq('activo', true).order('id');
      if (lineError) throw lineError;
      const lineIds = (lineRows ?? []).map(line => line.id);
      setLines(lineRows ?? []);
      if (!lineIds.length) { setMachines([]); return; }

      const { data: machineRows, error: machineError } = await supabase
        .from('maquina').select('id,nombre,linea_id').in('linea_id', lineIds).eq('activo', true).order('id');
      if (machineError) throw machineError;
      setMachines(machineRows ?? []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo consultar el área de Producción.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  return (
    <div className="min-h-screen bg-surface-container-low">
      <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-outline/15 bg-white/95 px-5 py-4 backdrop-blur">
        <div className="flex items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><Factory/></div><div><p className="font-extrabold text-on-surface">AMaint · Producción</p><p className="text-xs text-on-surface-variant">{companyName}</p></div></div>
        <button onClick={onBack} className="inline-flex items-center gap-2 rounded-lg border border-outline/20 px-3 py-2 text-sm font-semibold text-on-surface hover:bg-surface-container"><ArrowLeft className="h-4 w-4"/> Mi espacio</button>
      </header>
      <main className="mx-auto max-w-6xl space-y-6 p-5 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-bold tracking-[.18em] text-primary">APLICACIÓN EMPRESARIAL</p><h1 className="mt-2 text-3xl font-extrabold text-on-surface">Operación de producción</h1><p className="mt-2 text-sm text-on-surface-variant">Consulta de las áreas productivas, líneas y máquinas asociadas a tu empresa.</p></div><button onClick={() => void load()} disabled={loading} className="inline-flex items-center gap-2 rounded-lg border border-outline/20 bg-white px-4 py-2 text-sm font-semibold hover:bg-surface-container disabled:opacity-50"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`}/> Actualizar</button></div>
        {error && <div role="alert" className="flex gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"><AlertCircle className="h-5 w-5 shrink-0"/>{error}</div>}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat icon={<Layers3/>} label="Áreas productivas" value={areas.length}/>
          <Stat icon={<GitBranch/>} label="Líneas registradas" value={lines.length}/>
          <Stat icon={<Settings/>} label="Máquinas registradas" value={machines.length}/>
          <Stat icon={<Activity/>} label="Conexión de datos" value={loading ? '…' : error ? 'Revisar' : 'Activa'}/>
        </div>
        {loading ? <div className="rounded-2xl border border-outline/15 bg-white p-10 text-center text-sm text-on-surface-variant">Consultando estructura productiva en Supabase…</div> :
          areas.length === 0 ? <div className="rounded-2xl border border-outline/15 bg-white p-8 text-sm text-on-surface-variant">No hay áreas con nombre de Producción asociadas a esta empresa. Registra el área y sus líneas desde la estructura industrial.</div> :
          <section className="space-y-4">
            {areas.map(area => (
              <article key={area.id} className="rounded-2xl border border-outline/15 bg-white p-5 shadow-sm">
                <div className="flex items-center gap-3 border-b border-outline/10 pb-4"><Layers3 className="h-5 w-5 text-primary"/><div><h2 className="font-bold text-on-surface">{area.nombre}</h2><p className="text-xs text-on-surface-variant">Área ID {area.id}</p></div></div>
                <div className="mt-4 space-y-3">
                  {lines.filter(line => line.area_id === area.id).length === 0 ? <p className="text-sm text-on-surface-variant">Sin líneas registradas en esta área.</p> :
                    lines.filter(line => line.area_id === area.id).map(line => (
                      <div key={line.id} className="rounded-xl bg-surface-container-low p-4">
                        <div className="flex items-center gap-2"><GitBranch className="h-4 w-4 text-primary"/><strong className="text-sm text-on-surface">{line.nombre}</strong><span className="ml-auto text-xs text-on-surface-variant">Línea {line.id}</span></div>
                        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                          {machines.filter(machine => machine.linea_id === line.id).map(machine => <div key={machine.id} className="flex items-center gap-2 rounded-lg border border-outline/10 bg-white px-3 py-2 text-sm text-on-surface"><Settings className="h-4 w-4 text-secondary"/>{machine.nombre}<span className="ml-auto text-xs text-on-surface-variant">#{machine.id}</span></div>)}
                          {machines.filter(machine => machine.linea_id === line.id).length === 0 && <p className="text-xs text-on-surface-variant">Sin máquinas asociadas.</p>}
                        </div>
                      </div>
                    ))}
                </div>
              </article>
            ))}
          </section>
        }
        <p className="text-xs text-on-surface-variant">Los valores y cantidades mostrados provienen de la jerarquía registrada. Los indicadores de producción estarán disponibles cuando existan registros operacionales persistidos.</p>
      </main>
    </div>
  );
};

const Stat: React.FC<{icon: React.ReactNode; label: string; value: number | string}> = ({icon,label,value}) =>
  <div className="rounded-xl border border-outline/15 bg-white p-4"><div className="text-primary">{React.cloneElement(icon as React.ReactElement, {className:'h-5 w-5'})}</div><p className="mt-3 text-2xl font-extrabold text-on-surface">{value}</p><p className="mt-1 text-xs text-on-surface-variant">{label}</p></div>;
