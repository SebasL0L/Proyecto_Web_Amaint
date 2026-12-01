import React, { useState } from 'react';
import { Activity, AlertTriangle, CheckCircle2, Clock3, Gauge, Play, RefreshCw, Thermometer, Wrench, Zap } from 'lucide-react';

type SimulationEvent = {
  hour: number;
  code: string;
  assetName: string;
  eventType: string;
  severity: string;
  description: string;
  workOrderCode?: string;
  durationHours?: number;
};

type SimulationAsset = {
  code: string;
  name: string;
  status: string;
  temperatureC: number;
  vibrationMms: number;
  wearPct: number;
  operatingHours: number;
  downtimeHours: number;
  availabilityPct: number;
  failures: number;
};

type SimulationResult = {
  simulation: boolean;
  label: string;
  durationHours: number;
  kpis: {
    machines: number;
    failures: number;
    events: number;
    totalDowntimeHours: number;
    mttrHours: number;
    availabilityPct: number;
  };
  assets: SimulationAsset[];
  events: SimulationEvent[];
};

const SIMULATOR_URL = (import.meta.env.VITE_SIMULATOR_API_URL ?? '').replace(/\/$/, '');

const number = (value: number, digits = 1) =>
  new Intl.NumberFormat('es-CL', { maximumFractionDigits: digits }).format(value);

const severityClass = (severity: string) => {
  if (severity === 'CRITICA') return 'bg-red-50 text-red-700 border-red-200';
  if (severity === 'MEDIA') return 'bg-amber-50 text-amber-700 border-amber-200';
  return 'bg-sky-50 text-sky-700 border-sky-200';
};

export const SimuladorIndustrialView: React.FC = () => {
  const [result, setResult] = useState<SimulationResult | null>(null);
  const [loadingHours, setLoadingHours] = useState<number | null>(null);
  const [error, setError] = useState('');

  const runSimulation = async (durationHours: number) => {
    if (!SIMULATOR_URL) {
      setError('El servicio de simulación todavía no está configurado en este despliegue.');
      return;
    }
    setLoadingHours(durationHours);
    setError('');
    try {
      const response = await fetch(`${SIMULATOR_URL}/simulation/run`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ duration_hours: durationHours, seed: 20261201 }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.detail || `El simulador respondió HTTP ${response.status}.`);
      setResult(body as SimulationResult);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo ejecutar la simulación.');
    } finally {
      setLoadingHours(null);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-5 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold tracking-[.18em] text-primary">AMBIENTE DIGITAL · SIMPY</p>
          <h1 className="mt-2 text-2xl font-extrabold text-on-surface sm:text-3xl">Simulador industrial</h1>
          <p className="mt-2 max-w-3xl text-sm text-on-surface-variant">
            Ejecuta escenarios de operación, degradación, fallas y reparación para observar cómo se relacionan producción y mantenimiento.
          </p>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full border border-violet-200 bg-violet-50 px-3 py-2 text-xs font-bold text-violet-800">
          <Activity className="h-4 w-4" /> MOTOR SIMPY
        </span>
      </div>

      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        <strong>Simulación de demostración.</strong> Los equipos, sensores y eventos de esta vista son generados por el modelo; no representan telemetría real ni modifican las órdenes o activos registrados en Supabase.
      </div>

      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-outline/15 bg-white p-5 shadow-sm">
        <div>
          <h2 className="font-bold text-on-surface">Escenario de operación</h2>
          <p className="mt-1 text-sm text-on-surface-variant">Simula cuatro activos durante 24 o 72 horas virtuales.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {[24, 72].map(hours => (
            <button
              key={hours}
              onClick={() => void runSimulation(hours)}
              disabled={loadingHours !== null}
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loadingHours === hours ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
              Simular {hours} h
            </button>
          ))}
        </div>
      </section>

      {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}

      {!result && (
        <section className="rounded-2xl border border-dashed border-outline/30 bg-surface-container-low p-10 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary"><Activity className="h-7 w-7" /></div>
          <h2 className="mt-4 text-lg font-bold text-on-surface">El escenario está listo</h2>
          <p className="mx-auto mt-2 max-w-lg text-sm text-on-surface-variant">Selecciona una duración para iniciar el motor SimPy y generar eventos, estados de máquinas e indicadores.</p>
        </section>
      )}

      {result && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-on-surface">Resultado de la corrida</h2>
              <p className="text-sm text-on-surface-variant">Horizonte: {result.durationHours} horas virtuales · Semilla reproducible: 20261201</p>
            </div>
            <span className="rounded-full border border-violet-200 bg-violet-50 px-3 py-1.5 text-xs font-bold text-violet-800">{result.label}</span>
          </div>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <Kpi icon={<Gauge className="h-5 w-5" />} label="Disponibilidad global" value={`${number(result.kpis.availabilityPct, 2)}%`} />
            <Kpi icon={<AlertTriangle className="h-5 w-5" />} label="Fallas simuladas" value={String(result.kpis.failures)} />
            <Kpi icon={<Clock3 className="h-5 w-5" />} label="MTTR estimado" value={`${number(result.kpis.mttrHours)} h`} />
            <Kpi icon={<Wrench className="h-5 w-5" />} label="Horas detenidas" value={`${number(result.kpis.totalDowntimeHours)} h`} />
            <Kpi icon={<Activity className="h-5 w-5" />} label="Eventos generados" value={String(result.kpis.events)} />
          </div>

          <section className="space-y-3">
            <div className="flex items-center justify-between"><h2 className="font-bold text-on-surface">Estado de activos simulados</h2><span className="text-xs text-on-surface-variant">{result.assets.length} equipos</span></div>
            <div className="grid gap-3 md:grid-cols-2">
              {result.assets.map(asset => (
                <article key={asset.code} className="rounded-2xl border border-outline/15 bg-white p-5 shadow-sm">
                  <div className="flex items-start justify-between gap-3">
                    <div><p className="font-bold text-on-surface">{asset.name}</p><p className="mt-1 font-mono text-xs text-on-surface-variant">{asset.code}</p></div>
                    <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${asset.status === 'DETENIDA' ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'}`}>{asset.status}</span>
                  </div>
                  <div className="mt-5 grid grid-cols-2 gap-4">
                    <Metric icon={<Thermometer className="h-4 w-4" />} label="Temperatura" value={`${number(asset.temperatureC)} °C`} />
                    <Metric icon={<Zap className="h-4 w-4" />} label="Vibración" value={`${number(asset.vibrationMms, 2)} mm/s`} />
                    <Metric icon={<Gauge className="h-4 w-4" />} label="Disponibilidad" value={`${number(asset.availabilityPct, 1)}%`} />
                    <Metric icon={<Clock3 className="h-4 w-4" />} label="Detención" value={`${number(asset.downtimeHours)} h`} />
                  </div>
                  <div className="mt-4">
                    <div className="mb-1 flex justify-between text-xs text-on-surface-variant"><span>Desgaste estimado</span><strong>{number(asset.wearPct)}%</strong></div>
                    <div className="h-2 overflow-hidden rounded-full bg-surface-container"><div className={`h-full rounded-full ${asset.wearPct >= 80 ? 'bg-red-500' : asset.wearPct >= 55 ? 'bg-amber-500' : 'bg-emerald-500'}`} style={{ width: `${Math.min(100, asset.wearPct)}%` }} /></div>
                    <p className="mt-2 text-xs text-on-surface-variant">{asset.failures} falla(s) · {number(asset.operatingHours)} h operativas</p>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section className="overflow-hidden rounded-2xl border border-outline/15 bg-white">
            <div className="flex items-center justify-between border-b border-outline/10 px-5 py-4"><div><h2 className="font-bold text-on-surface">Bitácora de eventos</h2><p className="text-xs text-on-surface-variant">Secuencia temporal generada por SimPy</p></div><span className="text-xs font-semibold text-on-surface-variant">{result.events.length} eventos</span></div>
            <div className="max-h-[480px] overflow-auto">
              {result.events.length === 0 ? <p className="p-6 text-sm text-on-surface-variant">No se generaron eventos para este escenario.</p> : (
                <div className="divide-y divide-outline/10">
                  {result.events.map((event, index) => (
                    <div key={`${event.code}-${event.eventType}-${index}`} className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-start">
                      <div className="w-20 shrink-0 font-mono text-xs font-bold text-on-surface-variant">H+{number(event.hour, 2)}</div>
                      <div className="flex-1">
                        <div className="flex flex-wrap items-center gap-2"><strong className="text-sm text-on-surface">{event.assetName}</strong><span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${severityClass(event.severity)}`}>{event.eventType.replace('_', ' ')}</span></div>
                        <p className="mt-1 text-sm text-on-surface-variant">{event.description}</p>
                        {event.workOrderCode && <p className="mt-1 font-mono text-xs text-primary">{event.workOrderCode}{event.durationHours ? ` · reparación ${number(event.durationHours)} h` : ''}</p>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
};

const Kpi: React.FC<{ icon: React.ReactNode; label: string; value: string }> = ({ icon, label, value }) => (
  <div className="rounded-2xl border border-outline/15 bg-white p-4 shadow-sm"><div className="text-primary">{icon}</div><p className="mt-3 text-xl font-extrabold text-on-surface">{value}</p><p className="mt-1 text-xs text-on-surface-variant">{label}</p></div>
);

const Metric: React.FC<{ icon: React.ReactNode; label: string; value: string }> = ({ icon, label, value }) => (
  <div className="flex items-center gap-2"><span className="text-primary">{icon}</span><div><p className="text-[10px] text-on-surface-variant">{label}</p><p className="text-sm font-bold text-on-surface">{value}</p></div></div>
);
