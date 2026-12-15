import React, { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { Building2, LockKeyhole, MessageCircle, Plus, RefreshCw, Search, Send, Users, Wifi, WifiOff, ArrowLeft } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { getDisplayName } from '../../lib/displayName';

type ChatMessage = {
  id: number;
  empresa_id: number;
  usuario_id: string;
  nombre_usuario: string;
  contenido: string;
  creado_en: string;
  conversacion_id: string | null;
};
type CompanyMember = { user_id: string; email: string; display_name: string; role: string };
type Conversation = { id: string; empresa_id: number; creado_en: string; otherUserId: string; otherName: string; otherRole: string };

const formatTime = (value: string) =>
  new Intl.DateTimeFormat('es-CL', { hour: '2-digit', minute: '2-digit' }).format(new Date(value));

const mergeMessages = (current: ChatMessage[], incoming: ChatMessage) =>
  [...current.filter(item => item.id !== incoming.id), incoming]
    .sort((a, b) => new Date(a.creado_en).getTime() - new Date(b.creado_en).getTime())
    .slice(-150);

export const ChatEmpresaView: React.FC = () => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [companyId, setCompanyId] = useState<number | null>(null);
  const [companyName, setCompanyName] = useState('Empresa');
  const [userId, setUserId] = useState('');
  const [userName, setUserName] = useState('Usuario');
  const [members, setMembers] = useState<CompanyMember[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedConversation, setSelectedConversation] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [memberSearch, setMemberSearch] = useState('');
  const [selectedNewMemberId, setSelectedNewMemberId] = useState('');
  const [showNewChat, setShowNewChat] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState('');
  const [mobileListOpen, setMobileListOpen] = useState(true);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const selectedConversationRef = useRef<string | null>(null);

  const selectedMember = conversations.find(item => item.id === selectedConversation);
  const filteredMembers = useMemo(() => {
    const term = memberSearch.trim().toLocaleLowerCase('es-CL');
    return members.filter(member => !term || [member.display_name, member.email, member.role].some(value => value.toLocaleLowerCase('es-CL').includes(term)));
  }, [members, memberSearch]);

  const loadConversations = async (currentUserId: string) => {
    const { data: mine, error: mineError } = await supabase
      .from('chat_participante').select('conversacion_id').eq('usuario_id', currentUserId);
    if (mineError) throw mineError;
    const ids = (mine ?? []).map(row => row.conversacion_id);
    if (!ids.length) { setConversations([]); return; }

    const { data: chats, error: chatsError } = await supabase
      .from('chat_conversacion').select('id, empresa_id, creado_en').in('id', ids).order('creado_en', { ascending: false });
    if (chatsError) throw chatsError;

    const { data: participants, error: participantsError } = await supabase
      .from('chat_participante').select('conversacion_id, usuario_id').in('conversacion_id', ids);
    if (participantsError) throw participantsError;

    const { data: people, error: peopleError } = await supabase.rpc('amaint_chat_company_members');
    if (peopleError) throw peopleError;
    const peopleById = new Map((people ?? []).map((person: CompanyMember) => [person.user_id, person]));
    const mapped = (chats ?? []).map(chat => {
      const otherId = (participants ?? []).find(p => p.conversacion_id === chat.id && p.usuario_id !== currentUserId)?.usuario_id ?? '';
      const other = peopleById.get(otherId);
      return {
        id: chat.id,
        empresa_id: Number(chat.empresa_id),
        creado_en: chat.creado_en,
        otherUserId: otherId,
        otherName: other?.display_name || other?.email?.split('@')[0] || 'Trabajador',
        otherRole: other?.role || '',
      };
    });
    setConversations(mapped);
  };

  const loadMessages = async (currentCompanyId: number, conversationId: string | null) => {
    let query = supabase.from('chat_mensaje')
      .select('id, empresa_id, usuario_id, nombre_usuario, contenido, creado_en, conversacion_id')
      .eq('empresa_id', currentCompanyId);
    query = conversationId ? query.eq('conversacion_id', conversationId) : query.is('conversacion_id', null);
    const { data, error: readError } = await query.order('creado_en', { ascending: false }).limit(100);
    if (readError) throw readError;
    setMessages(((data ?? []).reverse() as ChatMessage[]));
  };

  useEffect(() => {
    let active = true;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    const initialize = async () => {
      setLoading(true);
      setError('');
      try {
        const { data: authData, error: authError } = await supabase.auth.getUser();
        const user = authData.user;
        if (authError || !user) throw new Error('Tu sesión expiró. Vuelve a iniciar sesión.');
        const name = getDisplayName(user);
        setUserId(user.id);
        setUserName(name);

        const { data: membership, error: membershipError } = await supabase
          .from('usuario_empresa').select('empresa_id').eq('usuario_id', user.id).eq('activo', true).limit(1).maybeSingle();
        if (membershipError) throw membershipError;
        if (!membership?.empresa_id) throw new Error('Tu cuenta no tiene una membresía empresarial activa.');
        const currentCompanyId = Number(membership.empresa_id);
        setCompanyId(currentCompanyId);

        const { data: company, error: companyError } = await supabase
          .from('empresa').select('nombre_comercial, razon_social').eq('id', currentCompanyId).maybeSingle();
        if (companyError) throw companyError;
        if (!active) return;
        setCompanyName(company?.nombre_comercial || company?.razon_social || 'Empresa');

        const { data: people, error: peopleError } = await supabase.rpc('amaint_chat_company_members');
        if (peopleError) throw peopleError;
        if (active) setMembers((people ?? []) as CompanyMember[]);

        await loadConversations(user.id);
        await loadMessages(currentCompanyId, null);

        channel = supabase.channel('amaint-chat-live-' + currentCompanyId)
          .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_mensaje', filter: 'empresa_id=eq.' + currentCompanyId }, payload => {
            if (!active) return;
            const incoming = payload.new as ChatMessage;
            if ((selectedConversationRef.current && incoming.conversacion_id === selectedConversationRef.current) || (!selectedConversationRef.current && !incoming.conversacion_id)) {
              setMessages(previous => mergeMessages(previous, incoming));
            }
          })
          .on('postgres_changes', { event: '*', schema: 'public', table: 'usuario_empresa', filter: 'empresa_id=eq.' + currentCompanyId }, async () => {
            if (!active) return;
            const { data: updatedMembers } = await supabase.rpc('amaint_chat_company_members');
            if (active && updatedMembers) setMembers(updatedMembers as CompanyMember[]);
          })
          .subscribe(status => {
            if (!active) return;
            setConnected(status === 'SUBSCRIBED');
            if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') setError('Se perdió la conexión en tiempo real. Puedes actualizar el chat.');
          });
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : 'No se pudo cargar el chat.');
      } finally {
        if (active) setLoading(false);
      }
    };

    void initialize();
    return () => { active = false; if (channel) void supabase.removeChannel(channel); };
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length]);

  const openConversation = async (conversationId: string | null) => {
    if (!companyId) return;
    setSelectedConversation(conversationId);
    selectedConversationRef.current = conversationId;
    setMobileListOpen(false);
    setShowNewChat(false);
    setLoading(true);
    setError('');
    try { await loadMessages(companyId, conversationId); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo cargar la conversación.'); }
    finally { setLoading(false); }
  };

  const startConversation = async (otherUserId: string) => {
    setError('');
    try {
      const { data, error: createError } = await supabase.rpc('amaint_create_direct_chat', { p_other_user_id: otherUserId });
      if (createError) throw createError;
      const conversationId = String(data);
      await loadConversations(userId);
      await openConversation(conversationId);
    } catch (cause) {
      const detail = cause && typeof cause === 'object' && 'message' in cause
        ? String((cause as { message?: unknown }).message ?? '')
        : cause instanceof Error ? cause.message : '';
      setError(detail ? 'No se pudo abrir la conversación: ' + detail : 'No se pudo iniciar el chat. Actualiza la página e inténtalo nuevamente.');
    }
  };

  const sendMessage = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text || !companyId || !userId || sending) return;
    setSending(true);
    setError('');
    try {
      const { data, error: insertError } = await supabase.from('chat_mensaje')
        .insert({
          empresa_id: companyId,
          usuario_id: userId,
          nombre_usuario: userName,
          contenido: text,
          conversacion_id: selectedConversation,
        })
        .select('id, empresa_id, usuario_id, nombre_usuario, contenido, creado_en, conversacion_id').single();
      if (insertError) throw insertError;
      setMessages(previous => mergeMessages(previous, data as ChatMessage));
      setDraft('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo enviar el mensaje.');
    } finally { setSending(false); }
  };

  const refresh = async () => {
    if (!companyId || !userId) return;
    setLoading(true);
    setError('');
    try {
      await Promise.all([loadMessages(companyId, selectedConversation), loadConversations(userId)]);
      const { data } = await supabase.rpc('amaint_chat_company_members');
      if (data) setMembers(data as CompanyMember[]);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo actualizar el chat.'); }
    finally { setLoading(false); }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-72px)] max-w-7xl flex-col gap-5 p-4 pb-6 sm:p-7 md:min-h-0">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold tracking-[.18em] text-primary">COMUNICACIÓN INTERNA · AMaint</p>
          <h1 className="mt-2 flex items-center gap-2 text-2xl font-extrabold text-on-surface sm:text-3xl"><MessageCircle className="h-7 w-7 text-primary" /> Chat de empresa</h1>
          <p className="mt-2 max-w-2xl text-sm text-on-surface-variant">Sala grupal y conversaciones privadas entre trabajadores de {companyName}.</p>
        </div>
        <button onClick={() => void refresh()} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-outline/20 bg-white px-3 py-2 text-sm font-semibold text-on-surface transition hover:bg-surface-container disabled:opacity-50"><RefreshCw className={'h-4 w-4 ' + (loading ? 'animate-spin' : '')} /> Actualizar</button>
      </header>

      <section className="flex min-h-[min(72dvh,720px)] flex-1 overflow-hidden rounded-2xl border border-outline/15 bg-white shadow-sm">
        <aside className={(mobileListOpen ? 'flex' : 'hidden') + ' w-full shrink-0 flex-col border-r border-outline/10 bg-slate-50 md:flex md:w-72'}>
          <div className="border-b border-outline/10 p-4">
            <button onClick={() => { setShowNewChat(value => !value); setMemberSearch(''); setSelectedNewMemberId(''); }} className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-3 py-2.5 text-sm font-bold text-white hover:brightness-110"><Plus className="h-4 w-4" /> Nuevo chat</button>
            <div className="mt-3 flex items-center gap-2 text-xs text-slate-500"><Users className="h-4 w-4" /> {members.length + 1} trabajador(es) habilitados</div>
          </div>

          {showNewChat && <div className="border-b border-outline/10 bg-white p-3">
            <p className="mb-2 text-xs font-bold text-slate-700">Iniciar conversación con</p>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input value={memberSearch} onChange={event => setMemberSearch(event.target.value)} placeholder="Buscar nombre, correo o rol…" className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-primary" />
            </div>
            <div className="mt-2 max-h-52 space-y-1 overflow-y-auto">
              {filteredMembers.length > 0 ? <>
                <label htmlFor="amaint-chat-recipient" className="mb-1 block text-xs font-semibold text-slate-600">Selecciona un trabajador</label>
                <select id="amaint-chat-recipient" value={selectedNewMemberId} onChange={event => setSelectedNewMemberId(event.target.value)} className="w-full min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-primary focus:ring-2 focus:ring-primary/15">
                  <option value="">Elige un trabajador…</option>
                  {filteredMembers.map(member => <option key={member.user_id} value={member.user_id}>{member.display_name} · {member.role.replaceAll('_', ' ')} · {member.email}</option>)}
                </select>
                <button type="button" disabled={!selectedNewMemberId} onClick={() => void startConversation(selectedNewMemberId)} className="mt-2 min-h-11 w-full rounded-lg bg-primary px-3 py-2.5 text-sm font-bold text-white hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40">Abrir chat privado</button>
              </> : <p className="px-2 py-3 text-xs text-slate-500">No hay trabajadores que coincidan con la búsqueda.</p>}
            </div>
          </div>}

          <div className="border-b border-outline/10 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-500">Conversaciones</div>
          <button onClick={() => void openConversation(null)} className={'flex items-center gap-3 border-b border-outline/5 px-4 py-3 text-left transition hover:bg-blue-50 ' + (!selectedConversation ? 'bg-blue-50' : '')}>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Building2 className="h-5 w-5" /></span>
            <span className="min-w-0"><span className="block text-sm font-bold text-slate-800">Sala grupal</span><span className="block text-xs text-slate-500">Todos los trabajadores</span></span>
          </button>
          <div className="flex-1 overflow-y-auto">
            {conversations.map(conversation => <button key={conversation.id} onClick={() => void openConversation(conversation.id)} className={'flex w-full items-center gap-3 border-b border-outline/5 px-4 py-3 text-left transition hover:bg-blue-50 ' + (selectedConversation === conversation.id ? 'bg-blue-50' : '')}>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-sm font-bold text-indigo-700">{conversation.otherName.split(' ').map(part => part[0]).slice(0,2).join('').toUpperCase()}</span>
              <span className="min-w-0"><span className="block truncate text-sm font-bold text-slate-800">{conversation.otherName}</span><span className="block truncate text-xs text-slate-500">{conversation.otherRole.replaceAll('_', ' ')}</span></span>
            </button>)}
            {conversations.length === 0 && <p className="px-4 py-5 text-xs leading-relaxed text-slate-500">Todavía no tienes chats privados. Usa “Nuevo chat” para contactar a un trabajador de tu empresa.</p>}
          </div>
        </aside>

        <div className={(mobileListOpen ? 'hidden' : 'flex') + ' min-w-0 flex-1 flex-col md:flex'}>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline/10 bg-gradient-to-r from-[#eff7ff] to-white px-4 py-4 sm:px-5">
            <div className="flex min-w-0 items-center gap-3">
              <button onClick={() => setMobileListOpen(true)} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden" aria-label="Volver a conversaciones"><ArrowLeft className="h-5 w-5" /></button>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">{selectedMember ? <MessageCircle className="h-5 w-5" /> : <Building2 className="h-5 w-5" />}</div>
              <div className="min-w-0"><h2 className="truncate font-bold text-on-surface">{selectedMember?.otherName || companyName}</h2><p className="text-xs text-on-surface-variant">{selectedMember ? selectedMember.otherRole.replaceAll('_', ' ') + ' · Chat privado' : 'Sala grupal · Todos los trabajadores habilitados'}</p></div>
            </div>
            <span className={'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ' + (connected ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800')}>{connected ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}{connected ? 'En tiempo real' : 'Conectando…'}</span>
          </div>

          <div className="flex items-center gap-2 border-b border-outline/10 bg-white px-4 py-2.5 text-xs text-on-surface-variant sm:px-5"><LockKeyhole className="h-3.5 w-3.5 text-primary" />{selectedConversation ? 'Conversación visible solo para sus participantes.' : 'Sala grupal visible para miembros activos de la empresa.'}</div>

          <div className="flex-1 space-y-3 overflow-y-auto bg-[#f7f9fc] px-3 py-4 sm:px-5 sm:py-5">
            {loading && messages.length === 0 ? <div className="flex h-40 items-center justify-center text-sm text-on-surface-variant">Cargando conversaciones…</div> : messages.length === 0 ? <div className="mx-auto flex max-w-sm flex-col items-center py-12 text-center"><div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary"><MessageCircle className="h-7 w-7" /></div><h3 className="mt-4 font-bold text-on-surface">Inicia la conversación</h3><p className="mt-1 text-sm text-on-surface-variant">{selectedConversation ? 'Envía el primer mensaje a este trabajador.' : 'Este espacio es para avisos de turno, coordinación y comunicación entre áreas.'}</p></div> : messages.map(message => {
              const own = message.usuario_id === userId;
              return <div key={message.id} className={'flex ' + (own ? 'justify-end' : 'justify-start')}><article className={'max-w-[min(88%,620px)] rounded-2xl px-4 py-3 shadow-sm ' + (own ? 'rounded-br-md bg-primary text-white' : 'rounded-bl-md border border-outline/10 bg-white text-on-surface')}><div className="mb-1 flex flex-wrap items-center gap-x-3 gap-y-1"><span className={'text-xs font-bold ' + (own ? 'text-white' : 'text-primary')}>{own ? 'Tú' : message.nombre_usuario}</span><time className={'text-[10px] ' + (own ? 'text-blue-100' : 'text-on-surface-variant')}>{formatTime(message.creado_en)}</time></div><p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{message.contenido}</p></article></div>;
            })}
            <div ref={bottomRef} />
          </div>

          {error && <div role="alert" className="border-t border-red-100 bg-red-50 px-4 py-2.5 text-xs text-red-700 sm:px-5">{error}</div>}
          <form onSubmit={sendMessage} className="flex items-end gap-2 border-t border-outline/10 bg-white p-3 sm:gap-3 sm:p-4">
            <label className="sr-only" htmlFor="amaint-chat-message">Escribe un mensaje</label>
            <textarea id="amaint-chat-message" value={draft} onChange={event => setDraft(event.target.value.slice(0, 2000))} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} rows={1} placeholder={selectedConversation ? 'Escribe un mensaje privado…' : 'Escribe un mensaje para tu equipo…'} className="max-h-28 min-h-11 flex-1 resize-y rounded-xl border border-outline/20 bg-surface-container-lowest px-3 py-3 text-sm text-on-surface outline-none transition placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/10" maxLength={2000} disabled={!companyId || loading} />
            <button type="submit" disabled={!draft.trim() || sending || !companyId} className="inline-flex h-11 shrink-0 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-white shadow-sm transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"><Send className="h-4 w-4" /><span className="hidden sm:inline">{sending ? 'Enviando…' : 'Enviar'}</span></button>
          </form>
        </div>
      </section>
      <p className="text-center text-[11px] text-on-surface-variant">Los mensajes se guardan en Supabase y se actualizan en tiempo real cuando hay conexión. Los chats privados solo están disponibles para trabajadores activos de la misma empresa.</p>
    </div>
  );
};
