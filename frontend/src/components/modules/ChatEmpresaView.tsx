import React, { FormEvent, useEffect, useRef, useState } from 'react';
import { Building2, LockKeyhole, MessageCircle, RefreshCw, Send, Wifi, WifiOff } from 'lucide-react';
import { supabase } from '../../lib/supabase';

type ChatMessage = {
  id: number;
  empresa_id: number;
  usuario_id: string;
  nombre_usuario: string;
  contenido: string;
  creado_en: string;
};

const formatTime = (value: string) =>
  new Intl.DateTimeFormat('es-CL', { hour: '2-digit', minute: '2-digit' }).format(new Date(value));

const mergeMessages = (current: ChatMessage[], incoming: ChatMessage) =>
  [...current.filter(item => item.id !== incoming.id), incoming]
    .sort((a, b) => new Date(a.creado_en).getTime() - new Date(b.creado_en).getTime())
    .slice(-100);

export const ChatEmpresaView: React.FC = () => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [companyId, setCompanyId] = useState<number | null>(null);
  const [companyName, setCompanyName] = useState('Empresa');
  const [userId, setUserId] = useState('');
  const [userName, setUserName] = useState('Usuario');
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    const loadChat = async () => {
      setLoading(true);
      setError('');
      try {
        const { data: authData, error: authError } = await supabase.auth.getUser();
        const user = authData.user;
        if (authError || !user) throw new Error('Tu sesión expiró. Vuelve a iniciar sesión.');

        const name = String(user.user_metadata?.full_name || user.email?.split('@')[0] || 'Usuario');
        setUserId(user.id);
        setUserName(name);

        const { data: membership, error: membershipError } = await supabase
          .from('usuario_empresa')
          .select('empresa_id')
          .eq('usuario_id', user.id)
          .eq('activo', true)
          .limit(1)
          .maybeSingle();

        if (membershipError) throw membershipError;
        if (!membership?.empresa_id) throw new Error('Tu cuenta todavía no tiene una membresía empresarial activa.');

        const currentCompanyId = Number(membership.empresa_id);
        setCompanyId(currentCompanyId);

        const { data: company, error: companyError } = await supabase
          .from('empresa')
          .select('nombre_comercial, razon_social')
          .eq('id', currentCompanyId)
          .maybeSingle();

        if (companyError) throw companyError;
        if (!active) return;
        setCompanyName(company?.nombre_comercial || company?.razon_social || 'Empresa');

        channel = supabase
          .channel(`amaint-chat-${currentCompanyId}`)
          .on(
            'postgres_changes',
            {
              event: 'INSERT',
              schema: 'public',
              table: 'chat_mensaje',
              filter: `empresa_id=eq.${currentCompanyId}`,
            },
            payload => {
              if (!active) return;
              const incoming = payload.new as ChatMessage;
              setMessages(previous => mergeMessages(previous, incoming));
            },
          )
          .subscribe(status => {
            if (!active) return;
            setConnected(status === 'SUBSCRIBED');
            if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
              setError('Se perdió la conexión en tiempo real. Puedes actualizar el chat para reconectar.');
            }
          });

        const { data: history, error: historyError } = await supabase
          .from('chat_mensaje')
          .select('id, empresa_id, usuario_id, nombre_usuario, contenido, creado_en')
          .eq('empresa_id', currentCompanyId)
          .order('creado_en', { ascending: false })
          .limit(100);

        if (historyError) throw historyError;
        if (active) {
          const initialHistory = ((history ?? []).reverse() as ChatMessage[]);
          setMessages(previous => previous.reduce(
            (merged, message) => mergeMessages(merged, message),
            initialHistory,
          ));
        }
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : 'No se pudo cargar el chat.');
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadChat();
    return () => {
      active = false;
      if (channel) void supabase.removeChannel(channel);
    };
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length]);

  const sendMessage = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text || !companyId || !userId || sending) return;

    setSending(true);
    setError('');
    try {
      const { data, error: insertError } = await supabase
        .from('chat_mensaje')
        .insert({
          empresa_id: companyId,
          usuario_id: userId,
          nombre_usuario: userName,
          contenido: text,
        })
        .select('id, empresa_id, usuario_id, nombre_usuario, contenido, creado_en')
        .single();

      if (insertError) throw insertError;
      setMessages(previous => mergeMessages(previous, data as ChatMessage));
      setDraft('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo enviar el mensaje.');
    } finally {
      setSending(false);
    }
  };

  const refresh = async () => {
    if (!companyId) return;
    setLoading(true);
    setError('');
    try {
      const { data, error: readError } = await supabase
        .from('chat_mensaje')
        .select('id, empresa_id, usuario_id, nombre_usuario, contenido, creado_en')
        .eq('empresa_id', companyId)
        .order('creado_en', { ascending: false })
        .limit(100);
      if (readError) throw readError;
      const refreshedHistory = ((data ?? []).reverse() as ChatMessage[]);
      setMessages(previous => previous.reduce(
        (merged, message) => mergeMessages(merged, message),
        refreshedHistory,
      ));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo actualizar el chat.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-72px)] max-w-6xl flex-col gap-5 p-4 pb-6 sm:p-7 md:min-h-0">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold tracking-[.18em] text-primary">COMUNICACIÓN INTERNA · AMaint</p>
          <h1 className="mt-2 flex items-center gap-2 text-2xl font-extrabold text-on-surface sm:text-3xl">
            <MessageCircle className="h-7 w-7 text-primary" /> Chat de empresa
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-on-surface-variant">
            Coordina tareas, comparte avisos y mantén a los equipos de la empresa conectados en un mismo espacio.
          </p>
        </div>
        <button onClick={() => void refresh()} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-outline/20 bg-white px-3 py-2 text-sm font-semibold text-on-surface transition hover:bg-surface-container disabled:opacity-50">
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Actualizar
        </button>
      </header>

      <section className="flex min-h-[min(68dvh,680px)] flex-1 flex-col overflow-hidden rounded-2xl border border-outline/15 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline/10 bg-gradient-to-r from-[#eff7ff] to-white px-4 py-4 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Building2 className="h-5 w-5" /></div>
            <div className="min-w-0">
              <h2 className="truncate font-bold text-on-surface">{companyName}</h2>
              <p className="text-xs text-on-surface-variant">Sala general · Todos los trabajadores habilitados</p>
            </div>
          </div>
          <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ${connected ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}`}>
            {connected ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
            {connected ? 'En tiempo real' : 'Conectando…'}
          </span>
        </div>

        <div className="flex items-center gap-2 border-b border-outline/10 bg-surface-container-lowest px-4 py-2.5 text-xs text-on-surface-variant sm:px-5">
          <LockKeyhole className="h-3.5 w-3.5 text-primary" />
          Solo pueden leer y escribir los usuarios con membresía activa en esta empresa.
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto bg-[#f7f9fc] px-3 py-4 sm:px-5 sm:py-5">
          {loading && messages.length === 0 ? (
            <div className="flex h-40 items-center justify-center text-sm text-on-surface-variant">Cargando conversaciones…</div>
          ) : messages.length === 0 ? (
            <div className="mx-auto flex max-w-sm flex-col items-center py-12 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary"><MessageCircle className="h-7 w-7" /></div>
              <h3 className="mt-4 font-bold text-on-surface">Inicia la conversación</h3>
              <p className="mt-1 text-sm text-on-surface-variant">Este espacio es para avisos de turno, coordinación y comunicación entre áreas.</p>
            </div>
          ) : (
            messages.map(message => {
              const own = message.usuario_id === userId;
              return (
                <div key={message.id} className={`flex ${own ? 'justify-end' : 'justify-start'}`}>
                  <article className={`max-w-[min(88%,620px)] rounded-2xl px-4 py-3 shadow-sm ${own ? 'rounded-br-md bg-primary text-white' : 'rounded-bl-md border border-outline/10 bg-white text-on-surface'}`}>
                    <div className="mb-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className={`text-xs font-bold ${own ? 'text-white' : 'text-primary'}`}>{own ? 'Tú' : message.nombre_usuario}</span>
                      <time className={`text-[10px] ${own ? 'text-blue-100' : 'text-on-surface-variant'}`}>{formatTime(message.creado_en)}</time>
                    </div>
                    <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{message.contenido}</p>
                  </article>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        {error && <div role="alert" className="border-t border-red-100 bg-red-50 px-4 py-2.5 text-xs text-red-700 sm:px-5">{error}</div>}

        <form onSubmit={sendMessage} className="flex items-end gap-2 border-t border-outline/10 bg-white p-3 sm:gap-3 sm:p-4">
          <label className="sr-only" htmlFor="amaint-chat-message">Escribe un mensaje</label>
          <textarea
            id="amaint-chat-message"
            value={draft}
            onChange={event => setDraft(event.target.value.slice(0, 2000))}
            onKeyDown={event => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }}
            rows={1}
            placeholder="Escribe un mensaje para tu equipo…"
            className="max-h-28 min-h-11 flex-1 resize-y rounded-xl border border-outline/20 bg-surface-container-lowest px-3 py-3 text-sm text-on-surface outline-none transition placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/10"
            maxLength={2000}
            disabled={!companyId || loading}
          />
          <button type="submit" disabled={!draft.trim() || sending || !companyId} className="inline-flex h-11 shrink-0 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-white shadow-sm transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50">
            <Send className="h-4 w-4" /><span className="hidden sm:inline">{sending ? 'Enviando…' : 'Enviar'}</span>
          </button>
        </form>
      </section>
      <p className="text-center text-[11px] text-on-surface-variant">Los mensajes se guardan en la base de datos y se actualizan automáticamente mientras mantienes abierta la sala.</p>
    </div>
  );
};
