import { useCallback, useEffect, useRef, useState } from 'react';
import { Menu, Moon, PanelLeft, Plus, Sun } from 'lucide-react';
import { AuthModal } from './components/AuthModal';
import { ChatMessageItem } from './components/ChatMessageItem';
import { Composer } from './components/Composer';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Sidebar } from './components/Sidebar';
import { SplashScreen } from './components/SplashScreen';
import { VoiceCallOverlay } from './components/VoiceCallOverlay';
import { WelcomeScreen } from './components/WelcomeScreen';
import type {
  AttachmentPayload,
  ChatMessage,
  ChatSession,
  GroundingSource,
  UILanguage,
  UserProfile,
} from './types/chat';
import { deriveChatTitle } from './utils/formatters';
import { UI_STRINGS, type SuggestedPromptItem } from './utils/i18n';
import { speakText, stopSpeaking } from './utils/speech';

const GUEST_CHATS_KEY = 'lumen_guest_chats_v1';
const THEME_KEY = 'lumen_theme';
const LANG_KEY = 'lumen_language';

function readGuestChats(): ChatSession[] {
  try {
    const raw = window.localStorage.getItem(GUEST_CHATS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeGuestChats(chats: ChatSession[]) {
  try {
    window.localStorage.setItem(GUEST_CHATS_KEY, JSON.stringify(chats));
  } catch {
    // Ignore storage quota errors
  }
}

export default function App() {
  const skipSplash =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const [showSplash, setShowSplash] = useState(!skipSplash);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window === 'undefined') return 'light';
    const saved = window.localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  const [language, setLanguage] = useState<UILanguage>(() => {
    if (typeof window === 'undefined') return 'en';
    const saved = window.localStorage.getItem(LANG_KEY);
    if (saved === 'en' || saved === 'hi' || saved === 'hinglish') return saved;
    return 'en';
  });

  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [googleClientId, setGoogleClientId] = useState<string | null>(null);
  const [chats, setChats] = useState<ChatSession[]>(() => readGuestChats());
  const [activeChatId, setActiveChatId] = useState<string | null>(() => {
    const initial = readGuestChats();
    return initial.length > 0 ? initial[0].id : null;
  });

  const [inputValue, setInputValue] = useState('');
  const [attachments, setAttachments] = useState<AttachmentPayload[]>([]);
  const [webSearch, setWebSearch] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isVoiceCallOpen, setIsVoiceCallOpen] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const strings = UI_STRINGS[language];

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    window.localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  useEffect(() => {
    window.localStorage.setItem(LANG_KEY, language);
  }, [language]);

  // Check health/capabilities & current user session on startup
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [healthRes, meRes] = await Promise.all([
          fetch('/api/health'),
          fetch('/api/auth/me'),
        ]);
        if (!active) return;

        if (healthRes.ok) {
          const healthData = (await healthRes.json()) as { googleClientId?: string | null };
          setGoogleClientId(healthData.googleClientId || null);
        }
        if (meRes.ok) {
          const meData = (await meRes.json()) as { user?: UserProfile | null };
          if (meData.user) {
            setUser(meData.user);
          }
        }
      } catch {
        // Offline or server still starting
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Load chats from server when authenticated
  const loadServerChats = useCallback(async () => {
    try {
      const res = await fetch('/api/chats');
      if (!res.ok) return;
      const data = (await res.json()) as { chats?: ChatSession[] };
      if (Array.isArray(data.chats)) {
        setChats(data.chats);
        setActiveChatId(data.chats.length > 0 ? data.chats[0].id : null);
      }
    } catch {
      // Ignore fetch failure
    }
  }, []);

  useEffect(() => {
    if (user) {
      void loadServerChats();
    }
  }, [user, loadServerChats]);

  // Persist guest chats automatically when unauthenticated
  useEffect(() => {
    if (!user) {
      writeGuestChats(chats);
    }
  }, [chats, user]);

  const activeChat = chats.find((c) => c.id === activeChatId) || null;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeChat?.messages.length, isStreaming]);

  const persistChatToServer = useCallback(
    async (chat: ChatSession) => {
      if (!user) return;
      try {
        await fetch(`/api/chats/${encodeURIComponent(chat.id)}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
          },
          body: JSON.stringify(chat),
        });
      } catch {
        // Non-fatal background sync error
      }
    },
    [user]
  );

  const handleNewChat = () => {
    abortControllerRef.current?.abort();
    stopSpeaking();
    setSpeakingMessageId(null);
    setIsStreaming(false);
    setActiveChatId(null);
    setInputValue('');
    setAttachments([]);
    setBannerError(null);
  };

  const handleRenameChat = async (id: string, newTitle: string) => {
    setChats((prev) =>
      prev.map((c) => (c.id === id ? { ...c, title: newTitle, updatedAt: Date.now() } : c))
    );
    if (user) {
      try {
        await fetch(`/api/chats/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
          },
          body: JSON.stringify({ title: newTitle }),
        });
      } catch {
        // Ignore
      }
    }
  };

  const handleDeleteChat = async (id: string) => {
    setChats((prev) => prev.filter((c) => c.id !== id));
    if (activeChatId === id) {
      setActiveChatId(null);
    }
    if (user) {
      try {
        await fetch(`/api/chats/${encodeURIComponent(id)}`, {
          method: 'DELETE',
          headers: { 'X-Requested-With': 'XMLHttpRequest' },
        });
      } catch {
        // Ignore
      }
    }
  };

  const runStreamingTurn = async (params: {
    chatId: string;
    chatTitle: string;
    chatCreatedAt: number;
    priorMessages: ChatMessage[];
    userPrompt: string;
    userMessage: ChatMessage;
    assistantPlaceholder: ChatMessage;
    filesToSend: AttachmentPayload[];
    useSearch: boolean;
  }) => {
    const controller = new AbortController();
    abortControllerRef.current = controller;
    setIsStreaming(true);
    setBannerError(null);

    let streamedText = '';
    let collectedSources: GroundingSource[] = [];

    const updateChatMessages = (nextMessages: ChatMessage[], persist = false) => {
      const updatedChat: ChatSession = {
        id: params.chatId,
        title: params.chatTitle,
        createdAt: params.chatCreatedAt,
        updatedAt: Date.now(),
        messages: nextMessages,
      };
      setChats((prev) => {
        const exists = prev.some((c) => c.id === params.chatId);
        if (exists) {
          return prev.map((c) => (c.id === params.chatId ? updatedChat : c));
        }
        return [updatedChat, ...prev];
      });
      if (persist) {
        void persistChatToServer(updatedChat);
      }
    };

    try {
      const response = await fetch('/api/chat/stream', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        signal: controller.signal,
        body: JSON.stringify({
          prompt: params.userPrompt,
          history: params.priorMessages
            .filter((m) => !m.isError)
            .map((m) => ({ role: m.role, content: m.content })),
          attachments: params.filesToSend.map((f) => ({
            name: f.name,
            mimeType: f.mimeType,
            data: f.data,
            size: f.size,
          })),
          webSearch: params.useSearch,
          voiceMode: false,
        }),
      });

      if (!response.ok || !response.body) {
        const errBody = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(errBody.error || `Request failed (${response.status})`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() || '';

        for (const block of events) {
          const line = block.split('\n').find((l) => l.startsWith('data: '));
          if (!line) continue;
          const payload = JSON.parse(line.slice(6)) as {
            type: 'chunk' | 'sources' | 'done' | 'error';
            text?: string;
            sources?: GroundingSource[];
            error?: string;
          };

          if (payload.type === 'chunk' && payload.text) {
            streamedText += payload.text;
            const currentAssistant: ChatMessage = {
              ...params.assistantPlaceholder,
              content: streamedText,
              sources: collectedSources.length > 0 ? collectedSources : undefined,
            };
            updateChatMessages([...params.priorMessages, params.userMessage, currentAssistant]);
          } else if (payload.type === 'sources' && Array.isArray(payload.sources)) {
            collectedSources = payload.sources;
            const currentAssistant: ChatMessage = {
              ...params.assistantPlaceholder,
              content: streamedText,
              sources: collectedSources,
            };
            updateChatMessages([...params.priorMessages, params.userMessage, currentAssistant]);
          } else if (payload.type === 'error') {
            throw new Error(payload.error || 'AI stream encountered an error.');
          }
        }
      }

      const finalAssistant: ChatMessage = {
        ...params.assistantPlaceholder,
        content: streamedText || 'I could not generate a response. Please try again.',
        sources: collectedSources.length > 0 ? collectedSources : undefined,
      };
      updateChatMessages([...params.priorMessages, params.userMessage, finalAssistant], true);
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        const partialAssistant: ChatMessage = {
          ...params.assistantPlaceholder,
          content: streamedText || 'Generation stopped.',
          sources: collectedSources.length > 0 ? collectedSources : undefined,
        };
        updateChatMessages([...params.priorMessages, params.userMessage, partialAssistant], true);
      } else {
        const message = err instanceof Error ? err.message : 'Something went wrong.';
        const errorAssistant: ChatMessage = {
          ...params.assistantPlaceholder,
          content: message,
          isError: true,
        };
        updateChatMessages([...params.priorMessages, params.userMessage, errorAssistant], true);
      }
    } finally {
      setIsStreaming(false);
      abortControllerRef.current = null;
    }
  };

  const handleSendMessage = async (overridePrompt?: string, overrideWebSearch?: boolean) => {
    const promptText = (overridePrompt ?? inputValue).trim();
    const filesToSend = overridePrompt ? [] : attachments;
    const useSearch = overrideWebSearch ?? webSearch;

    if ((!promptText && filesToSend.length === 0) || isStreaming) return;

    const now = Date.now();
    const chatId = activeChat?.id || crypto.randomUUID();
    const chatCreatedAt = activeChat?.createdAt || now;
    const priorMessages = activeChat?.messages || [];
    const chatTitle =
      activeChat && activeChat.messages.length > 0
        ? activeChat.title
        : deriveChatTitle(promptText || filesToSend[0]?.name || 'New Chat');

    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: promptText || `Analyze ${filesToSend.map((f) => f.name).join(', ')}`,
      createdAt: now,
      attachments: filesToSend.map((f) => ({
        name: f.name,
        mimeType: f.mimeType,
        size: f.size,
        previewUrl: f.previewUrl,
      })),
      usedWebSearch: useSearch,
    };

    const assistantPlaceholder: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'assistant',
      content: '',
      createdAt: now + 1,
      usedWebSearch: useSearch,
    };

    const optimisticChat: ChatSession = {
      id: chatId,
      title: chatTitle,
      createdAt: chatCreatedAt,
      updatedAt: now,
      messages: [...priorMessages, userMessage, assistantPlaceholder],
    };

    setChats((prev) => {
      const exists = prev.some((c) => c.id === chatId);
      if (exists) {
        return prev.map((c) => (c.id === chatId ? optimisticChat : c));
      }
      return [optimisticChat, ...prev];
    });
    setActiveChatId(chatId);

    if (!overridePrompt) {
      setInputValue('');
      setAttachments([]);
    }

    await runStreamingTurn({
      chatId,
      chatTitle,
      chatCreatedAt,
      priorMessages,
      userPrompt: promptText,
      userMessage,
      assistantPlaceholder,
      filesToSend,
      useSearch,
    });
  };

  const handleStopGenerating = () => {
    abortControllerRef.current?.abort();
  };

  const handleEditUserMessage = async (messageId: string, newContent: string) => {
    if (!activeChat || isStreaming) return;
    const targetIdx = activeChat.messages.findIndex((m) => m.id === messageId);
    if (targetIdx < 0) return;

    const priorMessages = activeChat.messages.slice(0, targetIdx);
    const originalUserMsg = activeChat.messages[targetIdx];
    const updatedUserMsg: ChatMessage = {
      ...originalUserMsg,
      content: newContent,
      createdAt: Date.now(),
    };
    const assistantPlaceholder: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'assistant',
      content: '',
      createdAt: Date.now() + 1,
      usedWebSearch: originalUserMsg.usedWebSearch,
    };

    const updatedChat: ChatSession = {
      ...activeChat,
      updatedAt: Date.now(),
      messages: [...priorMessages, updatedUserMsg, assistantPlaceholder],
    };
    setChats((prev) => prev.map((c) => (c.id === activeChat.id ? updatedChat : c)));

    await runStreamingTurn({
      chatId: activeChat.id,
      chatTitle: activeChat.title,
      chatCreatedAt: activeChat.createdAt,
      priorMessages,
      userPrompt: newContent,
      userMessage: updatedUserMsg,
      assistantPlaceholder,
      filesToSend: [],
      useSearch: Boolean(originalUserMsg.usedWebSearch),
    });
  };

  const handleRegenerate = async () => {
    if (!activeChat || isStreaming) return;
    const msgs = activeChat.messages;
    const lastUserIdx = [...msgs].reverse().findIndex((m) => m.role === 'user');
    if (lastUserIdx < 0) return;
    const realUserIdx = msgs.length - 1 - lastUserIdx;

    const priorMessages = msgs.slice(0, realUserIdx);
    const userMessage = msgs[realUserIdx];
    const assistantPlaceholder: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'assistant',
      content: '',
      createdAt: Date.now(),
      usedWebSearch: userMessage.usedWebSearch,
    };

    const updatedChat: ChatSession = {
      ...activeChat,
      updatedAt: Date.now(),
      messages: [...priorMessages, userMessage, assistantPlaceholder],
    };
    setChats((prev) => prev.map((c) => (c.id === activeChat.id ? updatedChat : c)));

    await runStreamingTurn({
      chatId: activeChat.id,
      chatTitle: activeChat.title,
      chatCreatedAt: activeChat.createdAt,
      priorMessages,
      userPrompt: userMessage.content,
      userMessage,
      assistantPlaceholder,
      filesToSend: [],
      useSearch: Boolean(userMessage.usedWebSearch),
    });
  };

  const handleToggleSpeak = (messageId: string, text: string) => {
    if (speakingMessageId === messageId) {
      stopSpeaking();
      setSpeakingMessageId(null);
      return;
    }
    setSpeakingMessageId(messageId);
    speakText(text, language, {
      onEnd: () => setSpeakingMessageId(null),
      onError: () => setSpeakingMessageId(null),
    });
  };

  const handleAppendVoiceTurn = (userText: string, assistantText: string) => {
    const now = Date.now();
    const chatId = activeChat?.id || crypto.randomUUID();
    const chatCreatedAt = activeChat?.createdAt || now;
    const priorMessages = activeChat?.messages || [];
    const chatTitle =
      activeChat && activeChat.messages.length > 0
        ? activeChat.title
        : deriveChatTitle(userText);

    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: userText,
      createdAt: now,
    };
    const assistantMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'assistant',
      content: assistantText,
      createdAt: now + 1,
    };

    const updatedChat: ChatSession = {
      id: chatId,
      title: chatTitle,
      createdAt: chatCreatedAt,
      updatedAt: now,
      messages: [...priorMessages, userMsg, assistantMsg],
    };

    setChats((prev) => {
      const exists = prev.some((c) => c.id === chatId);
      if (exists) return prev.map((c) => (c.id === chatId ? updatedChat : c));
      return [updatedChat, ...prev];
    });
    setActiveChatId(chatId);
    void persistChatToServer(updatedChat);
  };

  const handleSignOut = async () => {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { 'X-Requested-With': 'XMLHttpRequest' },
      });
    } catch {
      // Ignore
    }
    setUser(null);
    const guestChats = readGuestChats();
    setChats(guestChats);
    setActiveChatId(guestChats.length > 0 ? guestChats[0].id : null);
  };

  const handleSelectPrompt = (item: SuggestedPromptItem) => {
    if (item.useWebSearch) {
      setWebSearch(true);
    }
    void handleSendMessage(item.prompt, Boolean(item.useWebSearch));
  };

  return (
    <ErrorBoundary>
      {showSplash && (
        <SplashScreen
          appName={strings.appName}
          onComplete={() => setShowSplash(false)}
        />
      )}

      <div className="flex h-dvh w-full overflow-hidden bg-[#F8F9FA] dark:bg-[#0B0E14] text-[#111827] dark:text-[#F3F4F6]">
        <Sidebar
          isDesktopOpen={desktopSidebarOpen}
          isMobileOpen={mobileSidebarOpen}
          onCloseMobile={() => setMobileSidebarOpen(false)}
          chats={chats}
          activeChatId={activeChatId}
          onSelectChat={(id) => {
            setActiveChatId(id);
            setBannerError(null);
          }}
          onNewChat={handleNewChat}
          onRenameChat={handleRenameChat}
          onDeleteChat={handleDeleteChat}
          theme={theme}
          onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
          language={language}
          onChangeLanguage={setLanguage}
          user={user}
          onOpenAuth={() => setIsAuthModalOpen(true)}
          onSignOut={handleSignOut}
          strings={strings}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Compact Top Bar */}
          <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-slate-200/80 dark:border-slate-800/80 bg-[#F8F9FA]/90 dark:bg-[#0B0E14]/90 backdrop-blur-md px-3 sm:px-5">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => {
                  if (window.innerWidth >= 1024) {
                    setDesktopSidebarOpen((prev) => !prev);
                  } else {
                    setMobileSidebarOpen((prev) => !prev);
                  }
                }}
                aria-label="Toggle chat sidebar"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-200/60 dark:text-slate-300 dark:hover:bg-slate-800 transition-colors"
              >
                <Menu className="h-5 w-5 lg:hidden" aria-hidden="true" />
                <PanelLeft className="hidden h-5 w-5 lg:block" aria-hidden="true" />
              </button>

              <span className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                {activeChat ? activeChat.title : strings.appName}
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleNewChat}
                aria-label={strings.newChat}
                title={strings.newChat}
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-200/60 dark:text-slate-300 dark:hover:bg-slate-800 transition-colors sm:hidden"
              >
                <Plus className="h-5 w-5" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
                aria-label={theme === 'dark' ? strings.lightMode : strings.darkMode}
                title={theme === 'dark' ? strings.lightMode : strings.darkMode}
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-200/60 dark:text-slate-300 dark:hover:bg-slate-800 transition-colors"
              >
                {theme === 'dark' ? (
                  <Sun className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Moon className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </header>

          {/* Main Scrollable Chat Viewport */}
          <main className="lumen-scroll flex-1 overflow-y-auto">
            {bannerError && (
              <div className="mx-auto mt-3 max-w-3xl px-4">
                <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-200">
                  <span>{bannerError}</span>
                  <button
                    type="button"
                    onClick={() => setBannerError(null)}
                    className="font-medium underline shrink-0"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            )}

            {!activeChat || activeChat.messages.length === 0 ? (
              <div className="flex min-h-full flex-col justify-center">
                <WelcomeScreen strings={strings} onSelectPrompt={handleSelectPrompt} />
              </div>
            ) : (
              <div className="mx-auto w-full max-w-3xl space-y-6 px-3 sm:px-4 py-6">
                {activeChat.messages.map((msg, idx) => {
                  const isLastAssistant =
                    msg.role === 'assistant' && idx === activeChat.messages.length - 1;
                  return (
                    <ChatMessageItem
                      key={msg.id}
                      message={msg}
                      isLastAssistant={isLastAssistant}
                      isStreaming={isStreaming}
                      isSpeaking={speakingMessageId === msg.id}
                      strings={strings}
                      onEditUserMessage={handleEditUserMessage}
                      onRegenerate={handleRegenerate}
                      onToggleSpeak={handleToggleSpeak}
                    />
                  );
                })}
                <div ref={messagesEndRef} />
              </div>
            )}
          </main>

          {/* Bottom Composer */}
          <Composer
            value={inputValue}
            onChange={setInputValue}
            attachments={attachments}
            onAddAttachments={(items) => setAttachments((prev) => [...prev, ...items].slice(0, 4))}
            onRemoveAttachment={(id) =>
              setAttachments((prev) => prev.filter((item) => item.id !== id))
            }
            webSearch={webSearch}
            onToggleWebSearch={() => setWebSearch((prev) => !prev)}
            isStreaming={isStreaming}
            onSend={() => void handleSendMessage()}
            onStop={handleStopGenerating}
            onOpenVoiceCall={() => setIsVoiceCallOpen(true)}
            language={language}
            strings={strings}
            onAttachmentError={(msg) => setBannerError(msg)}
          />
        </div>
      </div>

      <VoiceCallOverlay
        isOpen={isVoiceCallOpen}
        onClose={() => setIsVoiceCallOpen(false)}
        language={language}
        strings={strings}
        history={activeChat?.messages || []}
        onAppendVoiceTurn={handleAppendVoiceTurn}
      />

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onSuccess={(loggedInUser) => setUser(loggedInUser)}
        googleClientId={googleClientId}
        strings={strings}
      />
    </ErrorBoundary>
  );
}
