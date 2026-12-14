import React, { useEffect, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  Camera,
  QrCode,
  FileText,
  Clock,
  Package,
  Wrench,
  AlertTriangle,
  CheckCircle,
  ExternalLink,
  ChevronRight,
  ShieldCheck,
  RefreshCw,
} from 'lucide-react';

export const EscanerQRView: React.FC = () => {
  const { setCurrentView, showToast, setSelectedAssetCode } = useApp();

  const [torchOn, setTorchOn] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [manualCode, setManualCode] = useState('PL1-EXT-02');
  const [activeTab, setActiveTab] = useState<'specs' | 'history' | 'parts'>('specs');
  const [scanEffect, setScanEffect] = useState(false);

  const simulateScan = (code: string) => {
    setScanEffect(true);
    setManualCode(code);
    setSelectedAssetCode(code);
    setTimeout(() => {
      setScanEffect(false);
      showToast('Código Detectado', `Activo ${code} sincronizado con éxito`, 'success');
    }, 600);
  };

  useEffect(() => {
    if (!cameraActive) return;
    let stopped = false;
    let stream: MediaStream | null = null;
    let frameId = 0;
    const startCamera = async () => {
      const Detector = (window as unknown as { BarcodeDetector?: new (options?: { formats: string[] }) => { detect: (video: HTMLVideoElement) => Promise<Array<{ rawValue: string }>> } }).BarcodeDetector;
      if (!Detector || !navigator.mediaDevices?.getUserMedia) {
        setCameraError('Este navegador no admite lectura QR nativa. Puedes continuar ingresando el código manualmente.');
        setCameraActive(false);
        return;
      }
      try {
        setCameraError('');
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
        if (stopped) { stream.getTracks().forEach(track => track.stop()); return; }
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play();
        const detector = new Detector({ formats: ['qr_code'] });
        const scan = async () => {
          if (stopped || !videoRef.current) return;
          try {
            const codes = await detector.detect(videoRef.current);
            const value = codes[0]?.rawValue?.trim();
            if (value) {
              simulateScan(value);
              setCameraActive(false);
              return;
            }
          } catch { /* Mantén el lector activo mientras haya imagen disponible. */ }
          if (!stopped) frameId = window.requestAnimationFrame(() => { void scan(); });
        };
        frameId = window.requestAnimationFrame(() => { void scan(); });
      } catch (cause) {
        setCameraError(cause instanceof Error ? cause.message : 'No se pudo acceder a la cámara. Revisa los permisos del navegador.');
        setCameraActive(false);
      }
    };
    void startCamera();
    return () => {
      stopped = true;
      if (frameId) window.cancelAnimationFrame(frameId);
      stream?.getTracks().forEach(track => track.stop());
      if (videoRef.current) videoRef.current.srcObject = null;
    };
  }, [cameraActive]);
  const handleKeypadPress = (val: string) => {
    if (val === 'CLEAR') {
      setManualCode('');
    } else if (val === 'ENTER') {
      simulateScan(manualCode || 'PL1-EXT-02');
    } else {
      setManualCode((prev) => (prev.length < 15 ? prev + val : prev));
    }
  };

  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-secondary">
              Módulo de Campo
            </span>
            <span className="text-outline/40">•</span>
            <span className="text-xs font-mono text-on-surface-variant">Reconocimiento Óptico & RFID</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold font-sans text-on-surface tracking-tight">
            Escáner QR & Identificación de Activos
          </h1>
          <p className="text-xs sm:text-sm text-on-surface-variant mt-0.5">
            Escanee la placa física de aluminio anodizado o ingrese el código mediante el teclado de alta rugosidad.
          </p>
        </div>

        <button
          onClick={() => { setCameraError(''); setCameraActive(active => !active); }}
          className="inline-flex items-center gap-2 rounded-xl border border-primary/20 bg-primary/10 px-4 py-2.5 text-sm font-bold text-primary transition hover:bg-primary/15"
        >
          <Camera className="h-4 w-4" /> {cameraActive ? 'Cerrar lector QR' : 'Activar lector QR'}
        </button>
      </div>

      {/* Main Grid: Scanner / Keypad on Left, Asset Sheet on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Camera Scanner HUD & Rugged Keypad */}
        <div className="lg:col-span-5 space-y-4">
          {cameraError && <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">{cameraError}</div>}
          {cameraActive && (
            <section className="overflow-hidden rounded-2xl border border-outline/15 bg-slate-950 shadow-lg">
              <div className="flex items-center justify-between gap-3 px-4 py-3 text-white">
                <div><p className="text-sm font-bold">Lector QR</p><p className="text-xs text-slate-300">Apunta la cámara trasera al código del activo.</p></div>
                <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-[10px] font-bold text-emerald-300">CÁMARA ACTIVA</span>
              </div>
              <div className="relative aspect-video w-full overflow-hidden bg-black">
                <video ref={videoRef} autoPlay playsInline muted className="h-full w-full object-cover" />
                <div className="pointer-events-none absolute inset-8 rounded-2xl border-2 border-emerald-400/90 shadow-[0_0_0_999px_rgba(0,0,0,.18)]" />
              </div>
              <div className="flex items-center justify-between gap-3 px-4 py-3 text-xs text-slate-300">
                <span>La cámara se detiene al cerrar el lector.</span>
                <button onClick={() => setCameraActive(false)} className="rounded-lg bg-white/10 px-3 py-2 font-bold text-white hover:bg-white/20">Cerrar</button>
              </div>
            </section>
          )}
          {/* Rugged Glove-Friendly Keypad */}
          <div className="rounded-2xl bg-surface-container-low border border-outline/10 p-4 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-mono font-bold uppercase text-on-surface-variant flex items-center gap-1.5">
                <Wrench className="w-3.5 h-3.5 text-secondary" />
                Ingreso Manual de Tag
              </span>
              <span className="text-[10px] font-mono text-outline">Modo Guantes Activado</span>
            </div>

            <label className="mb-3 block">
              <span className="mb-2 block text-xs font-bold uppercase tracking-wide text-on-surface-variant">Código del activo</span>
              <input
                value={manualCode}
                onChange={event => setManualCode(event.target.value.toUpperCase().slice(0, 40))}
                onKeyDown={event => { if (event.key === 'Enter') simulateScan(manualCode); }}
                className="w-full rounded-xl border border-outline/20 bg-white px-4 py-3 font-mono text-base font-bold tracking-wide text-on-surface outline-none focus:border-primary focus:ring-2 focus:ring-primary/10"
                placeholder="Ej. PL1-EXT-02"
                aria-label="Código del activo"
              />
            </label>
            {/* Plant Prefixes */}
            <div className="grid grid-cols-4 gap-1.5 mb-3">
              {['PL1-', 'EXT-', 'INJ-', 'MOL-'].map((prefix) => (
                <button
                  key={prefix}
                  onClick={() => setManualCode(prefix)}
                  className="py-1.5 rounded-lg bg-surface-container hover:bg-surface-container-high border border-outline/15 text-xs font-mono font-bold text-secondary transition-all active:scale-95"
                >
                  {prefix}
                </button>
              ))}
            </div>

            {/* Numeric Keypad */}
            <div className="grid grid-cols-3 gap-2 font-mono">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', 'OK'].map((key) => {
                const isEnter = key === 'OK';
                return (
                  <button
                    key={key}
                    onClick={() => (isEnter ? handleKeypadPress('ENTER') : handleKeypadPress(key))}
                    className={`py-3 rounded-xl font-bold text-sm transition-all active:scale-95 shadow-sm ${
                      isEnter
                        ? 'bg-primary hover:bg-primary/90 text-on-primary font-black col-span-2'
                        : 'bg-surface-container-high hover:bg-surface-container-highest text-on-surface border border-outline/10'
                    }`}
                  >
                    {isEnter ? 'CONSULTAR ACTIVO' : key}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column: Asset Technical Sheet (PL1-EXT-02) */}
        <div className="lg:col-span-7 space-y-4">
          <div className="rounded-2xl bg-surface-container-low border border-outline/15 p-5 shadow-md">
            {/* Asset Status Ribbon */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-outline/10">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
                  <AlertTriangle className="w-6 h-6 animate-pulse" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-primary/20 text-primary font-mono text-xs font-bold">
                      {manualCode || 'PL1-EXT-02'}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-400 font-mono text-xs font-bold">
                      EN ALERTA VIBRACIÓN
                    </span>
                    <span className="px-2 py-0.5 rounded bg-error/20 text-error font-mono text-xs font-bold">
                      CLASE A
                    </span>
                  </div>
                  <h2 className="text-lg sm:text-xl font-bold text-on-surface mt-1">
                    Extrusora de Polímeros Doble Husillo 02
                  </h2>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setCurrentView('reportar-falla')}
                  className="px-3 py-1.5 rounded-lg bg-error hover:bg-error/90 text-on-error font-semibold text-xs transition-all shadow-sm active:scale-95"
                >
                  Reportar Falla
                </button>
                <button
                  onClick={() => setCurrentView('checklist-cierre')}
                  className="px-3 py-1.5 rounded-lg bg-secondary hover:bg-secondary/90 text-on-secondary font-semibold text-xs transition-all shadow-sm active:scale-95"
                >
                  Cierre de OT
                </button>
              </div>
            </div>

            {/* Quick Specs Overview Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 my-4 text-xs font-mono">
              <div className="bg-surface-container-lowest p-2.5 rounded-lg border border-outline/5">
                <div className="text-[10px] text-on-surface-variant">FABRICANTE</div>
                <div className="font-bold text-on-surface mt-0.5">KraussMaffei</div>
              </div>
              <div className="bg-surface-container-lowest p-2.5 rounded-lg border border-outline/5">
                <div className="text-[10px] text-on-surface-variant">MODELO & N/S</div>
                <div className="font-bold text-on-surface mt-0.5 truncate">KMD 90-32/P</div>
              </div>
              <div className="bg-surface-container-lowest p-2.5 rounded-lg border border-outline/5">
                <div className="text-[10px] text-on-surface-variant">HORÓMETRO</div>
                <div className="font-bold text-secondary mt-0.5">14,280 hrs</div>
              </div>
              <div className="bg-surface-container-lowest p-2.5 rounded-lg border border-outline/5">
                <div className="text-[10px] text-on-surface-variant">UBICACIÓN</div>
                <div className="font-bold text-on-surface mt-0.5 truncate">Planta 1 &gt; Nave A</div>
              </div>
            </div>

            {/* Navigation Tabs */}
            <div className="flex items-center gap-2 border-b border-outline/10 text-xs font-mono font-medium">
              <button
                onClick={() => setActiveTab('specs')}
                className={`pb-2.5 px-3 transition-colors border-b-2 ${
                  activeTab === 'specs'
                    ? 'border-primary text-primary font-bold'
                    : 'border-transparent text-on-surface-variant hover:text-on-surface'
                }`}
              >
                1. Datos Técnicos & Manuales
              </button>
              <button
                onClick={() => setActiveTab('history')}
                className={`pb-2.5 px-3 transition-colors border-b-2 ${
                  activeTab === 'history'
                    ? 'border-primary text-primary font-bold'
                    : 'border-transparent text-on-surface-variant hover:text-on-surface'
                }`}
              >
                2. Historial de OTs (3)
              </button>
              <button
                onClick={() => setActiveTab('parts')}
                className={`pb-2.5 px-3 transition-colors border-b-2 ${
                  activeTab === 'parts'
                    ? 'border-primary text-primary font-bold'
                    : 'border-transparent text-on-surface-variant hover:text-on-surface'
                }`}
              >
                3. Repuestos Stock (4)
              </button>
            </div>

            {/* Tab 1: Datos Técnicos & Manuales */}
            {activeTab === 'specs' && (
              <div className="py-4 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs font-mono">
                  <div className="p-3 rounded-xl bg-surface-container-lowest border border-outline/10 space-y-2">
                    <span className="font-bold text-primary flex items-center gap-1.5 uppercase text-[11px]">
                      <Wrench className="w-3.5 h-3.5" /> Reductor Principal
                    </span>
                    <div className="text-on-surface-variant space-y-1">
                      <div>Marca: Hansen Industrial Transmissions</div>
                      <div>Ratio: 1:18.5 i</div>
                      <div>Aceite: ISO VG 220 Sintético (28.5 Litros)</div>
                      <div>Temp. Operación Límite: 75°C</div>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-surface-container-lowest border border-outline/10 space-y-2">
                    <span className="font-bold text-secondary flex items-center gap-1.5 uppercase text-[11px]">
                      <ShieldCheck className="w-3.5 h-3.5" /> Motor Eléctrico 90kW
                    </span>
                    <div className="text-on-surface-variant space-y-1">
                      <div>Fabricante: Siemens 1LA8 315-4PB80</div>
                      <div>Voltaje: 400V / 50 Hz (Tri)</div>
                      <div>Corriente Nominal: 162 A</div>
                      <div>Rodamientos: SKF 6319 C3 (Grasa Mobilith SHC)</div>
                    </div>
                  </div>
                </div>

                {/* Offline Document Cache List */}
                <div className="rounded-xl bg-surface-container-lowest p-4 border border-outline/10">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-mono font-bold uppercase text-on-surface-variant flex items-center gap-1.5">
                      <FileText className="w-4 h-4 text-primary" />
                      Planos & Manuales en Memoria Local (Offline Cached)
                    </span>
                    <span className="text-[10px] font-mono text-emerald-400 font-bold">100% DISPONIBLE</span>
                  </div>

                  <div className="space-y-2 font-mono text-xs">
                    <div className="p-2.5 rounded-lg bg-surface-container flex items-center justify-between hover:bg-surface-container-high transition-colors">
                      <div className="flex items-center gap-2.5">
                        <FileText className="w-4 h-4 text-secondary" />
                        <div>
                          <div className="font-bold text-on-surface">Manual_Mantenimiento_KMD90.pdf</div>
                          <div className="text-[10px] text-on-surface-variant">12.4 MB • Rev 4.1 Oficial Fabricante</div>
                        </div>
                      </div>
                      <button
                        onClick={() => showToast('Visor Offline', 'Abriendo Manual KMD 90 en memoria PWA', 'info')}
                        className="px-2.5 py-1 rounded bg-surface-container-highest text-primary text-[11px] font-bold"
                      >
                        Abrir PDF
                      </button>
                    </div>

                    <div className="p-2.5 rounded-lg bg-surface-container flex items-center justify-between hover:bg-surface-container-high transition-colors">
                      <div className="flex items-center gap-2.5">
                        <FileText className="w-4 h-4 text-secondary" />
                        <div>
                          <div className="font-bold text-on-surface">Diagrama_Electrico_S7-1500.dwg</div>
                          <div className="text-[10px] text-on-surface-variant">4.8 MB • Planos Nave A Tablero 02</div>
                        </div>
                      </div>
                      <button
                        onClick={() => showToast('Visor Offline', 'Cargando esquemático eléctrico S7-1500', 'info')}
                        className="px-2.5 py-1 rounded bg-surface-container-highest text-primary text-[11px] font-bold"
                      >
                        Ver Esquema
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Tab 2: Historial de OTs */}
            {activeTab === 'history' && (
              <div className="py-4 space-y-3 font-mono text-xs">
                <div className="p-3 rounded-xl bg-surface-container-lowest border border-outline/10 flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-primary">OT-2026-092</span>
                      <span className="px-2 py-0.5 rounded bg-secondary/20 text-secondary font-bold text-[10px]">
                        EN CURSO
                      </span>
                      <span className="text-on-surface-variant text-[11px]">Hoy 08:50</span>
                    </div>
                    <p className="font-sans text-xs text-on-surface mt-1">
                      Vibración anómala en reductor principal (eje intermedio desalineado).
                    </p>
                    <div className="text-[10px] text-on-surface-variant mt-1">
                      Asignado: Carlos Mendoza (Téc. Senior) • Avance: 57%
                    </div>
                  </div>
                  <button
                    onClick={() => setCurrentView('checklist-cierre')}
                    className="text-primary hover:underline text-xs flex items-center gap-0.5"
                  >
                    Ver Cierre <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="p-3 rounded-xl bg-surface-container-lowest border border-outline/10 flex items-start justify-between opacity-80">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-on-surface">OT-2026-044</span>
                      <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-bold text-[10px]">
                        COMPLETADA
                      </span>
                      <span className="text-on-surface-variant text-[11px]">15 Mar 2026</span>
                    </div>
                    <p className="font-sans text-xs text-on-surface mt-1">
                      Mantenimiento Preventivo Semestral: Cambio de aceite ISO VG 220 y filtro.
                    </p>
                    <div className="text-[10px] text-on-surface-variant mt-1">
                      Técnico: Fernando Silva • Tiempo real: 03h 40m
                    </div>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-surface-container-lowest border border-outline/10 flex items-start justify-between opacity-70">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-on-surface">OT-2025-812</span>
                      <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-bold text-[10px]">
                        COMPLETADA
                      </span>
                      <span className="text-on-surface-variant text-[11px]">28 Nov 2025</span>
                    </div>
                    <p className="font-sans text-xs text-on-surface mt-1">
                      Sustitución de retenes de eje husillos y reapriete dinamométrico.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Tab 3: Repuestos Stock */}
            {activeTab === 'parts' && (
              <div className="py-4 space-y-3 font-mono text-xs">
                <div className="p-3 rounded-xl bg-surface-container-lowest border border-outline/10 flex items-center justify-between">
                  <div>
                    <div className="font-bold text-on-surface">Rodamiento Rígido SKF 6208-2RS</div>
                    <div className="text-[10px] text-on-surface-variant">
                      SKU: ROD-SKF-6208 • Estante B-12 • Stock: <span className="text-error font-bold">2 un (Crítico)</span>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setCurrentView('bodega-repuestos');
                    }}
                    className="px-2.5 py-1 rounded bg-secondary/20 hover:bg-secondary/30 text-secondary border border-secondary/30 font-bold text-[11px]"
                  >
                    Pedir a Pañol
                  </button>
                </div>

                <div className="p-3 rounded-xl bg-surface-container-lowest border border-outline/10 flex items-center justify-between">
                  <div>
                    <div className="font-bold text-on-surface">Retén Vitón 45x65x10 Doble Labio</div>
                    <div className="text-[10px] text-on-surface-variant">
                      SKU: RET-VIT-4565 • Fila 08-C • Stock: <span className="text-amber-400 font-bold">3 un</span>
                    </div>
                  </div>
                  <button
                    onClick={() => setCurrentView('bodega-repuestos')}
                    className="px-2.5 py-1 rounded bg-secondary/20 hover:bg-secondary/30 text-secondary border border-secondary/30 font-bold text-[11px]"
                  >
                    Pedir a Pañol
                  </button>
                </div>

                <div className="p-3 rounded-xl bg-surface-container-lowest border border-outline/10 flex items-center justify-between">
                  <div>
                    <div className="font-bold text-on-surface">Aceite Hidráulico Mobil DTE ISO 68</div>
                    <div className="text-[10px] text-on-surface-variant">
                      SKU: LUB-ISO68-MBL • Zona L-01 • Stock: <span className="text-emerald-400 font-bold">140 Litros</span>
                    </div>
                  </div>
                  <button
                    onClick={() => setCurrentView('bodega-repuestos')}
                    className="px-2.5 py-1 rounded bg-secondary/20 hover:bg-secondary/30 text-secondary border border-secondary/30 font-bold text-[11px]"
                  >
                    Pedir a Pañol
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
