import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  MessageSquare,
  Search,
  RefreshCw,
  Send,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  Users,
  X,
  Lock,
  Sparkles,
  LogOut,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  ChatMember,
  ChatMessage,
  ChatSpace,
  GOOGLE_CHAT_CONSOLE_URL,
  GOOGLE_CHAT_PROJECT_ID,
  GoogleChatApiError,
  GoogleChatErrorKind,
  PREVIEW_CHAT_MESSAGES,
  PREVIEW_CHAT_SPACES,
  formatChatTimestamp,
  formatSpaceTypeLabel,
  isConsumerGmailEmail,
  listChatSpaces,
  listSpaceMembers,
  listSpaceMessages,
  sendSpaceMessage,
} from '../lib/googleChat';

interface GoogleChatTabProps {
  activeRoundId: number;
  totalUtcMinted: number;
  totalContributorsCount: number;
  activeStakesCount: number;
}

type WorkspaceMode = 'live' | 'preview';
type SpaceFilter = 'all' | 'spaces' | 'dms';

interface PendingSendConfirmation {
  spaceName: string;
  spaceDisplayName: string;
  messageText: string;
  mode: WorkspaceMode;
}

export const GoogleChatTab: React.FC<GoogleChatTabProps> = ({
  activeRoundId,
  totalUtcMinted,
  totalContributorsCount,
  activeStakesCount,
}) => {
  const { firebaseUser, chatAccessToken, chatAuthError, connectChat, disconnectChat } = useAuth();

  const [mode, setMode] = useState<WorkspaceMode>(chatAccessToken ? 'live' : 'preview');
  const [showChecklist, setShowChecklist] = useState<boolean>(!chatAccessToken);
  const [isConnecting, setIsConnecting] = useState(false);

  // Live Google Chat API state
  const [liveSpaces, setLiveSpaces] = useState<ChatSpace[]>([]);
  const [liveMessagesBySpace, setLiveMessagesBySpace] = useState<Record<string, ChatMessage[]>>({});
  const [liveMembersBySpace, setLiveMembersBySpace] = useState<Record<string, ChatMember[]>>({});
  const [spacesLoading, setSpacesLoading] = useState(false);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [liveError, setLiveError] = useState<{ kind: GoogleChatErrorKind; message: string } | null>(
    null
  );
  const [consoleConfiguredVerified, setConsoleConfiguredVerified] = useState(false);

  // Interactive Preview local state
  const [previewSpaces] = useState<ChatSpace[]>(PREVIEW_CHAT_SPACES);
  const [previewMessagesBySpace, setPreviewMessagesBySpace] =
    useState<Record<string, ChatMessage[]>>(PREVIEW_CHAT_MESSAGES);

  // Shared UI state
  const [selectedSpaceName, setSelectedSpaceName] = useState<string>(
    PREVIEW_CHAT_SPACES[0]?.name || ''
  );
  const [spaceQuery, setSpaceQuery] = useState('');
  const [spaceFilter, setSpaceFilter] = useState<SpaceFilter>('all');
  const [draftMessage, setDraftMessage] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [sendFeedback, setSendFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [pendingConfirmation, setPendingConfirmation] = useState<PendingSendConfirmation | null>(
    null
  );

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const isConsumerAccount = isConsumerGmailEmail(firebaseUser?.email);

  const loadLiveSpaces = useCallback(
    async (tokenOverride?: string) => {
      const token = tokenOverride || chatAccessToken;
      if (!token) return;

      setSpacesLoading(true);
      setLiveError(null);
      try {
        const fetched = await listChatSpaces(token);
        setLiveSpaces(fetched);
        setConsoleConfiguredVerified(true);
        setShowChecklist(false);
        if (fetched.length > 0) {
          setSelectedSpaceName((prev) =>
            fetched.some((s) => s.name === prev) ? prev : fetched[0].name
          );
        }
      } catch (err) {
        if (err instanceof GoogleChatApiError) {
          setLiveError({ kind: err.kind, message: err.message });
          if (err.kind === 'token_expired') {
            disconnectChat();
          }
          if (err.kind === 'chat_app_not_configured' || err.kind === 'workspace_required') {
            setShowChecklist(true);
          }
        } else {
          setLiveError({
            kind: 'api_error',
            message: err instanceof Error ? err.message : 'Unable to load Google Chat spaces.',
          });
        }
      } finally {
        setSpacesLoading(false);
      }
    },
    [chatAccessToken, disconnectChat]
  );

  const loadSpaceThread = useCallback(
    async (spaceName: string) => {
      if (mode !== 'live' || !chatAccessToken || !spaceName) return;
      setMessagesLoading(true);
      try {
        const [msgs, members] = await Promise.all([
          listSpaceMessages(chatAccessToken, spaceName),
          listSpaceMembers(chatAccessToken, spaceName).catch(() => [] as ChatMember[]),
        ]);
        setLiveMessagesBySpace((prev) => ({ ...prev, [spaceName]: msgs }));
        setLiveMembersBySpace((prev) => ({ ...prev, [spaceName]: members }));
      } catch (err) {
        if (err instanceof GoogleChatApiError) {
          setLiveError({ kind: err.kind, message: err.message });
          if (err.kind === 'token_expired') {
            disconnectChat();
          }
        } else {
          setLiveError({
            kind: 'api_error',
            message: err instanceof Error ? err.message : 'Unable to load messages for this space.',
          });
        }
      } finally {
        setMessagesLoading(false);
      }
    },
    [mode, chatAccessToken, disconnectChat]
  );

  // Load spaces automatically when live mode has a token
  useEffect(() => {
    if (mode === 'live' && chatAccessToken) {
      void loadLiveSpaces(chatAccessToken);
    }
  }, [mode, chatAccessToken, loadLiveSpaces]);

  // Load selected space messages when switching spaces in live mode
  useEffect(() => {
    if (mode === 'live' && chatAccessToken && selectedSpaceName) {
      void loadSpaceThread(selectedSpaceName);
    }
  }, [mode, chatAccessToken, selectedSpaceName, loadSpaceThread]);

  // Ensure valid selected space when switching modes
  useEffect(() => {
    const activeList = mode === 'live' ? liveSpaces : previewSpaces;
    if (activeList.length > 0 && !activeList.some((s) => s.name === selectedSpaceName)) {
      setSelectedSpaceName(activeList[0].name);
    }
  }, [mode, liveSpaces, previewSpaces, selectedSpaceName]);

  const handleGoogleChatSignIn = async () => {
    setIsConnecting(true);
    setLiveError(null);
    setSendFeedback(null);
    const token = await connectChat();
    setIsConnecting(false);
    if (token) {
      setMode('live');
      await loadLiveSpaces(token);
    }
  };

  const activeSpaces = mode === 'live' ? liveSpaces : previewSpaces;

  const filteredSpaces = useMemo(() => {
    const q = spaceQuery.trim().toLowerCase();
    return activeSpaces.filter((space) => {
      const matchesQuery =
        !q ||
        space.displayName.toLowerCase().includes(q) ||
        space.name.toLowerCase().includes(q);
      const matchesFilter =
        spaceFilter === 'all' ||
        (spaceFilter === 'dms' && space.spaceType === 'DIRECT_MESSAGE') ||
        (spaceFilter === 'spaces' && space.spaceType !== 'DIRECT_MESSAGE');
      return matchesQuery && matchesFilter;
    });
  }, [activeSpaces, spaceQuery, spaceFilter]);

  const selectedSpace = useMemo(
    () => activeSpaces.find((s) => s.name === selectedSpaceName) || null,
    [activeSpaces, selectedSpaceName]
  );

  const activeMessages = useMemo(() => {
    if (!selectedSpace) return [];
    return mode === 'live'
      ? liveMessagesBySpace[selectedSpace.name] || []
      : previewMessagesBySpace[selectedSpace.name] || [];
  }, [mode, selectedSpace, liveMessagesBySpace, previewMessagesBySpace]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [activeMessages.length, selectedSpaceName]);

  const selectedMemberCount = useMemo(() => {
    if (!selectedSpace) return 0;
    if (mode === 'live') {
      const liveList = liveMembersBySpace[selectedSpace.name];
      if (liveList && liveList.length > 0) return liveList.length;
    }
    return selectedSpace.membershipCount?.joinedDirectHumanUserCount ?? 0;
  }, [mode, selectedSpace, liveMembersBySpace]);

  const applyCovenantTemplate = (kind: 'round' | 'treasury' | 'staking') => {
    if (kind === 'round') {
      setDraftMessage(
        `Covenant Update — Federated Round #${activeRoundId} is active with ${totalContributorsCount} verified contributors and Byzantine median protection (±20%).`
      );
    } else if (kind === 'treasury') {
      setDraftMessage(
        `Protocol Snapshot — ${totalUtcMinted.toLocaleString()} UTC minted across genesis rounds, streaming channels, and active FL validation.`
      );
    } else {
      setDraftMessage(
        `Staking Vault Update — ${activeStakesCount} active lock positions securing governance weight and FL reward multipliers.`
      );
    }
  };

  const handleRequestSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSpace || !draftMessage.trim() || isSending) return;
    if (mode === 'live' && !chatAccessToken) {
      setSendFeedback({
        type: 'error',
        text: 'Please sign in with Google to authorize sending messages.',
      });
      return;
    }
    setPendingConfirmation({
      spaceName: selectedSpace.name,
      spaceDisplayName: selectedSpace.displayName,
      messageText: draftMessage.trim(),
      mode,
    });
  };

  const handleConfirmSend = async () => {
    if (!pendingConfirmation) return;
    const { spaceName, spaceDisplayName, messageText, mode: sendMode } = pendingConfirmation;

    setIsSending(true);
    setSendFeedback(null);

    try {
      if (sendMode === 'live') {
        if (!chatAccessToken) {
          throw new Error('Google Chat authorization expired. Please sign in again.');
        }
        const created = await sendSpaceMessage(chatAccessToken, spaceName, messageText);
        setLiveMessagesBySpace((prev) => ({
          ...prev,
          [spaceName]: [...(prev[spaceName] || []), created],
        }));
      } else {
        const previewMsg: ChatMessage = {
          name: `${spaceName}/messages/preview-${Date.now()}`,
          sender: {
            displayName:
              firebaseUser?.displayName ||
              firebaseUser?.email?.split('@')[0] ||
              'You (Preview)',
            type: 'HUMAN',
          },
          createTime: new Date().toISOString(),
          text: messageText,
        };
        setPreviewMessagesBySpace((prev) => ({
          ...prev,
          [spaceName]: [...(prev[spaceName] || []), previewMsg],
        }));
      }

      setDraftMessage('');
      setPendingConfirmation(null);
      setSendFeedback({
        type: 'success',
        text:
          sendMode === 'live'
            ? `Message posted to ${spaceDisplayName}.`
            : `Preview update added to ${spaceDisplayName}.`,
      });
    } catch (err) {
      setPendingConfirmation(null);
      if (err instanceof GoogleChatApiError) {
        setLiveError({ kind: err.kind, message: err.message });
        if (err.kind === 'token_expired') {
          disconnectChat();
        }
        setSendFeedback({ type: 'error', text: err.message });
      } else {
        setSendFeedback({
          type: 'error',
          text: err instanceof Error ? err.message : 'Unable to send Google Chat message.',
        });
      }
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Workspace Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-5 border-b border-slate-800/80">
        <div>
          <h2 className="font-cinzel text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Google Chat Workspace Bridge
          </h2>
          <p className="text-sm text-slate-400 mt-1 max-w-2xl">
            Browse team spaces, read message threads, and publish Federated Learning updates directly to Google Chat with confirmation before every send.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {/* Segmented Mode Control */}
          <div
            className="inline-flex items-center p-1 rounded-lg bg-[#0d121f] border border-slate-800"
            role="group"
            aria-label="Google Chat Workspace Mode"
          >
            <button
              type="button"
              onClick={() => setMode('live')}
              className={`px-3.5 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'live'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              Live Workspace
            </button>
            <button
              type="button"
              onClick={() => setMode('preview')}
              className={`px-3.5 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'preview'
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              Interactive Preview
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowChecklist((prev) => !prev)}
            className="px-4 py-2 rounded-lg text-xs font-medium bg-[#0d121f] hover:bg-slate-800/80 text-slate-200 border border-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {showChecklist ? 'Hide Setup Checklist' : 'Setup Checklist'}
          </button>

          {chatAccessToken && (
            <button
              type="button"
              onClick={disconnectChat}
              className="px-4 py-2 rounded-lg text-xs font-medium bg-[#0d121f] hover:bg-slate-800/80 text-slate-300 border border-slate-800 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              title="Clear Google Chat session token"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Disconnect Chat</span>
            </button>
          )}
        </div>
      </div>

      {/* Guided Setup Checklist & Authentication Panel */}
      {(showChecklist || (mode === 'live' && !chatAccessToken) || liveError) && (
        <section
          aria-label="Google Chat Readiness Checklist"
          className="rounded-xl bg-[#0d121f] border border-slate-800 p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-5">
            <div className="space-y-1.5 max-w-2xl">
              <h3 className="text-base font-semibold text-white">
                Workspace Connection &amp; Readiness Checklist
              </h3>
              <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                Google Chat user sign-in requires a Business or Enterprise Google Workspace account and a one-time Chat app configuration in Google Cloud Console. Access tokens are kept strictly in memory for your active session.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              {/* Official Google Sign-In Button Pattern */}
              <button
                type="button"
                onClick={handleGoogleChatSignIn}
                disabled={isConnecting}
                className="inline-flex items-center gap-3 px-4 py-2.5 rounded-lg bg-white hover:bg-slate-100 text-[#1f1f1f] font-medium text-sm border border-slate-300 shadow-sm transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <span className="w-4 h-4 shrink-0" aria-hidden="true">
                  <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" className="w-4 h-4 block">
                    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                  </svg>
                </span>
                <span>
                  {isConnecting
                    ? 'Connecting Google Chat...'
                    : chatAccessToken
                      ? 'Re-authorize Google Chat'
                      : 'Sign in with Google'}
                </span>
              </button>

              {mode === 'live' && (
                <button
                  type="button"
                  onClick={() => setMode('preview')}
                  className="px-4 py-2.5 rounded-lg text-xs font-medium bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Explore Interactive Preview
                </button>
              )}
            </div>
          </div>

          {/* 3-Step Horizontal Checklist Grid (No nested cards, hairline dividers only) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-slate-800/80">
            {/* Step 1 */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-medium text-emerald-400">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>01. Google Chat Access Configured</span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Chat permissions are registered for project <span className="font-mono text-slate-300">{GOOGLE_CHAT_PROJECT_ID}</span>.{' '}
                {chatAccessToken ? 'Session token is active in memory.' : 'Click Sign in with Google to authorize your session.'}
              </p>
            </div>

            {/* Step 2 */}
            <div className="space-y-1.5">
              <div
                className={`flex items-center gap-2 text-xs font-medium ${
                  isConsumerAccount
                    ? 'text-amber-400'
                    : firebaseUser?.email
                      ? 'text-emerald-400'
                      : 'text-slate-300'
                }`}
              >
                {isConsumerAccount ? (
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                )}
                <span>02. Google Workspace Account</span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                {isConsumerAccount ? (
                  <>
                    Signed in as <span className="font-mono text-slate-200">{firebaseUser?.email}</span>. Consumer <span className="font-mono">@gmail.com</span> accounts are not supported by Google Chat API; use a Workspace domain account or Interactive Preview.
                  </>
                ) : firebaseUser?.email ? (
                  <>
                    Signed in as <span className="font-mono text-slate-200">{firebaseUser.email}</span>. Ensure Google Chat is enabled by your Workspace administrator.
                  </>
                ) : (
                  'Requires a Business or Enterprise Google Workspace email address (consumer @gmail.com is unsupported).'
                )}
              </p>
            </div>

            {/* Step 3 */}
            <div className="space-y-1.5">
              <div
                className={`flex items-center gap-2 text-xs font-medium ${
                  liveError?.kind === 'chat_app_not_configured'
                    ? 'text-amber-400'
                    : consoleConfiguredVerified
                      ? 'text-emerald-400'
                      : 'text-slate-300'
                }`}
              >
                {liveError?.kind === 'chat_app_not_configured' ? (
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                )}
                <span>03. Cloud Console Chat App Setup</span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                One-time step: set App Name, Avatar URL, and Description in Google Cloud Console.{' '}
                <a
                  href={GOOGLE_CHAT_CONSOLE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-amber-300 hover:text-amber-200 inline-flex items-center gap-1 underline underline-offset-2"
                >
                  <span>Configure Chat App</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </p>
            </div>
          </div>

          {(chatAuthError || liveError) && (
            <div className="pt-4 border-t border-slate-800/80 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-start gap-2.5 text-xs text-amber-200">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-medium text-amber-300">
                    {liveError?.kind === 'chat_app_not_configured'
                      ? 'HTTP 404 — Google Chat App Configuration Needed'
                      : liveError?.kind === 'workspace_required'
                        ? 'Google Workspace Account Required'
                        : 'Google Chat Notice'}
                  </p>
                  <p className="text-slate-300">{liveError?.message || chatAuthError}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={GOOGLE_CHAT_CONSOLE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-100 inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <span>Open Chat Console</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
                {mode === 'live' && (
                  <button
                    type="button"
                    onClick={() => setMode('preview')}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium bg-amber-500 hover:bg-amber-400 text-slate-950 whitespace-nowrap cursor-pointer"
                  >
                    Use Preview Mode
                  </button>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Two-Column Google Chat Workspace Split */}
      <div className="rounded-xl bg-[#0d121f] border border-slate-800 overflow-hidden grid grid-cols-1 lg:grid-cols-[280px_1fr] min-h-[560px]">
        {/* Left Spaces Sidebar */}
        <aside
          aria-label="Google Chat Spaces"
          className="border-b lg:border-b-0 lg:border-r border-slate-800 flex flex-col bg-[#090d16]/70"
        >
          <div className="p-4 space-y-3 border-b border-slate-800/80">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-200">
                {mode === 'live' ? 'Workspace Spaces' : 'Preview Spaces'}
              </span>
              <span className="text-xs font-mono tabular-nums text-slate-400">
                {filteredSpaces.length} total
              </span>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={spaceQuery}
                onChange={(e) => setSpaceQuery(e.target.value)}
                placeholder="Filter spaces..."
                aria-label="Filter Google Chat spaces"
                className="w-full pl-8 pr-3 py-2 rounded-lg bg-[#07090e] border border-slate-800 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500/60"
              />
            </div>

            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#07090e] border border-slate-800/80">
              {(['all', 'spaces', 'dms'] as const).map((filterKey) => (
                <button
                  key={filterKey}
                  type="button"
                  onClick={() => setSpaceFilter(filterKey)}
                  className={`flex-1 px-2 py-1.5 rounded text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    spaceFilter === filterKey
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {filterKey === 'all' ? 'All' : filterKey === 'spaces' ? 'Spaces' : 'DMs'}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-800/60">
            {mode === 'live' && !chatAccessToken ? (
              <div className="p-5 text-center space-y-3">
                <Lock className="w-5 h-5 text-slate-500 mx-auto" />
                <p className="text-xs text-slate-400 leading-relaxed">
                  Authorize Google Chat above to list your live Workspace spaces, or switch to Interactive Preview.
                </p>
              </div>
            ) : spacesLoading ? (
              <div className="p-4 space-y-3" aria-busy="true">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="space-y-1.5 animate-pulse">
                    <div className="h-3.5 bg-slate-800 rounded w-3/4" />
                    <div className="h-2.5 bg-slate-800/70 rounded w-1/2" />
                  </div>
                ))}
              </div>
            ) : filteredSpaces.length === 0 ? (
              <div className="p-5 text-center space-y-2">
                <p className="text-xs text-slate-400">
                  {spaceQuery
                    ? 'No spaces match your search.'
                    : 'No Google Chat spaces found for this account.'}
                </p>
                {spaceQuery && (
                  <button
                    type="button"
                    onClick={() => setSpaceQuery('')}
                    className="text-xs text-amber-300 hover:text-amber-200 cursor-pointer"
                  >
                    Clear search
                  </button>
                )}
              </div>
            ) : (
              filteredSpaces.map((space) => {
                const isSelected = space.name === selectedSpaceName;
                const memberCount =
                  space.membershipCount?.joinedDirectHumanUserCount ??
                  liveMembersBySpace[space.name]?.length ??
                  0;
                return (
                  <button
                    key={space.name}
                    type="button"
                    onClick={() => {
                      setSelectedSpaceName(space.name);
                      setSendFeedback(null);
                    }}
                    className={`w-full text-left px-4 py-3 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-500/10 text-white'
                        : 'text-slate-300 hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="text-sm font-medium truncate">{space.displayName}</div>
                    <div className="flex items-center gap-1.5 text-xs text-slate-400 mt-0.5 tabular-nums">
                      <span>{formatSpaceTypeLabel(space.spaceType)}</span>
                      {memberCount > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{memberCount} members</span>
                        </>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Right Conversation Thread & Composer */}
        <div className="flex flex-col min-h-[560px]">
          {/* Active Space Header */}
          <div className="px-5 py-4 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
            {selectedSpace ? (
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <MessageSquare className="w-4 h-4 text-emerald-400 shrink-0" />
                  <h3 className="text-base font-semibold text-white">
                    {selectedSpace.displayName}
                  </h3>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5 tabular-nums">
                  <span>{formatSpaceTypeLabel(selectedSpace.spaceType)}</span>
                  {selectedMemberCount > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3 h-3" />
                        {selectedMemberCount} members
                      </span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-slate-500">{selectedSpace.name}</span>
                  <span aria-hidden="true">·</span>
                  <span className={mode === 'live' ? 'text-emerald-400' : 'text-amber-300'}>
                    {mode === 'live' ? 'Live Workspace' : 'Interactive Preview'}
                  </span>
                </div>
              </div>
            ) : (
              <div className="text-sm text-slate-400">Select a space to view messages</div>
            )}

            {mode === 'live' && chatAccessToken && selectedSpace && (
              <button
                type="button"
                onClick={() => void loadSpaceThread(selectedSpace.name)}
                disabled={messagesLoading}
                className="px-3.5 py-2 rounded-lg text-xs font-medium bg-[#07090e] hover:bg-slate-800 text-slate-200 border border-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${messagesLoading ? 'animate-spin' : ''}`} />
                <span>Refresh Thread</span>
              </button>
            )}
          </div>

          {/* Messages Stream */}
          <div className="flex-1 overflow-y-auto px-5 py-4 divide-y divide-slate-800/60 max-h-[400px]">
            {!selectedSpace ? (
              <div className="h-full flex items-center justify-center py-16 text-xs text-slate-500">
                Choose a space from the left sidebar to read messages.
              </div>
            ) : messagesLoading ? (
              <div className="space-y-4 py-4" aria-busy="true">
                {[1, 2, 3].map((row) => (
                  <div key={row} className="space-y-2 animate-pulse">
                    <div className="h-3 bg-slate-800 rounded w-1/4" />
                    <div className="h-4 bg-slate-800/70 rounded w-5/6" />
                  </div>
                ))}
              </div>
            ) : activeMessages.length === 0 ? (
              <div className="py-16 text-center space-y-2">
                <p className="text-sm text-slate-300 font-medium">No messages in this space yet</p>
                <p className="text-xs text-slate-500">
                  Compose an update below or pick a Covenant telemetry template to start the thread.
                </p>
              </div>
            ) : (
              activeMessages.map((msg) => {
                const senderLabel =
                  msg.sender?.displayName ||
                  (msg.sender?.type === 'BOT' ? 'Covenant App' : 'Workspace Member');
                return (
                  <article key={msg.name} className="py-3.5 first:pt-0 last:pb-0 space-y-1">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-slate-100">{senderLabel}</span>
                      <time className="text-xs font-mono tabular-nums text-slate-500 shrink-0">
                        {formatChatTimestamp(msg.createTime)}
                      </time>
                    </div>
                    <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-wrap break-words">
                      {msg.text || msg.formattedText || '(Attachment or card message)'}
                    </p>
                  </article>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Composer Footer */}
          <form
            onSubmit={handleRequestSend}
            className="p-4 sm:p-5 border-t border-slate-800/80 bg-[#090d16]/70 space-y-3"
          >
            {/* Quick Covenant Snapshot Templates */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-400 mr-1">Insert Covenant update:</span>
              <button
                type="button"
                onClick={() => applyCovenantTemplate('round')}
                className="px-3 py-1.5 rounded-md text-xs font-medium bg-[#07090e] hover:bg-slate-800 text-slate-300 border border-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Sparkles className="w-3 h-3 text-emerald-400" />
                <span>Round #{activeRoundId} Summary</span>
              </button>
              <button
                type="button"
                onClick={() => applyCovenantTemplate('treasury')}
                className="px-3 py-1.5 rounded-md text-xs font-medium bg-[#07090e] hover:bg-slate-800 text-slate-300 border border-slate-800 whitespace-nowrap cursor-pointer"
              >
                UTC Minted Snapshot
              </button>
              <button
                type="button"
                onClick={() => applyCovenantTemplate('staking')}
                className="px-3 py-1.5 rounded-md text-xs font-medium bg-[#07090e] hover:bg-slate-800 text-slate-300 border border-slate-800 whitespace-nowrap cursor-pointer"
              >
                Staking Vault Status
              </button>
            </div>

            {sendFeedback && (
              <div
                role="status"
                className={`text-xs px-3 py-2 rounded-lg border flex items-center justify-between gap-2 ${
                  sendFeedback.type === 'success'
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                    : 'bg-red-500/10 border-red-500/30 text-red-300'
                }`}
              >
                <span>{sendFeedback.text}</span>
                <button
                  type="button"
                  onClick={() => setSendFeedback(null)}
                  className="text-current opacity-70 hover:opacity-100 cursor-pointer"
                  aria-label="Dismiss notification"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3">
              <textarea
                rows={2}
                value={draftMessage}
                onChange={(e) => setDraftMessage(e.target.value)}
                disabled={!selectedSpace || (mode === 'live' && !chatAccessToken)}
                placeholder={
                  mode === 'live' && !chatAccessToken
                    ? 'Sign in with Google above to post updates to Live Google Chat...'
                    : selectedSpace
                      ? `Write an update for ${selectedSpace.displayName}...`
                      : 'Select a space first...'
                }
                aria-label="Message text"
                className="flex-1 rounded-lg bg-[#07090e] border border-slate-800 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500/60 resize-none disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={
                  !selectedSpace ||
                  !draftMessage.trim() ||
                  isSending ||
                  (mode === 'live' && !chatAccessToken)
                }
                className="px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-semibold text-sm transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer self-end sm:self-stretch"
              >
                <Send className="w-4 h-4" />
                <span>Send Update</span>
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Explicit Confirmation Dialog before posting to Google Chat */}
      {pendingConfirmation && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="chat-confirm-title"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="max-w-lg w-full rounded-xl bg-[#0d121f] border border-slate-700 p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 id="chat-confirm-title" className="text-base font-semibold text-white">
                  Send message to {pendingConfirmation.spaceDisplayName}?
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  {pendingConfirmation.mode === 'live'
                    ? 'This will post directly to your Google Chat space on your behalf.'
                    : 'Preview mode is active. This will append the update locally without calling Google Chat.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPendingConfirmation(null)}
                className="text-slate-400 hover:text-white p-1 cursor-pointer"
                aria-label="Close confirmation dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-lg bg-[#07090e] border border-slate-800 p-3.5 space-y-1.5">
              <div className="text-xs font-mono text-slate-400">
                Destination: <span className="text-slate-200">{pendingConfirmation.spaceName}</span>
              </div>
              <p className="text-sm text-slate-100 whitespace-pre-wrap break-words leading-relaxed">
                {pendingConfirmation.messageText}
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={isSending}
                onClick={() => setPendingConfirmation(null)}
                className="px-4 py-2 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors whitespace-nowrap cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSending}
                onClick={() => void handleConfirmSend()}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isSending ? 'Sending...' : 'Confirm & Send'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
