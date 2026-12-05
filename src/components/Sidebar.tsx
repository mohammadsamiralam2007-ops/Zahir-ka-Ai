import { useState } from 'react';
import {
  Check,
  LogIn,
  LogOut,
  MessageSquare,
  Moon,
  Pencil,
  Plus,
  Search,
  Sun,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import type { ChatSession, UILanguage, UserProfile } from '../types/chat';
import { groupChatsByDate } from '../utils/formatters';
import type { UIStrings } from '../utils/i18n';
import { ZahirLogo } from './ZahirLogo';

interface SidebarProps {
  isDesktopOpen: boolean;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
  chats: ChatSession[];
  activeChatId: string | null;
  onSelectChat: (id: string) => void;
  onNewChat: () => void;
  onRenameChat: (id: string, newTitle: string) => void;
  onDeleteChat: (id: string) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  language: UILanguage;
  onChangeLanguage: (lang: UILanguage) => void;
  user: UserProfile | null;
  onOpenAuth: () => void;
  onSignOut: () => void;
  strings: UIStrings;
}

export function Sidebar({
  isDesktopOpen,
  isMobileOpen,
  onCloseMobile,
  chats,
  activeChatId,
  onSelectChat,
  onNewChat,
  onRenameChat,
  onDeleteChat,
  theme,
  onToggleTheme,
  language,
  onChangeLanguage,
  user,
  onOpenAuth,
  onSignOut,
  strings,
}: SidebarProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredChats = normalizedQuery
    ? chats.filter(
        (c) =>
          c.title.toLowerCase().includes(normalizedQuery) ||
          c.messages.some((m) => m.content.toLowerCase().includes(normalizedQuery))
      )
    : chats;

  const grouped = groupChatsByDate(filteredChats);

  const startRename = (chat: ChatSession) => {
    setEditingId(chat.id);
    setEditDraft(chat.title);
  };

  const commitRename = (id: string) => {
    const trimmed = editDraft.trim();
    if (trimmed) {
      onRenameChat(id, trimmed);
    }
    setEditingId(null);
  };

  const renderGroup = (label: string, items: ChatSession[]) => {
    if (items.length === 0) return null;
    return (
      <div className="mb-4" key={label}>
        <h3 className="px-3 mb-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
          {label}
        </h3>
        <ul className="space-y-0.5">
          {items.map((chat) => {
            const isActive = chat.id === activeChatId;
            const isEditing = editingId === chat.id;

            return (
              <li key={chat.id} className="group relative">
                {isEditing ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      commitRename(chat.id);
                    }}
                    className="flex items-center gap-1 px-2 py-1"
                  >
                    <input
                      type="text"
                      value={editDraft}
                      onChange={(e) => setEditDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') setEditingId(null);
                      }}
                      autoFocus
                      aria-label={`Rename ${chat.title}`}
                      className="flex-1 min-w-0 rounded-lg border border-blue-500 bg-white dark:bg-[#0B0E14] px-2.5 py-1.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none"
                    />
                    <button
                      type="submit"
                      aria-label={strings.save}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/40"
                    >
                      <Check className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      aria-label={strings.cancel}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </form>
                ) : (
                  <div
                    className={`flex items-center gap-1 rounded-xl px-2 transition-colors ${
                      isActive
                        ? 'bg-slate-200/80 dark:bg-[#1E2636] text-slate-900 dark:text-white'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/50 dark:hover:bg-[#19202E]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectChat(chat.id);
                        onCloseMobile();
                      }}
                      className="flex flex-1 min-w-0 items-center gap-2.5 py-2.5 pl-1 text-left text-sm min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-lg"
                    >
                      <MessageSquare className="h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500" aria-hidden="true" />
                      <span className="truncate font-medium">{chat.title}</span>
                    </button>

                    <div className="flex items-center gap-0.5 shrink-0 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-within:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={() => startRename(chat)}
                        aria-label={`Rename '${chat.title}'`}
                        title={strings.rename}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-300/60 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-700/60"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteChat(chat.id)}
                        aria-label={`Delete '${chat.title}'`}
                        title={strings.delete}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 dark:text-slate-400 dark:hover:text-red-400 dark:hover:bg-red-950/40"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    );
  };

  return (
    <>
      {/* Mobile backdrop */}
      {isMobileOpen && (
        <div
          aria-hidden="true"
          onClick={onCloseMobile}
          className="fixed inset-0 z-30 bg-black/40 backdrop-blur-[2px] lg:hidden"
        />
      )}

      <aside
        aria-label="Chat history sidebar"
        className={`fixed inset-y-0 left-0 z-40 flex w-[280px] flex-col border-r border-slate-200 dark:border-slate-800 bg-[#F3F4F6] dark:bg-[#131822] transition-transform duration-200 ease-out lg:static lg:translate-x-0 ${
          isMobileOpen ? 'translate-x-0' : '-translate-x-full'
        } ${isDesktopOpen ? 'lg:flex' : 'lg:hidden'}`}
      >
        {/* Top brand & New Chat */}
        <div className="flex items-center justify-between gap-2 px-4 pt-4 pb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <ZahirLogo className="h-7 w-7 shrink-0" gradientId="sidebarZahirGrad" />
            <span className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
              {strings.appName}
            </span>
          </div>

          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close sidebar"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:bg-slate-800 lg:hidden"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="px-3 pb-3 space-y-2.5">
          <button
            type="button"
            onClick={() => {
              onNewChat();
              onCloseMobile();
            }}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 dark:bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 dark:hover:bg-blue-500 transition-colors min-h-[44px] whitespace-nowrap"
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{strings.newChat}</span>
          </button>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" aria-hidden="true" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={strings.searchChats}
              aria-label={strings.searchChats}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B0E14] py-2 pl-9 pr-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Chat History List */}
        <nav className="lumen-scroll flex-1 overflow-y-auto px-2 py-1" aria-label="Conversations">
          {filteredChats.length === 0 ? (
            <p className="px-3 py-8 text-center text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              {normalizedQuery ? strings.noChatsFound : strings.noChatsYet}
            </p>
          ) : (
            <>
              {renderGroup(strings.today, grouped.today)}
              {renderGroup(strings.yesterday, grouped.yesterday)}
              {renderGroup(strings.previous7Days, grouped.previous7Days)}
              {renderGroup(strings.earlier, grouped.earlier)}
            </>
          )}
        </nav>

        {/* Bottom Controls: Language, Theme, Account */}
        <div className="border-t border-slate-200 dark:border-slate-800 p-3 space-y-2.5">
          <div className="flex items-center gap-2">
            <label htmlFor="ui-language-select" className="sr-only">
              {strings.languageLabel}
            </label>
            <select
              id="ui-language-select"
              value={language}
              onChange={(e) => onChangeLanguage(e.target.value as UILanguage)}
              aria-label={strings.languageLabel}
              className="flex-1 min-w-0 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B0E14] px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 min-h-[40px] focus:border-blue-500 focus:outline-none"
            >
              <option value="en">English</option>
              <option value="hi">हिंदी (Hindi)</option>
              <option value="hinglish">Hinglish</option>
            </select>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? strings.lightMode : strings.darkMode}
              title={theme === 'dark' ? strings.lightMode : strings.darkMode}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B0E14] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>

          {user ? (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B0E14] px-3 py-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-600/10 text-blue-600 dark:text-blue-400">
                  <UserIcon className="h-4 w-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {user.name}
                  </p>
                  <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                    {user.email}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                aria-label={strings.signOut}
                title={strings.signOut}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B0E14] px-3 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors min-h-[44px]"
            >
              <span className="flex items-center gap-2 min-w-0">
                <LogIn className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                <span className="truncate">{strings.signIn}</span>
              </span>
              <span className="text-xs text-slate-400 whitespace-nowrap">{strings.guestMode}</span>
            </button>
          )}
        </div>
      </aside>
    </>
  );
}
