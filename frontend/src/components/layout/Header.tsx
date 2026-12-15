import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { supabase } from '../../lib/supabase';
import { getDisplayName } from '../../lib/displayName';
import { QrCode, RefreshCw, Clock, Layers, Menu, X, UserRound, LogOut, Building2, Settings, ChevronRight, ArrowLeft, MessageCircle } from 'lucide-react';

export const Header: React.FC<{ onWorkspaceHome?: () => void }> = ({ onWorkspaceHome }) => {
  const { setCurrentView, isSyncing, triggerManualSync } = useApp();
  const [time, setTime] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [email, setEmail] = useState('Cuenta autenticada');
  const [displayName, setDisplayName] = useState('ANDINA');
  const [company, setCompany] = useState('ANDINA');
  const [role, setRole] = useState('Usuario');

  useEffect(() => {
    const update = () => setTime(new Date().toLocaleTimeString('es-CL', { hour12: false, hour: '2-digit', minute: '2-digit' }));
    update();
    const timer = window.setInterval(update, 30000);
    let active = true;
    const loadIdentity = async () => {
      const { data } = await supabase.auth.getUser();
      if (!active || !data.user) return;
      const user = data.user;
      setEmail(user.email ?? 'Correo no disponible');
      setDisplayName(getDisplayName(user));
      const { data: memberships } = await supabase.from('usuario_empresa').select('empresa_id, rol').eq('usuario_id', user.id).eq('activo', true).limit(1);
      const membership = memberships?.[0];
      if (membership && active) {
        setRole(({ ADMIN_EMPRESA: 'Administrador de empresa', SUPERVISOR: 'Supervisor de mantenimiento', TECNICO: 'Técnico de mantenimiento', PRODUCCION: 'Producción', JEFATURA: 'Jefatura de planta' } as Record<string, string>)[membership.rol] ?? String(membership.rol));
        const { data: companyData } = await supabase.from('empresa').select('razon_social, nombre_comercial').eq('id', membership.empresa_id).maybeSingle();
        if (active && companyData) setCompany(companyData.nombre_comercial || companyData.razon_social || 'Empresa');
      }
    };
    void loadIdentity();
    return () => { active = false; window.clearInterval(timer); };
  }, []);

  const signOut = async () => { await supabase.auth.signOut(); window.location.assign('/'); };

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-white/15 bg-[linear-gradient(105deg,#103fba_0%,#155eef_48%,#087eaa_100%)] text-white shadow-[0_8px_28px_rgba(16,55,120,.18)]">
        <div className="mx-auto flex min-h-[72px] max-w-[1920px] items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-7">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/25 bg-white/15 shadow-inner shadow-white/10 backdrop-blur"><Building2 className="w-6 h-6 text-white" /></div>
            <div className="min-w-0">
              <div className="truncate text-[19px] font-black tracking-tight">AMaint<span className="text-cyan-200">.</span></div>
              <p className="truncate text-[11px] font-medium tracking-wide text-blue-100/90">{company} <span className="mx-1 text-white/40">/</span> Gestión de mantenimiento</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => setCurrentView('chat-empresa')} aria-label="Abrir chat de empresa"
              className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2.5 text-xs font-bold text-white shadow-sm backdrop-blur transition hover:-translate-y-0.5 hover:border-white/40 hover:bg-white/20">
              <MessageCircle className="h-4 w-4" /><span className="hidden sm:inline">Chat</span>
            </button>
            {onWorkspaceHome && (
              <button onClick={onWorkspaceHome} className="inline-flex items-center gap-2 rounded-xl border border-white/70 bg-white px-3.5 py-2.5 text-xs font-bold text-blue-700 shadow-md shadow-blue-950/10 transition hover:-translate-y-0.5 hover:bg-blue-50">
                <ArrowLeft className="h-4 w-4"/> <span className="hidden sm:inline">Volver al menú usuario</span><span className="sm:hidden">Menú</span>
              </button>
            )}
            <span className="hidden sm:flex items-center gap-1.5 text-xs text-on-surface-variant"><Clock className="w-3.5 h-3.5" />{time} CLT</span>
            <button onClick={() => setDrawerOpen(true)} aria-label="Abrir menú de usuario" className="flex items-center gap-2 rounded-2xl border border-white/25 bg-white/10 p-2.5 shadow-sm backdrop-blur transition hover:bg-white/20"><UserRound className="w-5 h-5" /><span className="hidden lg:block text-left"><span className="block text-xs font-semibold">{displayName}</span><span className="block text-[10px] text-blue-100">{role}</span></span><Menu className="w-4 h-4" /></button>
          </div>
        </div>
      </header>
      {drawerOpen && <div className="fixed inset-0 z-[70]">
        <button aria-label="Cerrar menú" onClick={() => setDrawerOpen(false)} className="absolute inset-0 bg-black/50" />
        <aside className="absolute right-0 top-0 h-full w-full max-w-sm bg-gradient-to-b from-sky-50 via-white to-white text-slate-800 shadow-2xl p-5 flex flex-col animate-in slide-in-from-right duration-200">
          <div className="flex items-center justify-between pb-5 border-b border-outline/15"><div className="font-bold text-lg">Mi espacio AMaint</div><button onClick={() => setDrawerOpen(false)} aria-label="Cerrar"><X /></button></div>
          <div className="py-5 border-b border-outline/15"><div className="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center mb-3"><UserRound /></div><p className="font-semibold">{displayName}</p><p className="text-xs text-on-surface-variant break-all">{email}</p><div className="mt-3 text-xs rounded-lg bg-primary/10 text-primary px-3 py-2">{company} · {role}</div></div>
          <nav className="py-4 space-y-1">
            <button onClick={() => { setDrawerOpen(false); setCurrentView('jerarquia-de-activos'); }} className="w-full flex items-center justify-between p-3 rounded-xl hover:bg-surface-container text-sm"><span className="flex items-center gap-3"><Building2 className="w-4 h-4" /> Estructura industrial</span><ChevronRight className="w-4 h-4" /></button>
            <button onClick={() => { setDrawerOpen(false); onWorkspaceHome?.(); }} className="w-full flex items-center justify-between p-3 rounded-xl hover:bg-surface-container text-sm"><span className="flex items-center gap-3"><Building2 className="w-4 h-4" /> Mis aplicaciones</span><ChevronRight className="w-4 h-4" /></button>
            <button onClick={() => { setDrawerOpen(false); setCurrentView('mis-ots-dashboard'); }} className="w-full flex items-center justify-between p-3 rounded-xl hover:bg-surface-container text-sm"><span className="flex items-center gap-3"><Settings className="w-4 h-4" /> Panel de trabajo</span><ChevronRight className="w-4 h-4" /></button>
          </nav>
          <div className="mt-auto border-t border-outline/15 pt-4"><button onClick={() => void signOut()} className="w-full flex items-center gap-3 p-3 rounded-xl text-error hover:bg-error/10 text-sm font-semibold"><LogOut className="w-4 h-4" /> Cerrar sesión</button></div>
        </aside>
      </div>}
    </>
  );
};
