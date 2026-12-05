import { useState, type ReactNode } from 'react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Check,
  Copy,
  FileText,
  Globe,
  Image as ImageIcon,
  Pencil,
  RotateCcw,
  Square,
  Volume2,
} from 'lucide-react';
import type { ChatMessage } from '../types/chat';
import { formatFileSize, isSafeHttpUrl } from '../utils/formatters';
import type { UIStrings } from '../utils/i18n';
import { ZahirLogo } from './ZahirLogo';

interface ChatMessageItemProps {
  message: ChatMessage;
  isLastAssistant: boolean;
  isStreaming: boolean;
  isSpeaking: boolean;
  strings: UIStrings;
  onEditUserMessage: (messageId: string, newContent: string) => void;
  onRegenerate: () => void;
  onToggleSpeak: (messageId: string, text: string) => void;
}

function CodeBlock({
  className,
  children,
  strings,
}: {
  className?: string;
  children?: ReactNode;
  strings: UIStrings;
}) {
  const [copied, setCopied] = useState(false);
  const match = /language-([\w-]+)/.exec(className || '');
  const language = match ? match[1] : 'code';
  const rawCode = String(children ?? '').replace(/\n$/, '');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(rawCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <div className="my-3 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-100">
      <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/90 px-3.5 py-2 text-xs text-slate-300">
        <span className="font-mono">{language}</span>
        <button
          type="button"
          onClick={handleCopy}
          aria-label={`${strings.copy} ${language} code`}
          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              <span>{strings.copied}</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{strings.copy}</span>
            </>
          )}
        </button>
      </div>
      <pre className="lumen-scroll overflow-x-auto p-3.5 text-[13px] leading-relaxed">
        <code className={className}>{rawCode}</code>
      </pre>
    </div>
  );
}

export function ChatMessageItem({
  message,
  isLastAssistant,
  isStreaming,
  isSpeaking,
  strings,
  onEditUserMessage,
  onRegenerate,
  onToggleSpeak,
}: ChatMessageItemProps) {
  const [copied, setCopied] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editText, setEditText] = useState(message.content);

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  if (message.role === 'user') {
    return (
      <div className="flex justify-end px-2 sm:px-0">
        <div className="max-w-[88%] sm:max-w-[78%] space-y-2">
          {message.attachments && message.attachments.length > 0 && (
            <div className="flex flex-wrap justify-end gap-2">
              {message.attachments.map((att, idx) => (
                <div
                  key={`${att.name}-${idx}`}
                  className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] px-3 py-2 text-xs text-slate-700 dark:text-slate-300"
                >
                  {att.previewUrl ? (
                    <img
                      src={att.previewUrl}
                      alt={att.name}
                      referrerPolicy="no-referrer"
                      className="h-9 w-9 rounded-lg object-cover"
                    />
                  ) : att.mimeType.startsWith('image/') ? (
                    <ImageIcon className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                  ) : (
                    <FileText className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                  )}
                  <div className="min-w-0">
                    <p className="max-w-[160px] truncate font-medium">{att.name}</p>
                    <p className="text-[11px] text-slate-400 tabular-nums">{formatFileSize(att.size)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {isEditing ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const trimmed = editText.trim();
                if (trimmed) {
                  setIsEditing(false);
                  onEditUserMessage(message.id, trimmed);
                }
              }}
              className="w-full min-w-[260px] sm:min-w-[380px] rounded-2xl border border-blue-500 bg-white dark:bg-[#131822] p-3"
            >
              <textarea
                value={editText}
                onChange={(e) => setEditText(e.target.value)}
                rows={3}
                aria-label="Edit message"
                className="w-full resize-y bg-transparent text-sm leading-relaxed text-slate-900 dark:text-slate-100 focus:outline-none"
              />
              <div className="mt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsEditing(false);
                    setEditText(message.content);
                  }}
                  className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  {strings.cancel}
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                >
                  {strings.saveAndResend}
                </button>
              </div>
            </form>
          ) : (
            <div className="group flex flex-col items-end">
              <div className="rounded-2xl rounded-tr-sm bg-slate-900 dark:bg-blue-600 px-4 py-3 text-[15px] leading-relaxed text-white whitespace-pre-wrap break-words">
                {message.content}
              </div>
              <div className="mt-1 flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 transition-opacity">
                <button
                  type="button"
                  onClick={handleCopyMessage}
                  aria-label={strings.copy}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                >
                  {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
                  <span>{copied ? strings.copied : strings.copy}</span>
                </button>
                {!isStreaming && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditText(message.content);
                      setIsEditing(true);
                    }}
                    aria-label={strings.edit}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{strings.edit}</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Assistant message
  return (
    <div className="flex items-start gap-3 sm:gap-4 px-2 sm:px-0">
      <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center">
        <ZahirLogo className="h-7 w-7" gradientId={`msgZahir-${message.id}`} />
      </div>

      <div className="min-w-0 flex-1">
        {message.isError ? (
          <div className="rounded-2xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-sm text-red-700 dark:text-red-300">
            <p>{message.content}</p>
            {isLastAssistant && !isStreaming && (
              <button
                type="button"
                onClick={onRegenerate}
                className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{strings.retry}</span>
              </button>
            )}
          </div>
        ) : message.content === '' && isStreaming && isLastAssistant ? (
          <div className="flex items-center gap-2 py-2 text-sm text-slate-500 dark:text-slate-400">
            <span className="inline-block h-2 w-2 rounded-full bg-blue-600 animate-pulse" />
            <span>{strings.thinking}</span>
          </div>
        ) : (
          <div className="prose prose-slate dark:prose-invert max-w-none text-[15px] leading-[1.68] text-slate-800 dark:text-slate-200 dark:tracking-[0.005em] break-words">
            <Markdown
              remarkPlugins={[remarkGfm]}
              components={{
                pre({ children }) {
                  return <>{children}</>;
                },
                code({ className, children, ...props }) {
                  const isBlock = Boolean(className) || String(children).includes('\n');
                  if (isBlock) {
                    return (
                      <CodeBlock className={className} strings={strings}>
                        {children}
                      </CodeBlock>
                    );
                  }
                  return (
                    <code
                      className="rounded-md bg-slate-200/70 dark:bg-slate-800 px-1.5 py-0.5 text-[13px] font-mono text-slate-900 dark:text-slate-100"
                      {...props}
                    >
                      {children}
                    </code>
                  );
                },
                a({ href, children }) {
                  if (!href || !isSafeHttpUrl(href)) {
                    return <span>{children}</span>;
                  }
                  return (
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 dark:text-blue-400 underline underline-offset-2 hover:text-blue-700 dark:hover:text-blue-300"
                    >
                      {children}
                    </a>
                  );
                },
                ul({ children }) {
                  return <ul className="my-2.5 list-disc pl-5 space-y-1">{children}</ul>;
                },
                ol({ children }) {
                  return <ol className="my-2.5 list-decimal pl-5 space-y-1">{children}</ol>;
                },
                p({ children }) {
                  return <p className="my-2 first:mt-0 last:mb-0">{children}</p>;
                },
                h1({ children }) {
                  return <h1 className="mt-4 mb-2 text-xl font-semibold">{children}</h1>;
                },
                h2({ children }) {
                  return <h2 className="mt-4 mb-2 text-lg font-semibold">{children}</h2>;
                },
                h3({ children }) {
                  return <h3 className="mt-3 mb-1.5 text-base font-semibold">{children}</h3>;
                },
                table({ children }) {
                  return (
                    <div className="my-3 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                      <table className="w-full border-collapse text-left text-sm">{children}</table>
                    </div>
                  );
                },
                th({ children }) {
                  return (
                    <th className="border-b border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-900 px-3 py-2 font-semibold">
                      {children}
                    </th>
                  );
                },
                td({ children }) {
                  return (
                    <td className="border-b border-slate-100 dark:border-slate-800/70 px-3 py-2">
                      {children}
                    </td>
                  );
                },
              }}
            >
              {message.content}
            </Markdown>
          </div>
        )}

        {/* Grounded Web Search Sources */}
        {message.sources && message.sources.length > 0 && (
          <div className="mt-3 border-t border-slate-200/80 dark:border-slate-800 pt-2.5">
            <p className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
              <Globe className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{strings.sources}</span>
            </p>
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
              {message.sources.map((src, i) =>
                isSafeHttpUrl(src.url) ? (
                  <a
                    key={`${src.url}-${i}`}
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline max-w-[240px] truncate"
                  >
                    <span className="tabular-nums text-slate-400">{i + 1}.</span>
                    <span className="truncate">{src.title}</span>
                  </a>
                ) : null
              )}
            </div>
          </div>
        )}

        {/* Assistant Action Bar */}
        {!message.isError && message.content.length > 0 && !(isStreaming && isLastAssistant) && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={handleCopyMessage}
              aria-label={strings.copy}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white transition-colors min-h-[34px]"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
              <span>{copied ? strings.copied : strings.copy}</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleSpeak(message.id, message.content)}
              aria-label={isSpeaking ? strings.stopReading : strings.readAloud}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors min-h-[34px] ${
                isSpeaking
                  ? 'bg-blue-600/10 text-blue-600 dark:text-blue-400'
                  : 'text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white'
              }`}
            >
              {isSpeaking ? <Square className="h-3.5 w-3.5" aria-hidden="true" /> : <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />}
              <span>{isSpeaking ? strings.stopReading : strings.readAloud}</span>
            </button>

            {isLastAssistant && (
              <button
                type="button"
                onClick={onRegenerate}
                aria-label={strings.regenerate}
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white transition-colors min-h-[34px]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{strings.regenerate}</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
