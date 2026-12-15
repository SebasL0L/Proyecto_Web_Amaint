import React, { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { SyncPacket, ForensicLog } from '../../types';
import {
  Activity, RefreshCw, HardDrive, FileCode, CheckCircle2, AlertTriangle,
  Clock3, Eye, X, Layers, ArrowDownUp, ClipboardList, Wifi, Search,
  UserRound, Package, ShieldCheck
} from 'lucide-react';

export const SincronizacionLogsView: React.FC = () => {
  const { syncPackets, forensicLogs, isSyncing, triggerManualSync, offlineQueueCount, workOrders, isOnline, pendingOfflineEvents, lastSyncedAt } = useApp();
  const [selectedPacket, setSelectedPacket] = useState<SyncPacket | null>(null);
  const [selectedLog, setSelectedLog] = useState<ForensicLog | null>(null);
  const [filter, setFilter] = useState<'all' | 'critical' | 'warn'>('all');
  const [search, setSearch] = useState('');

  const pendingPackets = syncPackets.filter(packet => packet.status === 'queued' || packet.status === 'transmitting').length;
  const syncedPackets = syncPackets.filter(packet => packet.status === 'synced').length;
  const failedPackets = syncPackets.filter(packet => packet.status === 'failed').length;
  const visibleLogs = useMemo(() => forensicLogs.filter(log => {
    const matchesFilter = filter === 'all' || (filter === 'critical' ? log.level === 'CRITICAL' || log.level === 'SECURITY' : log.level === 'WARN');
    const term = search.trim().toLowerCase();
    const matchesSearch = !term || [log.action, log.description, log.entity, log.user, log.role].some(value => value.toLowerCase().includes(term));
    return matchesFilter && matchesSearch;
  }), [forensicLogs, filter, search]);

  const levelStyle = (level: ForensicLog['level']) => level === 'CRITICAL'
    ? 'bg-rose-50 text-rose-700 border-rose-200'
    : level === 'SECURITY'
    ? 'bg-amber-50 text-amber-700 border-amber-200'
    : level === 'WARN'
    ? 'bg-orange-50 text-orange-700 border-orange-200'
    : 'bg-emerald-50 text-emerald-700 border-emerald-200';

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 text-slate-800 sm:p-6">
      <header className="flex flex-col justify-between gap-4 rounded-2xl bg-gradient-to-r from-[#102b4c] to-[#155eef] p-6 text-white shadow-lg sm:flex-row sm:items-center">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[.16em] text-cyan-200"><Activity className="h-4 w-4"/> Control operativo</div>
          <h1 className="text-2xl font-extrabold tracking-tight">Actividad y sincronización</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-blue-100">Consulta los movimientos registrados en el espacio de trabajo y revisa el estado de los paquetes de datos.</p>
          <span className="mt-4 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-blue-50"><ShieldCheck className="h-3.5 w-3.5"/> {isOnline ? 'Conectado · sincronización disponible' : 'Sin conexión · modo offline activo'}</span>
        </div>
        <button type="button" onClick={triggerManualSync} disabled={isSyncing || pendingOfflineEvents === 0 || !isOnline}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-bold text-blue-800 shadow-md transition hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50">
          <RefreshCw className={`h-4 w-4 ${isSyncing ? 'animate-spin' : ''}`}/>
          {isSyncing ? 'Sincronizando...' : 'Sincronizar cambios pendientes'}
        </button>
      </header>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className="flex items-center justify-between"><span className="text-xs font-semibold text-slate-500">Órdenes de trabajo</span><ClipboardList className="h-5 w-5 text-blue-600"/></div><p className="mt-2 text-3xl font-extrabold tabular-nums">{workOrders.length}</p><p className="mt-1 text-xs text-slate-500">Registros disponibles en la vista</p></article>
        <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className="flex items-center justify-between"><span className="text-xs font-semibold text-slate-500">Eventos registrados</span><Activity className="h-5 w-5 text-indigo-600"/></div><p className="mt-2 text-3xl font-extrabold tabular-nums">{forensicLogs.length}</p><p className="mt-1 text-xs text-slate-500">Historial de acciones de demostración</p></article>
        <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className="flex items-center justify-between"><span className="text-xs font-semibold text-slate-500">Pendientes de proceso</span><Clock3 className="h-5 w-5 text-amber-600"/></div><p className="mt-2 text-3xl font-extrabold tabular-nums">{pendingPackets}</p><p className="mt-1 text-xs text-slate-500">Cambios persistidos en este dispositivo</p></article>
        <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className="flex items-center justify-between"><span className="text-xs font-semibold text-slate-500">Paquetes procesados</span><CheckCircle2 className="h-5 w-5 text-emerald-600"/></div><p className="mt-2 text-3xl font-extrabold tabular-nums">{syncedPackets}</p><p className="mt-1 text-xs text-slate-500">{failedPackets} con error</p></article>
      </section>

      <section className="grid gap-6 lg:grid-cols-[1.1fr_.9fr]">
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5">
            <div><h2 className="font-bold text-slate-900">Registro de actividad</h2><p className="mt-1 text-xs text-slate-500">Acciones sobre órdenes, asignaciones e inventario.</p></div>
            <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">{visibleLogs.length} eventos</span>
          </div>
          <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row">
            <div className="relative flex-1"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"/><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Buscar usuario, acción u OT..." className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-blue-400"/></div>
            <div className="flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
              {(['all','critical','warn'] as const).map(value => <button key={value} onClick={() => setFilter(value)} className={`rounded-lg px-3 py-2 transition ${filter === value ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500'}`}>{value === 'all' ? 'Todos' : value === 'critical' ? 'Seguridad' : 'Avisos'}</button>)}
            </div>
          </div>
          <div className="max-h-[560px] divide-y divide-slate-100 overflow-y-auto">
            {visibleLogs.length ? visibleLogs.map(log => (
              <button key={log.id} onClick={() => setSelectedLog(log)} className="flex w-full gap-3 p-4 text-left transition hover:bg-blue-50/50">
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600"><Activity className="h-4 w-4"/></span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2"><strong className="text-sm text-slate-900">{log.action.replaceAll('_',' ')}</strong><span className={`rounded-full border px-2 py-0.5 text-[9px] font-bold ${levelStyle(log.level)}`}>{log.level}</span></span>
                  <span className="mt-1 block text-xs leading-relaxed text-slate-600">{log.description}</span>
                  <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400"><span className="inline-flex items-center gap-1"><UserRound className="h-3 w-3"/>{log.user} · {log.role}</span><span>{log.date} · {log.timestamp}</span><span className="font-mono">{log.entity}</span></span>
                </span>
                <Eye className="mt-1 h-4 w-4 shrink-0 text-slate-400"/>
              </button>
            )) : <div className="p-10 text-center"><Activity className="mx-auto h-8 w-8 text-slate-300"/><p className="mt-3 text-sm font-semibold text-slate-700">No hay eventos para este filtro</p><p className="mt-1 text-xs text-slate-500">Prueba otra búsqueda o realiza una acción en los módulos de AMaint.</p></div>}
          </div>
        </div>

        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3"><div><h2 className="font-bold text-slate-900">Estado de sincronización</h2><p className="mt-1 text-xs text-slate-500">Cola de paquetes generados por las acciones de la aplicación.</p></div><span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-600">LOCAL</span></div>
            <div className="mt-4 flex items-center gap-3 rounded-xl bg-slate-50 p-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-100 text-blue-700"><HardDrive className="h-5 w-5"/></span><div className="min-w-0 flex-1"><p className="text-sm font-bold text-slate-800">Cola de salida</p><p className="text-xs text-slate-500">Los cambios quedan representados en esta sesión de demostración.</p></div><span className="text-xl font-extrabold tabular-nums text-blue-700">{pendingOfflineEvents}</span></div>
            <div className="mt-4 space-y-3">
              <div className="flex justify-between text-xs"><span className="text-slate-500">Procesados</span><strong>{syncedPackets}</strong></div><div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-emerald-500" style={{width: syncPackets.length ? `${syncedPackets / syncPackets.length * 100}%` : '0%'}}/></div>
              <div className="flex flex-wrap gap-3 text-[11px] text-slate-500"><span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald-500"/>Procesados</span><span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-amber-500"/>{pendingPackets} pendientes</span><span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-rose-500"/>{failedPackets} con error</span></div>
            </div>
            <p className={'mt-4 rounded-xl border p-3 text-[11px] leading-relaxed ' + (isOnline ? 'border-emerald-100 bg-emerald-50 text-emerald-800' : 'border-amber-100 bg-amber-50 text-amber-800')}><AlertTriangle className="mr-1 inline h-3.5 w-3.5"/> {isOnline ? 'La conexión está disponible. Los cambios pendientes se envían a Supabase automáticamente.' : 'Sin internet. Puedes seguir trabajando: AMaint guarda los cambios localmente y los enviará al recuperar la conexión.'}{lastSyncedAt ? ' Última sincronización: ' + new Date(lastSyncedAt).toLocaleString('es-CL') : ''}</p>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 p-5"><div><h2 className="font-bold text-slate-900">Paquetes recientes</h2><p className="mt-1 text-xs text-slate-500">Detalle de movimientos pendientes y procesados.</p></div><Layers className="h-5 w-5 text-blue-600"/></div>
            <div className="divide-y divide-slate-100">
              {syncPackets.length ? syncPackets.slice(0,6).map(packet => <div key={packet.id} className="flex items-center gap-3 p-4"><span className={`flex h-9 w-9 items-center justify-center rounded-xl ${packet.status === 'synced' ? 'bg-emerald-50 text-emerald-600' : packet.status === 'failed' ? 'bg-rose-50 text-rose-600' : 'bg-amber-50 text-amber-600'}`}><ArrowDownUp className="h-4 w-4"/></span><div className="min-w-0 flex-1"><p className="truncate text-xs font-bold text-slate-800">{packet.payloadType.replaceAll('_',' ')}</p><p className="truncate text-[11px] text-slate-500">{packet.entityTag} · {packet.timestamp}</p></div><span className={`rounded-full px-2 py-1 text-[9px] font-bold uppercase ${packet.status === 'synced' ? 'bg-emerald-50 text-emerald-700' : packet.status === 'failed' ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-700'}`}>{packet.status === 'synced' ? 'Procesado' : packet.status === 'failed' ? 'Error' : 'Pendiente'}</span><button onClick={() => setSelectedPacket(packet)} aria-label={`Ver paquete ${packet.id}`} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-blue-700"><Eye className="h-4 w-4"/></button></div>) : <div className="p-8 text-center text-xs text-slate-500">Todavía no hay paquetes en la cola.</div>}
            </div>
          </div>
        </div>
      </section>

      {selectedLog && <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/50 p-4" onClick={() => setSelectedLog(null)}><section role="dialog" aria-modal="true" aria-label="Detalle del evento" onClick={event => event.stopPropagation()} className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl"><div className="flex items-center justify-between"><div><p className="text-xs font-bold uppercase tracking-wider text-blue-700">Detalle de actividad</p><h3 className="mt-1 text-lg font-extrabold">{selectedLog.action.replaceAll('_',' ')}</h3></div><button onClick={() => setSelectedLog(null)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X className="h-5 w-5"/></button></div><p className="mt-4 text-sm text-slate-600">{selectedLog.description}</p><dl className="mt-4 grid grid-cols-2 gap-3 text-xs">{[['Usuario',selectedLog.user],['Rol',selectedLog.role],['Entidad',selectedLog.entity],['Fecha',selectedLog.date],['Hora',selectedLog.timestamp],['Nivel',selectedLog.level],['Terminal',selectedLog.terminal],['IP registrada',selectedLog.ip]].map(([label,value]) => <div key={label} className="rounded-xl bg-slate-50 p-3"><dt className="text-slate-400">{label}</dt><dd className="mt-1 break-words font-semibold text-slate-800">{value}</dd></div>)}</dl><div className="mt-3 rounded-xl border border-slate-200 p-3"><p className="text-[10px] font-bold uppercase text-slate-400">Hash de referencia del registro</p><p className="mt-1 break-all font-mono text-[11px] text-slate-600">{selectedLog.sha256Hash}</p></div>{selectedLog.diffPayload && <div className="mt-4 grid gap-3 sm:grid-cols-2"><div className="rounded-xl bg-rose-50 p-3"><p className="mb-2 text-xs font-bold text-rose-700">Antes</p><pre className="overflow-x-auto text-[10px] text-rose-900">{JSON.stringify(selectedLog.diffPayload.preTx,null,2)}</pre></div><div className="rounded-xl bg-emerald-50 p-3"><p className="mb-2 text-xs font-bold text-emerald-700">Después</p><pre className="overflow-x-auto text-[10px] text-emerald-900">{JSON.stringify(selectedLog.diffPayload.postTx,null,2)}</pre></div></div>}</section></div>}

      {selectedPacket && <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/50 p-4" onClick={() => setSelectedPacket(null)}><section role="dialog" aria-modal="true" aria-label="Detalle del paquete" onClick={event => event.stopPropagation()} className="w-full max-w-xl rounded-2xl bg-white p-5 shadow-2xl"><div className="flex items-center justify-between"><div><p className="text-xs font-bold uppercase tracking-wider text-blue-700">Paquete {selectedPacket.id}</p><h3 className="mt-1 font-bold text-slate-900">{selectedPacket.payloadType}</h3></div><button onClick={() => setSelectedPacket(null)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X className="h-5 w-5"/></button></div><div className="mt-4 grid grid-cols-2 gap-3 text-xs"><div className="rounded-xl bg-slate-50 p-3"><p className="text-slate-400">Operador</p><p className="mt-1 font-semibold">{selectedPacket.operator}</p></div><div className="rounded-xl bg-slate-50 p-3"><p className="text-slate-400">Origen</p><p className="mt-1 font-semibold">{selectedPacket.originDevice}</p></div><div className="rounded-xl bg-slate-50 p-3"><p className="text-slate-400">Estado</p><p className="mt-1 font-semibold">{selectedPacket.status}</p></div><div className="rounded-xl bg-slate-50 p-3"><p className="text-slate-400">Tamaño</p><p className="mt-1 font-semibold">{selectedPacket.sizeBytes}</p></div></div><pre className="mt-4 max-h-64 overflow-auto rounded-xl bg-slate-950 p-4 text-[11px] text-emerald-300">{JSON.stringify(selectedPacket.payloadJson,null,2)}</pre><button onClick={() => setSelectedPacket(null)} className="mt-4 w-full rounded-xl bg-blue-700 py-2.5 text-sm font-bold text-white hover:bg-blue-600">Cerrar detalle</button></section></div>}
    </div>
  );
};
