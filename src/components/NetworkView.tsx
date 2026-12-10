import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Loader2,
  MessageSquare,
  Send,
  Sparkles,
  UserPlus,
  X,
} from 'lucide-react';
import { getMarketById } from '../data/markets.ts';
import { aiApi } from '../lib/api.ts';
import {
  createConnectionRequest,
  listMyConnections,
  listPublicStartups,
  respondToConnectionRequest,
  sendConnectionMessage,
  subscribeToConnectionMessages,
} from '../lib/firestoreService.ts';
import type {
  ChatMessage,
  ConnectionRequest,
  PartnerMatch,
  StartupProfile,
  UserAccount,
} from '../types.ts';

interface Props {
  user: UserAccount;
  startup: StartupProfile;
}

export function NetworkView({ user, startup }: Props) {
  const [subTab, setSubTab] = useState<'partners' | 'messages'>('partners');
  const [candidates, setCandidates] = useState<StartupProfile[]>([]);
  const [matches, setMatches] = useState<PartnerMatch[]>([]);
  const [connections, setConnections] = useState<ConnectionRequest[]>([]);
  const [activeConnId, setActiveConnId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');

  const [loading, setLoading] = useState(true);
  const [matching, setMatching] = useState(false);
  const [connectingId, setConnectingId] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    async function load() {
      setLoading(true);
      try {
        const [publicList, myConns] = await Promise.all([
          listPublicStartups(),
          listMyConnections(user.id),
        ]);
        if (!mounted) return;
        setCandidates(publicList.filter((s) => s.id !== startup.id && s.ownerId !== user.id));
        setConnections(myConns);
        const firstAccepted = myConns.find((c) => c.status === 'accepted');
        if (firstAccepted) setActiveConnId(firstAccepted.id);
      } catch (err) {
        if (mounted) {
          setError(err instanceof Error ? err.message : 'Could not load network.');
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();
    return () => {
      mounted = false;
    };
  }, [user.id, startup.id]);

  // Real-time messages for selected accepted connection
  useEffect(() => {
    if (!activeConnId) {
      setMessages([]);
      return;
    }
    const unsub = subscribeToConnectionMessages(activeConnId, (msgs) => {
      setMessages(msgs);
    });
    return () => unsub();
  }, [activeConnId]);

  const matchMap = useMemo(() => new Map(matches.map((m) => [m.startupId, m])), [matches]);

  async function handleRunPartnerMatch() {
    if (candidates.length === 0) return;
    setMatching(true);
    setError('');
    try {
      const { matches: aiMatches } = await aiApi.matchPartners(startup, candidates);
      setMatches(aiMatches);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not match partners.');
    } finally {
      setMatching(false);
    }
  }

  async function handleConnect(target: StartupProfile) {
    setConnectingId(target.id);
    setError('');
    try {
      const conn = await createConnectionRequest({
        fromUser: user,
        fromStartup: startup,
        toUserId: target.ownerId,
        toName: target.ownerName,
        toStartupId: target.id,
        toStartupName: target.name,
        type: 'partner_request',
        message: `Hey ${target.ownerName.split(' ')[0]}! I’m building ${startup.name} for ${startup.targetMarketName}. Would love to swap intros or cross-promote!`,
        isDemoTarget: Boolean(target.isDemo),
      });
      setConnections((prev) => [conn, ...prev]);
      if (conn.status === 'accepted') {
        setActiveConnId(conn.id);
        setSubTab('messages');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send request.');
    } finally {
      setConnectingId(null);
    }
  }

  async function handleRespond(connId: string, status: 'accepted' | 'declined') {
    try {
      await respondToConnectionRequest(connId, status);
      setConnections((prev) =>
        prev.map((c) => (c.id === connId ? { ...c, status } : c))
      );
      if (status === 'accepted') setActiveConnId(connId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update request.');
    }
  }

  async function handleSendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!activeConnId || !draft.trim()) return;
    const text = draft.trim();
    setDraft('');
    try {
      await sendConnectionMessage(activeConnId, user, text);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send message.');
    }
  }

  const activeConn = connections.find((c) => c.id === activeConnId);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Partners & messages</h1>
          <p className="text-sm text-slate-600 mt-1">
            Team up with complementary founders to share audiences for €0, or chat with interested investors.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setSubTab('partners')}
            className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
              subTab === 'partners'
                ? 'bg-teal-700 text-white'
                : 'bg-white border border-slate-200 text-slate-700'
            }`}
          >
            Find partners
          </button>
          <button
            type="button"
            onClick={() => setSubTab('messages')}
            className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 ${
              subTab === 'messages'
                ? 'bg-teal-700 text-white'
                : 'bg-white border border-slate-200 text-slate-700'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            Messages ({connections.length})
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500 flex items-center justify-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-teal-700" />
          Loading startups...
        </div>
      ) : subTab === 'partners' ? (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              disabled={matching}
              onClick={handleRunPartnerMatch}
              className="min-h-[40px] px-4 py-2 rounded-xl border border-teal-200 bg-teal-50 hover:bg-teal-100/80 text-teal-900 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {matching ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5 text-teal-700" />
              )}
              Suggest best partner ideas
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {candidates.map((cand) => {
              const m = getMarketById(cand.targetMarketId);
              const aiMatch = matchMap.get(cand.id);
              const existingConn = connections.find(
                (c) => c.toStartupId === cand.id || c.fromStartupId === cand.id
              );
              return (
                <div
                  key={cand.id}
                  className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-sm"
                >
                  <div className="space-y-2">
                    <p className="text-xs text-slate-500">
                      {m.flag} {m.name} · {cand.industry} · {cand.customersWon} customers
                      {cand.isDemo ? ' · Demo Data' : ''}
                    </p>
                    <h3 className="text-base font-bold text-slate-900">{cand.name}</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">{cand.ideaDescription}</p>
                    {aiMatch && (
                      <div className="p-3 rounded-xl bg-teal-50/70 border border-teal-100 text-xs space-y-1">
                        <p className="font-bold text-teal-900">{aiMatch.collaborationType}</p>
                        <p className="text-teal-800">{aiMatch.matchReason}</p>
                        <p className="text-slate-700">First step: {aiMatch.suggestedFirstStep}</p>
                      </div>
                    )}
                  </div>

                  {existingConn ? (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveConnId(existingConn.id);
                        setSubTab('messages');
                      }}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200/70 text-slate-800 text-xs font-semibold cursor-pointer"
                    >
                      Open chat ({existingConn.status})
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={connectingId === cand.id}
                      onClick={() => handleConnect(cand)}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {connectingId === cand.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <UserPlus className="w-3.5 h-3.5" />
                      )}
                      Say hi & team up
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          {/* Connections list */}
          <div className="md:col-span-5 bg-white border border-slate-200 rounded-2xl p-3 space-y-2 max-h-[480px] overflow-y-auto">
            {connections.length === 0 ? (
              <p className="text-xs text-slate-500 p-4 text-center">
                No messages yet. Say hi to a partner founder to start chatting!
              </p>
            ) : (
              connections.map((c) => {
                const otherName =
                  c.fromUserId === user.id
                    ? c.toStartupName || c.toName
                    : c.fromStartupName || c.fromName;
                const incomingPending = c.toUserId === user.id && c.status === 'pending';
                return (
                  <div
                    key={c.id}
                    className={`p-3 rounded-xl border transition ${
                      activeConnId === c.id
                        ? 'border-teal-600 bg-teal-50/50'
                        : 'border-slate-100 hover:bg-slate-50'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveConnId(c.id)}
                      className="w-full text-left cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-slate-900 truncate">
                          {otherName}
                        </span>
                        <span className="text-[11px] font-semibold text-slate-500 capitalize">
                          {c.status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 line-clamp-1 mt-0.5">{c.message}</p>
                    </button>

                    {incomingPending && (
                      <div className="flex gap-2 mt-2">
                        <button
                          type="button"
                          onClick={() => handleRespond(c.id, 'accepted')}
                          className="flex-1 min-h-[34px] rounded-lg bg-teal-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" /> Accept
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRespond(c.id, 'declined')}
                          className="flex-1 min-h-[34px] rounded-lg border border-slate-200 text-slate-600 text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" /> Decline
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Live thread */}
          <div className="md:col-span-7 bg-white border border-slate-200 rounded-2xl p-4 flex flex-col h-[480px]">
            {!activeConn ? (
              <div className="flex-1 flex items-center justify-center text-xs text-slate-500">
                Pick a conversation on the left.
              </div>
            ) : (
              <>
                <div className="pb-3 border-b border-slate-100">
                  <p className="text-sm font-bold text-slate-900">
                    {activeConn.fromUserId === user.id
                      ? activeConn.toStartupName || activeConn.toName
                      : activeConn.fromStartupName || activeConn.fromName}
                  </p>
                  <p className="text-xs text-slate-500 capitalize">
                    {activeConn.type.replace('_', ' ')} · {activeConn.status}
                  </p>
                </div>

                <div className="flex-1 overflow-y-auto py-3 space-y-2.5">
                  {messages.length === 0 ? (
                    <div className="p-3 rounded-xl bg-slate-50 text-xs text-slate-600">
                      {activeConn.message}
                    </div>
                  ) : (
                    messages.map((m) => {
                      const mine = m.senderId === user.id;
                      return (
                        <div
                          key={m.id}
                          className={`p-3 rounded-2xl text-sm max-w-[85%] ${
                            mine
                              ? 'bg-teal-700 text-white ml-auto'
                              : 'bg-slate-100 text-slate-800 mr-auto'
                          }`}
                        >
                          <p className="text-[11px] opacity-75 mb-0.5">{m.senderName}</p>
                          <p>{m.text}</p>
                        </div>
                      );
                    })
                  )}
                </div>

                {activeConn.status === 'accepted' ? (
                  <form onSubmit={handleSendMessage} className="flex gap-2 pt-2 border-t border-slate-100">
                    <input
                      type="text"
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      placeholder="Write a message..."
                      className="flex-1 min-h-[42px] px-3.5 rounded-xl border border-slate-200 text-sm"
                    />
                    <button
                      type="submit"
                      disabled={!draft.trim()}
                      className="min-w-[42px] min-h-[42px] rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white flex items-center justify-center cursor-pointer"
                      aria-label="Send"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </form>
                ) : (
                  <p className="text-xs text-slate-400 text-center pt-2">
                    Messaging opens once the request is accepted.
                  </p>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
