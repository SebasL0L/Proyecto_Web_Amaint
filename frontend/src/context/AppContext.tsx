import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  ViewPath,
  WorkOrder,
  Technician,
  SparePartItem,
  DispatchVoucher,
  SyncPacket,
  ForensicLog,
} from '../types';
import { supabase } from '../lib/supabase';
import {
  INITIAL_WORK_ORDERS,
  INITIAL_TECHNICIANS,
  INITIAL_SPARE_PARTS,
  INITIAL_VOUCHER,
  INITIAL_SYNC_PACKETS,
  INITIAL_FORENSIC_LOGS,
} from '../data/mockData';

export interface ToastMessage {
  id: string;
  title: string;
  message: string;
  type?: 'info' | 'success' | 'warn' | 'error';
}

interface AppContextType {
  currentView: ViewPath;
  setCurrentView: (view: ViewPath) => void;
  selectedAssetCode: string;
  setSelectedAssetCode: (code: string) => void;
  workOrders: WorkOrder[];
  addWorkOrder: (wo: Partial<WorkOrder>) => void;
  updateWorkOrder: (id: string, updates: Partial<WorkOrder>) => void;
  technicians: Technician[];
  assignTechnicianToOT: (otCode: string, techId: string) => void;
  spareParts: SparePartItem[];
  updateSparePartStock: (sku: string, delta: number) => void;
  reorderSparePart: (sku: string) => void;
  voucher: DispatchVoucher;
  toggleVoucherItemVerification: (sku: string) => void;
  confirmDispatch: (voucherId: string) => void;
  syncPackets: SyncPacket[];
  addSyncPacket: (packet: SyncPacket) => void;
  forensicLogs: ForensicLog[];
  addForensicLog: (log: Omit<ForensicLog, 'id' | 'timestamp' | 'date'>) => void;
  isSyncing: boolean;
  triggerManualSync: () => void;
  offlineQueueCount: number;
  isOnline: boolean;
  pendingOfflineEvents: number;
  lastSyncedAt: string | null;
  toast: ToastMessage | null;
  showToast: (title: string, message: string, type?: 'info' | 'success' | 'warn' | 'error') => void;
  activeOTDetailId: string | null;
  setActiveOTDetailId: (id: string | null) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const routeableViews: ViewPath[] = [
  'mis-ots-dashboard', 'escaner-qr-activos', 'reportar-falla', 'checklist-cierre',
  'jerarquia-de-activos', 'asignacion-de-ots', 'bodega-repuestos', 'sincronizacion-logs',
  'kpis-confiabilidad', 'costos-disponibilidad', 'simulador-industrial',
  'administracion-empresa', 'produccion-industrial', 'chat-empresa',
];

const viewFromLocation = (): ViewPath | null => {
  if (window.location.pathname === '/chat') return 'chat-empresa';
  if (window.location.pathname === '/admin') return 'administracion-empresa';
  const candidate = window.location.pathname.startsWith('/app/')
    ? window.location.pathname.split('/')[2] as ViewPath | undefined
    : undefined;
  return candidate && routeableViews.includes(candidate) ? candidate : null;
};

export const AppProvider: React.FC<{ children: React.ReactNode; initialView?: ViewPath; userId?: string }> = ({ children, initialView, userId }) => {
  const [currentView, setCurrentViewState] = useState<ViewPath>(() => viewFromLocation() ?? initialView ?? 'mis-ots-dashboard');

  const setCurrentView = (view: ViewPath) => {
    setCurrentViewState(view);
    const target = `/app/${view}`;
    if (window.location.pathname !== target) {
      window.history.pushState({ screen: 'application', view }, '', target);
    }
  };

  useEffect(() => {
    const handlePopState = () => {
      const nextView = viewFromLocation();
      if (nextView) setCurrentViewState(nextView);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);
  const [selectedAssetCode, setSelectedAssetCode] = useState<string>('');
  const [workOrders, setWorkOrders] = useState<WorkOrder[]>(INITIAL_WORK_ORDERS);
  const [technicians, setTechnicians] = useState<Technician[]>(INITIAL_TECHNICIANS);
  const [spareParts, setSpareParts] = useState<SparePartItem[]>(INITIAL_SPARE_PARTS);
  const [voucher, setVoucher] = useState<DispatchVoucher>(INITIAL_VOUCHER);
  const [syncPackets, setSyncPackets] = useState<SyncPacket[]>(INITIAL_SYNC_PACKETS);
  const [forensicLogs, setForensicLogs] = useState<ForensicLog[]>(INITIAL_FORENSIC_LOGS);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [offlineQueueCount, setOfflineQueueCount] = useState<number>(0);
  const [isOnline, setIsOnline] = useState<boolean>(() => typeof navigator === 'undefined' ? true : navigator.onLine);
  const [offlineEvents, setOfflineEvents] = useState<Array<{event_id:string;event_type:string;payload:Record<string, unknown>;occurred_at:string}>>([]);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [storageReady, setStorageReady] = useState(false);
  const [syncFailed, setSyncFailed] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [activeOTDetailId, setActiveOTDetailId] = useState<string | null>(null);
  // Cada cuenta conserva su propio espacio de trabajo en este dispositivo.
  useEffect(() => {
    if (!userId) { setStorageReady(false); return; }
    setStorageReady(false);
    try {
      const raw = localStorage.getItem('amaint:offline:' + userId);
      if (raw) {
        const saved = JSON.parse(raw);
        if (Array.isArray(saved.workOrders)) setWorkOrders(saved.workOrders);
        if (Array.isArray(saved.technicians)) setTechnicians(saved.technicians);
        if (Array.isArray(saved.spareParts)) setSpareParts(saved.spareParts);
        if (saved.voucher) setVoucher(saved.voucher);
        if (Array.isArray(saved.syncPackets)) setSyncPackets(saved.syncPackets);
        if (Array.isArray(saved.forensicLogs)) setForensicLogs(saved.forensicLogs);
        if (Array.isArray(saved.offlineEvents)) setOfflineEvents(saved.offlineEvents);
        setOfflineQueueCount(Array.isArray(saved.syncPackets) ? saved.syncPackets.filter((packet: SyncPacket) => packet.status === 'queued' || packet.status === 'transmitting').length : 0);
        setLastSyncedAt(typeof saved.lastSyncedAt === 'string' ? saved.lastSyncedAt : null);
      }
    } catch (error) {
      console.warn('No se pudo recuperar el espacio offline de AMaint:', error);
    } finally {
      setStorageReady(true);
    }
  }, [userId]);

  useEffect(() => {
    if (!userId || !storageReady) return;
    try {
      localStorage.setItem('amaint:offline:' + userId, JSON.stringify({
        workOrders, technicians, spareParts, voucher, syncPackets, forensicLogs,
        offlineEvents, lastSyncedAt
      }));
    } catch (error) {
      console.warn('No se pudo guardar el espacio offline de AMaint:', error);
    }
  }, [userId, storageReady, workOrders, technicians, spareParts, voucher, syncPackets, forensicLogs, offlineEvents, lastSyncedAt]);

  useEffect(() => {
    const handleOnline = () => { setIsOnline(true); setSyncFailed(false); };
    const handleOffline = () => { setIsOnline(false); };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    setIsOnline(navigator.onLine);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);


  const showToast = (title: string, message: string, type: 'info' | 'success' | 'warn' | 'error' = 'info') => {
    const id = Date.now().toString();
    setToast({ id, title, message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 4500);
  };

  const addWorkOrder = (woData: Partial<WorkOrder>) => {
    const nextNum = Math.floor(100 + Math.random() * 900);
    const newCode = `OT-2026-${nextNum}`;
    const newWo: WorkOrder = {
      id: `wo-${nextNum}`,
      code: newCode,
      assetCode: woData.assetCode || 'PL1-EXT-02',
      assetName: woData.assetName || 'Activo Industrial Planta 1',
      location: woData.location || 'Planta 1 > Plásticos',
      priority: woData.priority || 'high',
      status: woData.status || 'pending',
      type: woData.type || 'CORRECTIVO',
      description: woData.description || 'Falla operacional reportada por operador de turno.',
      slaLimit: woData.slaLimit || '18:00 hrs',
      progressPercent: 0,
      reportedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' hrs',
      ...woData,
    };

    setWorkOrders((prev) => [newWo, ...prev]);
    recordOfflineEvent('work_order.created', { workOrder: newWo });

    // Also register a forensic log
    addForensicLog({
      level: newWo.priority === 'critical' ? 'CRITICAL' : 'INFO',
      action: newWo.priority === 'critical' ? 'EMERGENCIA_CREADA' : 'REPORTE_FALLA_CREADO',
      description: `Generación de orden de trabajo ${newCode} (${newWo.assetCode})`,
      entity: newCode,
      user: 'Carlos Mendoza',
      role: 'Técnico Mecánico Senior',
      ip: '192.168.12.88',
      terminal: 'Tablet Zebra ET51',
      sha256Hash: Math.random().toString(16).substring(2, 18) + Math.random().toString(16).substring(2, 18),
    });

    // Also queue an offline sync packet
    const newPacket: SyncPacket = {
      id: `PKT-${Math.floor(9100 + Math.random() * 800)}`,
      payloadType: 'NUEVA_ORDEN_TRABAJO',
      originDevice: 'Tablet Zebra ET51 (#TECH-4402)',
      operator: 'Carlos Mendoza',
      entityTag: `${newCode} (${newWo.assetCode})`,
      sizeBytes: '9.4 KB',
      cipherMethod: 'AES-256-GCM',
      status: 'queued',
      progress: 0,
      timestamp: new Date().toLocaleTimeString() + ' UTC-4',
      payloadJson: {
        codigo: newCode,
        activo: newWo.assetCode,
        prioridad: newWo.priority,
        descripcion: newWo.description,
      },
    };
    setSyncPackets((prev) => [newPacket, ...prev]);
    setOfflineQueueCount((c) => c + 1);

    showToast('Orden Registrada', `Se generó ${newCode} con prioridad ${newWo.priority.toUpperCase()}`, 'success');
  };

  const updateWorkOrder = (id: string, updates: Partial<WorkOrder>) => {
    recordOfflineEvent('work_order.updated', { id, updates });
    setWorkOrders((prev) =>
      prev.map((wo) => {
        if (wo.id === id || wo.code === id) {
          return { ...wo, ...updates };
        }
        return wo;
      })
    );
  };

  const assignTechnicianToOT = (otCode: string, techId: string) => {
    recordOfflineEvent('work_order.technician_assigned', { otCode, techId });
    const tech = technicians.find((t) => t.id === techId);
    if (!tech) return;

    setWorkOrders((prev) =>
      prev.map((wo) => {
        if (wo.code === otCode) {
          return {
            ...wo,
            status: 'in_progress',
            assignedTechnician: tech.name,
            assignedTechnicianId: tech.id,
            assignedTechnicianRole: tech.role,
            assignedTechnicianAvatar: tech.avatar,
            timeElapsed: '00h 05m',
            progressPercent: 20,
          };
        }
        return wo;
      })
    );

    setTechnicians((prev) =>
      prev.map((t) => {
        if (t.id === techId) {
          return {
            ...t,
            status: 'busy',
            currentOT: otCode,
            loadPercent: Math.min(100, t.loadPercent + 30),
          };
        }
        return t;
      })
    );

    addForensicLog({
      level: 'INFO',
      action: 'ASIGNACION_OT_TECNICO',
      description: `Asignación de ${otCode} a especialista ${tech.name} (${tech.id})`,
      entity: otCode,
      user: 'Supervisor Turno A',
      role: 'Jefe de Mantenimiento',
      ip: '192.168.10.15',
      terminal: 'Consola Despacho Central',
      sha256Hash: Math.random().toString(16).substring(2, 18) + Math.random().toString(16).substring(2, 18),
    });

    showToast('Técnico Asignado', `${tech.name} asignado a ${otCode}`, 'success');
  };

  const updateSparePartStock = (sku: string, delta: number) => {
    recordOfflineEvent('inventory.stock_changed', { sku, delta });
    setSpareParts((prev) =>
      prev.map((p) => {
        if (p.sku === sku) {
          const newStock = Math.max(0, p.stockActual + delta);
          let newStatus = p.status;
          if (newStock <= p.stockMin) newStatus = 'critical';
          else if (newStock <= p.stockReorden) newStatus = 'warning';
          else newStatus = 'healthy';
          return { ...p, stockActual: newStock, status: newStatus };
        }
        return p;
      })
    );
  };

  const reorderSparePart = (sku: string) => {
    recordOfflineEvent('inventory.reorder_requested', { sku });
    const part = spareParts.find((p) => p.sku === sku);
    if (!part) return;

    showToast(
      'Reorden Solicitado',
      `Solicitud de compra emitida para ${part.name} (+${part.stockReorden} ${part.unit})`,
      'info'
    );

    addForensicLog({
      level: 'WARN',
      action: 'ORDEN_COMPRA_REORDEN',
      description: `Disparo automático de OC para SKU: ${sku} (${part.supplier})`,
      entity: sku,
      user: 'Carlos Mendoza',
      role: 'Técnico Mecánico Senior',
      ip: '192.168.12.88',
      terminal: 'Tablet Zebra ET51',
      sha256Hash: Math.random().toString(16).substring(2, 18) + Math.random().toString(16).substring(2, 18),
    });
  };

  const toggleVoucherItemVerification = (sku: string) => {
    recordOfflineEvent('dispatch.item_verified', { sku });
    setVoucher((prev) => ({
      ...prev,
      items: prev.items.map((it) => (it.sku === sku ? { ...it, verified: !it.verified } : it)),
    }));
  };

  const confirmDispatch = (voucherId: string) => {
    recordOfflineEvent('dispatch.confirmed', { voucherId, voucher });
    setVoucher((prev) => ({ ...prev, status: 'dispatched' }));

    // Deduct stock for each item in the voucher
    voucher.items.forEach((item) => {
      updateSparePartStock(item.sku, -item.qtyRequired);
    });

    addForensicLog({
      level: 'INFO',
      action: 'DESPACHO_CONFIRMADO',
      description: `Entrega completada para Vale #${voucherId} (${voucher.otCode}). Inventario Kardex actualizado.`,
      entity: `Vale #${voucherId}`,
      user: 'F. Silva',
      role: 'Bodeguero Central (R-2)',
      ip: '192.168.10.45',
      terminal: 'MAC: d4:6a:91:21:c0',
      sha256Hash: '7f8a3c9b421a998c01d41829e2f418d0124fe8',
      diffPayload: {
        preTx: {
          transaccion_id: 'TX-9901827',
          vale_bodega: voucherId,
          estado: 'PENDIENTE',
        },
        postTx: {
          transaccion_id: 'TX-9901827',
          vale_bodega: voucherId,
          estado: 'DESPACHO_EFECTUADO',
          receptor_firma: 'carlos.mendoza (Pin verificado)',
          sha256_cadena: '7f8a3c9b421a998c01d41829e2f418d0124fe8',
        },
      },
    });

    showToast('Despacho Exitoso', `Materiales para ${voucher.otCode} entregados y descontados`, 'success');
  };

  const addSyncPacket = (packet: SyncPacket) => {
    setSyncPackets((prev) => [packet, ...prev]);
    setOfflineQueueCount((c) => c + 1);
  };

  const addForensicLog = (logData: Omit<ForensicLog, 'id' | 'timestamp' | 'date'>) => {
    const now = new Date();
    const newLog: ForensicLog = {
      id: `LOG-${Math.floor(8820 + Math.random() * 200)}`,
      timestamp: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      date: now.toISOString().split('T')[0],
      ...logData,
    };
    setForensicLogs((prev) => [newLog, ...prev]);
  };


  const recordOfflineEvent = (eventType: string, payload: Record<string, unknown>) => {
    const event = {
      event_id: typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : 'evt-' + Date.now() + '-' + Math.random().toString(16).slice(2),
      event_type: eventType,
      payload,
      occurred_at: new Date().toISOString(),
    };
    setOfflineEvents((previous) => [...previous, event]);
    return event;
  };

  const syncOfflineEvents = async () => {
    if (isSyncing || !isOnline || offlineEvents.length === 0 || !userId) return;
    setIsSyncing(true);
    setSyncFailed(false);
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      if (!sessionData.session || sessionData.session.user.id !== userId) {
        throw new Error('La sesión no está disponible. Inicia sesión nuevamente para sincronizar.');
      }
      const rows = offlineEvents.map((event) => ({ ...event, user_id: userId }));
      const { error } = await supabase.from('amaint_offline_events')
        .upsert(rows, { onConflict: 'event_id', ignoreDuplicates: true });
      if (error) throw error;

      const completedAt = new Date().toISOString();
      setOfflineEvents([]);
      setOfflineQueueCount(0);
      setLastSyncedAt(completedAt);
      setSyncPackets((previous) => previous.map((packet) =>
        packet.status === 'queued' || packet.status === 'transmitting'
          ? { ...packet, status: 'synced', progress: 100 }
          : packet
      ));
      showToast('Sincronización completada', rows.length + ' cambio(s) guardado(s) en la nube.', 'success');
    } catch (error) {
      console.error('Error al sincronizar AMaint:', error);
      setSyncFailed(true);
      showToast('Sincronización pendiente', error instanceof Error ? error.message : 'No se pudieron enviar los cambios. Se mantienen guardados en este dispositivo.', 'warn');
    } finally {
      setIsSyncing(false);
    }
  };

  useEffect(() => {
    if (isOnline && storageReady && offlineEvents.length > 0 && !isSyncing && !syncFailed) {
      void syncOfflineEvents();
    }
  }, [isOnline, storageReady, offlineEvents.length, isSyncing, syncFailed, userId]);

  const triggerManualSync = () => {
    if (!isOnline) {
      showToast('Sin conexión', 'Los cambios siguen guardados en este dispositivo y se enviarán al recuperar internet.', 'warn');
      return;
    }
    setSyncFailed(false);
    void syncOfflineEvents();
  };

  return (
    <AppContext.Provider
      value={{
        currentView,
        setCurrentView,
        selectedAssetCode,
        setSelectedAssetCode,
        workOrders,
        addWorkOrder,
        updateWorkOrder,
        technicians,
        assignTechnicianToOT,
        spareParts,
        updateSparePartStock,
        reorderSparePart,
        voucher,
        toggleVoucherItemVerification,
        confirmDispatch,
        syncPackets,
        addSyncPacket,
        forensicLogs,
        addForensicLog,
        isSyncing,
        triggerManualSync,
        offlineQueueCount,
        isOnline,
        pendingOfflineEvents: offlineEvents.length,
        lastSyncedAt,
        toast,
        showToast,
        activeOTDetailId,
        setActiveOTDetailId,
      }}
    >
      {(!isOnline || offlineEvents.length > 0) && (
        <div role="status" aria-live="polite" className={'fixed inset-x-3 top-20 z-[80] mx-auto flex max-w-3xl items-center gap-3 rounded-xl border px-4 py-3 text-sm shadow-lg ' + (isOnline ? 'border-amber-200 bg-amber-50 text-amber-900' : 'border-rose-200 bg-rose-50 text-rose-900')}>
          <span className={'h-2.5 w-2.5 shrink-0 rounded-full ' + (isOnline ? 'bg-amber-500' : 'bg-rose-500')} />
          <span className="flex-1 font-semibold">{isOnline ? 'Conexión recuperada' : 'Sin conexión a internet'}</span>
          <span className="text-xs">{offlineEvents.length} cambio(s) pendiente(s) · {isOnline ? 'Sincronizando...' : 'Guardados en este dispositivo'}</span>
        </div>
      )}
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
