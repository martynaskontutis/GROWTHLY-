import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Loader2,
  MessageSquare,
  Plus,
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
import { buildLocalPartnerMatches } from '../lib/localStrategyEngine.ts';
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
  const [composeTargetId, setComposeTargetId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');

  const [loading, setLoading] = useState(true);
  const [matching, setMatching] = useState(false);
  const [connectingId, setConnectingId] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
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
        const filtered = publicList.filter(
          (s) => s.id !== startup.id && s.ownerId !== user.id
        );
        setCandidates(filtered);
        // Immediately suggest complementary startups per strategic evaluation
        if (filtered.length > 0) {
          setMatches(buildLocalPartnerMatches(startup, filtered));
        }
        setConnections(myConns);
        const firstAccepted = myConns.find((c) => c.status === 'accepted') || myConns[0];
        if (firstAccepted) {
          setActiveConnId(firstAccepted.id);
        } else if (filtered.length > 0) {
          setComposeTargetId(filtered[0].id);
        }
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
  }, [user.id, startup]);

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

  const sortedCandidates = useMemo(() => {
    return [...candidates].sort((a, b) => {
      const aHas = matchMap.has(a.id) ? 1 : 0;
      const bHas = matchMap.has(b.id) ? 1 : 0;
      return bHas - aHas;
    });
  }, [candidates, matchMap]);

  const unconnectedCandidates = useMemo(() => {
    const connectedIds = new Set(
      connections.flatMap((c) => [c.toStartupId, c.fromStartupId]).filter(Boolean)
    );
    return sortedCandidates.filter((c) => !connectedIds.has(c.id));
  }, [sortedCandidates, connections]);

  const activeConn = connections.find((c) => c.id === activeConnId) || null;
  const composeTarget = useMemo(() => {
    if (activeConn) return null;
    if (composeTargetId) {
      return candidates.find((c) => c.id === composeTargetId) || candidates[0] || null;
    }
    return unconnectedCandidates[0] || candidates[0] || null;
  }, [activeConn, composeTargetId, candidates, unconnectedCandidates]);

  async function handleRunPartnerMatch() {
    if (candidates.length === 0) return;
    setMatching(true);
    setError('');
    try {
      const { matches: aiMatches } = await aiApi.matchPartners(startup, candidates);
      setMatches(aiMatches);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not refresh partner ideas.');
    } finally {
      setMatching(false);
    }
  }

  function scheduleDemoPartnerReply(connId: string, partnerName: string, partnerStartupName: string) {
    setTimeout(() => {
      const demoPartnerUser: UserAccount = {
        id: `demo-reply-${connId}`,
        email: 'partner@growthly.local',
        name: `${partnerName} (${partnerStartupName})`,
        role: 'builder',
        notificationsEnabled: false,
        notificationTime: '09:00',
        watchlistStartupIds: [],
        shortlistedFunderIds: [],
        createdAt: new Date().toISOString(),
      };
      sendConnectionMessage(
        connId,
        demoPartnerUser,
        `Thanks for reaching out! ${startup.name} looks like a great complementary fit with ${partnerStartupName}. Happy to test a quick €0 cross-promotion or intro swap this week — what works best for you?`
      ).catch(() => {
        // Non-fatal
      });
    }, 650);
  }

  async function handleConnect(target: StartupProfile, customMessage?: string) {
    setConnectingId(target.id);
    setError('');
    try {
      const existing = connections.find(
        (c) => c.toStartupId === target.id || c.fromStartupId === target.id
      );
      if (existing) {
        setActiveConnId(existing.id);
        setComposeTargetId(null);
        setSubTab('messages');
        if (customMessage && existing.status === 'accepted') {
          await sendConnectionMessage(existing.id, user, customMessage);
        }
        return;
      }

      const introText =
        customMessage?.trim() ||
        `Hey ${target.ownerName.split(' ')[0]}! I’m building ${startup.name} for ${startup.targetMarketName}. Would love to swap intros or run a zero-cost cross-promotion with ${target.name}.`;

      const conn = await createConnectionRequest({
        fromUser: user,
        fromStartup: startup,
        toUserId: target.ownerId,
        toName: target.ownerName,
        toStartupId: target.id,
        toStartupName: target.name,
        type: 'partner_request',
        message: introText,
        isDemoTarget: Boolean(target.isDemo),
      });
      setConnections((prev) => [conn, ...prev]);
      setActiveConnId(conn.id);
      setComposeTargetId(null);
      setSubTab('messages');
      if (target.isDemo && conn.status === 'accepted') {
        scheduleDemoPartnerReply(conn.id, target.ownerName.split(' ')[0], target.name);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start conversation.');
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
    const text = draft.trim();
    if (!text || sending) return;

    // If starting a fresh conversation directly from the Messages composer
    if (!activeConn && composeTarget) {
      setDraft('');
      await handleConnect(composeTarget, text);
      return;
    }

    if (!activeConn) return;

    setSending(true);
    setDraft('');
    setError('');
    try {
      await sendConnectionMessage(activeConn.id, user, text);
    } catch (err) {
      setDraft(text);
      setError(err instanceof Error ? err.message : 'Could not send message.');
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-xs text-[var(--fg-muted)] tracking-tight uppercase">
            + COMPLEMENTARY PARTNERS & CHAT
          </p>
          <h1 className="text-3xl font-extrabold tracking-tight mt-1">Partners & chat</h1>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setSubTab('partners')}
            className={`min-h-[40px] px-4 py-2 rounded-full text-xs font-bold cursor-pointer ${
              subTab === 'partners'
                ? 'bg-[var(--lime)] text-[#050505]'
                : 'bg-[var(--surface)] border border-[var(--border)] text-[var(--fg-muted)]'
            }`}
          >
            Partners ({sortedCandidates.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('messages')}
            className={`min-h-[40px] px-4 py-2 rounded-full text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 ${
              subTab === 'messages'
                ? 'bg-[var(--lime)] text-[#050505]'
                : 'bg-[var(--surface)] border border-[var(--border)] text-[var(--fg-muted)]'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            Messages ({connections.length})
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-[var(--red-tint)] border border-[var(--red-border)] px-4 py-3 text-sm text-[var(--red-text)]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-sm text-[var(--fg-muted)] flex items-center justify-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-[var(--lime)]" />
          Loading...
        </div>
      ) : subTab === 'partners' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[var(--fg-muted)]">
              Non-competing startups with overlapping audiences for €0 co-marketing & intro swaps.
            </p>
            <button
              type="button"
              disabled={matching}
              onClick={handleRunPartnerMatch}
              className="min-h-[40px] px-4 py-2 rounded-xl border border-[var(--lime-border)] bg-[var(--lime-tint)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {matching ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5 text-[var(--lime-text)]" />
              )}
              Refresh partner ideas
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {sortedCandidates.map((cand) => {
              const m = getMarketById(cand.targetMarketId);
              const aiMatch = matchMap.get(cand.id);
              const existingConn = connections.find(
                (c) => c.toStartupId === cand.id || c.fromStartupId === cand.id
              );
              return (
                <div
                  key={cand.id}
                  className="surface-panel rounded-[22px] p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <p className="text-xs text-[var(--fg-muted)]">
                      {m.flag} {m.name} · {cand.industry} · {cand.customersWon} customers
                      {cand.isDemo ? ' · Demo Data' : ''}
                    </p>
                    <h3 className="text-base font-bold">{cand.name}</h3>
                    <p className="text-xs text-[var(--fg-muted)] leading-relaxed">
                      {cand.ideaDescription}
                    </p>
                    {aiMatch && (
                      <div className="p-3 rounded-xl bg-[var(--lime-tint)] border border-[var(--lime-border)] text-xs space-y-1">
                        <p className="font-bold text-[var(--lime-text)]">
                          Complementary fit · {aiMatch.collaborationType}
                        </p>
                        <p className="text-[var(--fg-muted)]">{aiMatch.matchReason}</p>
                        <p>
                          <strong className="text-[var(--fg)]">First step:</strong>{' '}
                          {aiMatch.suggestedFirstStep}
                        </p>
                      </div>
                    )}
                  </div>

                  {existingConn ? (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveConnId(existingConn.id);
                        setComposeTargetId(null);
                        setSubTab('messages');
                      }}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-[var(--inv-bg)] text-[var(--inv-fg)] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      Open chat
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={connectingId === cand.id}
                      onClick={() => handleConnect(cand)}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-[var(--lime)] hover:bg-[var(--lime-hover)] text-[#0A0A0A] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {connectingId === cand.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <UserPlus className="w-3.5 h-3.5" />
                      )}
                      Message & connect
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          {/* Left sidebar: Existing threads + Quick-start new message list */}
          <div className="md:col-span-5 surface-panel rounded-[22px] p-3.5 space-y-3 max-h-[520px] overflow-y-auto">
            {connections.length > 0 && (
              <div className="space-y-2">
                <p className="px-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--fg-subtle)]">
                  Active threads
                </p>
                {connections.map((c) => {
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
                          ? 'border-[var(--lime)] bg-[var(--lime-tint)]'
                          : 'border-[var(--border)] hover:bg-[var(--surface-2)]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setActiveConnId(c.id);
                          setComposeTargetId(null);
                        }}
                        className="w-full text-left cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold truncate">{otherName}</span>
                          <span className="text-[11px] text-[var(--fg-muted)] capitalize">
                            {c.status}
                          </span>
                        </div>
                        <p className="text-xs text-[var(--fg-muted)] line-clamp-1 mt-0.5">
                          {c.message}
                        </p>
                      </button>

                      {incomingPending && (
                        <div className="flex gap-2 mt-2">
                          <button
                            type="button"
                            onClick={() => handleRespond(c.id, 'accepted')}
                            className="flex-1 min-h-[34px] rounded-lg bg-[var(--lime)] text-[#0A0A0A] text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" /> Accept
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRespond(c.id, 'declined')}
                            className="flex-1 min-h-[34px] rounded-lg border border-[var(--red-border)] text-[var(--red-text)] text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" /> Decline
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {unconnectedCandidates.length > 0 && (
              <div className="space-y-2 pt-1">
                <p className="px-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--fg-subtle)]">
                  Start a new message
                </p>
                {unconnectedCandidates.map((cand) => {
                  const selected = !activeConn && composeTarget?.id === cand.id;
                  return (
                    <button
                      key={cand.id}
                      type="button"
                      onClick={() => {
                        setActiveConnId(null);
                        setComposeTargetId(cand.id);
                      }}
                      className={`w-full text-left p-3 rounded-xl border transition cursor-pointer flex items-center justify-between gap-2 ${
                        selected
                          ? 'border-[var(--lime)] bg-[var(--lime-tint)]'
                          : 'border-[var(--border)] hover:bg-[var(--surface-2)]'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold truncate">{cand.name}</p>
                        <p className="text-[11px] text-[var(--fg-muted)] truncate">
                          {cand.ownerName} · {cand.industry}
                        </p>
                      </div>
                      <span className="shrink-0 w-7 h-7 rounded-full border border-[var(--border)] flex items-center justify-center text-[var(--lime-text)]">
                        <Plus className="w-3.5 h-3.5" />
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right chat panel — ALWAYS provides a clickable composer */}
          <div className="md:col-span-7 surface-panel rounded-[22px] p-4 flex flex-col h-[520px]">
            {activeConn ? (
              <>
                <div className="pb-3 border-b border-[var(--border)] flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold">
                      {activeConn.fromUserId === user.id
                        ? activeConn.toStartupName || activeConn.toName
                        : activeConn.fromStartupName || activeConn.fromName}
                    </p>
                    <p className="text-xs text-[var(--fg-muted)] capitalize">
                      {activeConn.type.replace('_', ' ')} · {activeConn.status}
                    </p>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto py-3 space-y-2.5">
                  {messages.length === 0 ? (
                    <div className="p-3 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs text-[var(--fg-muted)]">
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
                              ? 'bg-[var(--lime)] text-[#0A0A0A] font-medium ml-auto'
                              : 'bg-[var(--bg)] border border-[var(--border)] mr-auto'
                          }`}
                        >
                          <p className="text-[11px] opacity-70 mb-0.5">{m.senderName}</p>
                          <p>{m.text}</p>
                        </div>
                      );
                    })
                  )}
                </div>

                <form
                  onSubmit={handleSendMessage}
                  className="flex gap-2 pt-3 border-t border-[var(--border)]"
                >
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="Write a message..."
                    className="flex-1 min-h-[44px] px-4 rounded-full border border-[var(--border-strong)] bg-[var(--bg)] text-[var(--fg)] placeholder:text-[var(--fg-subtle)] text-sm focus:border-[var(--lime)] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!draft.trim() || sending}
                    className="min-w-[44px] min-h-[44px] px-4 rounded-full bg-[var(--lime)] hover:bg-[var(--lime-hover)] disabled:opacity-50 text-[#0A0A0A] flex items-center justify-center gap-1.5 text-xs font-bold cursor-pointer"
                    aria-label="Send message"
                  >
                    <Send className="w-4 h-4" />
                    <span className="hidden sm:inline">Send</span>
                  </button>
                </form>
              </>
            ) : composeTarget ? (
              <>
                <div className="pb-3 border-b border-[var(--border)]">
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--lime-text)]">
                    New partner message
                  </p>
                  <p className="text-sm font-bold mt-0.5">
                    {composeTarget.name} · {composeTarget.ownerName}
                  </p>
                  <p className="text-xs text-[var(--fg-muted)] line-clamp-1">
                    {composeTarget.ideaDescription}
                  </p>
                </div>

                <div className="flex-1 flex flex-col justify-center gap-3 py-4">
                  <p className="text-xs text-[var(--fg-muted)]">
                    Write your message below to connect with{' '}
                    <strong className="text-[var(--fg)]">{composeTarget.name}</strong>, or tap a
                    quick starter:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {[
                      `Hey ${composeTarget.ownerName.split(' ')[0]}! Would love to swap intros or run a €0 cross-promotion between ${startup.name} and ${composeTarget.name}.`,
                      `Hi! We share a similar audience in ${startup.targetMarketName}. Want to bundle our offers for our first 100 customers?`,
                    ].map((starter, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setDraft(starter)}
                        className="text-left text-xs px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] hover:border-[var(--lime)] text-[var(--fg-muted)] hover:text-[var(--fg)] transition cursor-pointer"
                      >
                        “{starter}”
                      </button>
                    ))}
                  </div>
                </div>

                <form
                  onSubmit={handleSendMessage}
                  className="flex gap-2 pt-3 border-t border-[var(--border)]"
                >
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={`Write a message to ${composeTarget.name}...`}
                    className="flex-1 min-h-[44px] px-4 rounded-full border border-[var(--border-strong)] bg-[var(--bg)] text-[var(--fg)] placeholder:text-[var(--fg-subtle)] text-sm focus:border-[var(--lime)] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!draft.trim() || Boolean(connectingId)}
                    className="min-w-[44px] min-h-[44px] px-4 rounded-full bg-[var(--lime)] hover:bg-[var(--lime-hover)] disabled:opacity-50 text-[#0A0A0A] flex items-center justify-center gap-1.5 text-xs font-bold cursor-pointer"
                    aria-label="Send message"
                  >
                    <Send className="w-4 h-4" />
                    <span className="hidden sm:inline">Send</span>
                  </button>
                </form>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-xs text-[var(--fg-muted)]">
                No partner startups available yet.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
