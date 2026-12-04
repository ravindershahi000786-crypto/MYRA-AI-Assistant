import { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import {
  ArrowUp,
  Check,
  Copy,
  Loader2,
  Mic,
  Radio,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import type { Message } from '../types';

interface ChatViewProps {
  messages: Message[];
  isStreaming: boolean;
  isListening: boolean;
  isTranscribing: boolean;
  interimTranscript: string;
  speakingMessageId: string | null;
  loadingAudioMessageId: string | null;
  error: string | null;
  wakeWordActive: boolean;
  onDismissError: () => void;
  onSendMessage: (text: string, source: 'text' | 'voice') => void;
  onToggleVoiceInput: () => void;
  onSpeakMessage: (message: Message) => void;
  onStopSpeaking: () => void;
  onOpenLiveVoice: () => void;
}

const STARTER_PROMPTS = [
  {
    label: 'Daily Planning',
    text: 'Help me plan a focused 3-hour evening study schedule with short breaks.',
  },
  {
    label: 'हिन्दी में समझाएँ',
    text: 'SIP और mutual funds कैसे काम करते हैं? आसान हिन्दी में समझाओ।',
  },
  {
    label: 'Quick Drafting',
    text: 'Draft a polite, short leave request message to my manager for tomorrow.',
  },
  {
    label: 'Hinglish Help',
    text: 'Mujhe 5 healthy aur quick Indian breakfast ideas batao jo 15 minutes mein ban sakein.',
  },
];

function formatTime(ts: number): string {
  try {
    return new Date(ts).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function ChatView({
  messages,
  isStreaming,
  isListening,
  isTranscribing,
  interimTranscript,
  speakingMessageId,
  loadingAudioMessageId,
  error,
  wakeWordActive,
  onDismissError,
  onSendMessage,
  onToggleVoiceInput,
  onSpeakMessage,
  onStopSpeaking,
  onOpenLiveVoice,
}: ChatViewProps) {
  const [draft, setDraft] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isStreaming, interimTranscript]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [draft]);

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || isStreaming) return;
    setDraft('');
    onSendMessage(trimmed, 'text');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleCopy = async (msg: Message) => {
    try {
      await navigator.clipboard.writeText(msg.text);
      setCopiedId(msg.id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      {/* Scrollable Conversation Area */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 sm:py-8">
        <div className="mx-auto max-w-3xl">
          {messages.length === 0 ? (
            <div className="pt-4 sm:pt-10 space-y-8">
              <div className="space-y-3">
                <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
                  Bilingual Personal Assistant · Hindi &amp; English
                </p>
                <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 text-balance">
                  Namaste, I&apos;m MYRA. How can I help today?
                </h1>
                <p className="max-w-xl text-sm sm:text-base text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  Speak or type in English, हिन्दी, or Hinglish. I remember our conversation and reply in a natural female voice.
                </p>
              </div>

              {/* Hands-Free Live Entry Card */}
              <div className="rounded-2xl bg-white dark:bg-[#161B20] border border-zinc-200/80 dark:border-zinc-800/80 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
                    Prefer a hands-free spoken conversation?
                  </h2>
                  <p className="text-sm text-zinc-600 dark:text-zinc-400">
                    Talk naturally in real time with MYRA Live—no buttons to tap between turns.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenLiveVoice}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 text-white dark:text-zinc-950 px-5 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Radio className="h-4 w-4" aria-hidden="true" />
                  Start Live Voice
                </button>
              </div>

              {/* Bilingual Everyday Starter Prompts */}
              <div className="space-y-3">
                <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Everyday tasks to try
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {STARTER_PROMPTS.map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => onSendMessage(item.text, 'text')}
                      className="group flex flex-col items-start rounded-2xl bg-white dark:bg-[#161B20] border border-zinc-200/80 dark:border-zinc-800/80 hover:border-teal-600/50 dark:hover:border-teal-400/50 p-4 text-left transition-colors cursor-pointer"
                    >
                      <span className="text-xs font-medium text-teal-700 dark:text-teal-400">
                        {item.label}
                      </span>
                      <span className="mt-1.5 text-sm text-zinc-800 dark:text-zinc-200 leading-relaxed">
                        {item.text}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-6 pb-4">
              {messages.map((msg) => {
                const isUser = msg.role === 'user';
                const isSpeakingThis = speakingMessageId === msg.id;
                const isLoadingAudioThis = loadingAudioMessageId === msg.id;

                return (
                  <article
                    key={msg.id}
                    className={`flex flex-col ${
                      isUser ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div className="mb-1.5 flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                      <span className="font-medium text-zinc-700 dark:text-zinc-300">
                        {isUser ? 'You' : 'MYRA'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {formatTime(msg.timestamp)}
                      </span>
                      {msg.source === 'voice' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Voice</span>
                        </>
                      )}
                      {msg.source === 'live' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Live</span>
                        </>
                      )}
                    </div>

                    {isUser ? (
                      <div className="max-w-[85%] sm:max-w-[78%] rounded-2xl rounded-tr-md bg-teal-700 dark:bg-teal-600 text-white px-4 py-3 text-[15px] leading-relaxed whitespace-pre-wrap">
                        {msg.text}
                      </div>
                    ) : (
                      <div className="w-full max-w-[95%] sm:max-w-[88%] space-y-2">
                        <div className="rounded-2xl rounded-tl-md bg-white dark:bg-[#161B20] border border-zinc-200/80 dark:border-zinc-800/80 px-4 sm:px-5 py-3.5 text-[15px] text-zinc-900 dark:text-zinc-100 myra-prose">
                          {msg.text ? (
                            <ReactMarkdown>{msg.text}</ReactMarkdown>
                          ) : (
                            <span className="inline-flex items-center gap-2 text-sm text-zinc-500 dark:text-zinc-400">
                              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                              Thinking...
                            </span>
                          )}
                        </div>

                        {msg.text && (
                          <div className="flex items-center gap-1 pl-1">
                            <button
                              type="button"
                              onClick={() =>
                                isSpeakingThis
                                  ? onStopSpeaking()
                                  : onSpeakMessage(msg)
                              }
                              disabled={isLoadingAudioThis}
                              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/70 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                            >
                              {isLoadingAudioThis ? (
                                <>
                                  <Loader2
                                    className="h-3.5 w-3.5 animate-spin"
                                    aria-hidden="true"
                                  />
                                  Preparing voice
                                </>
                              ) : isSpeakingThis ? (
                                <>
                                  <Square
                                    className="h-3 w-3 fill-current text-amber-700 dark:text-amber-400"
                                    aria-hidden="true"
                                  />
                                  Stop
                                </>
                              ) : (
                                <>
                                  <Volume2
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                  Listen
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => handleCopy(msg)}
                              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/70 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              {copiedId === msg.id ? (
                                <>
                                  <Check
                                    className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400"
                                    aria-hidden="true"
                                  />
                                  Copied
                                </>
                              ) : (
                                <>
                                  <Copy
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                  Copy
                                </>
                              )}
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}

              {(isListening || isTranscribing) && (
                <div className="flex flex-col items-end">
                  <span className="mb-1 text-xs text-amber-700 dark:text-amber-400 font-medium">
                    {isTranscribing
                      ? 'Transcribing your voice...'
                      : 'Listening in Hindi / English...'}
                  </span>
                  {interimTranscript && (
                    <div className="max-w-[85%] rounded-2xl border border-amber-300/70 dark:border-amber-700/60 bg-amber-50/70 dark:bg-amber-950/30 px-4 py-2.5 text-sm text-zinc-800 dark:text-zinc-200">
                      {interimTranscript}
                    </div>
                  )}
                </div>
              )}

              <div ref={bottomRef} />
            </div>
          )}
        </div>
      </div>

      {/* Bottom Ergonomic Thumb-Zone Composer */}
      <div className="shrink-0 border-t border-zinc-200/80 dark:border-zinc-800/80 bg-white/95 dark:bg-[#12161B]/95 backdrop-blur-md px-3 sm:px-6 pt-2.5 pb-safe">
        <div className="mx-auto max-w-3xl space-y-2">
          {error && (
            <div
              role="alert"
              className="flex items-center justify-between gap-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 px-3.5 py-2 text-xs text-red-700 dark:text-red-300"
            >
              <span>{error}</span>
              <button
                type="button"
                onClick={onDismissError}
                aria-label="Dismiss error"
                className="p-1 rounded-lg hover:bg-red-100 dark:hover:bg-red-900/50 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="flex items-end gap-2 rounded-2xl bg-zinc-100/90 dark:bg-zinc-900 border border-zinc-200/90 dark:border-zinc-800 p-1.5 focus-within:border-teal-700/60 dark:focus-within:border-teal-400/60 transition-colors"
          >
            <button
              type="button"
              onClick={onToggleVoiceInput}
              disabled={isTranscribing}
              aria-label={
                isListening ? 'Stop listening' : 'Speak to MYRA'
              }
              title={isListening ? 'Stop voice input' : 'Tap to speak (Hindi / English)'}
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors cursor-pointer disabled:opacity-50 ${
                isListening
                  ? 'bg-amber-600 hover:bg-amber-700 text-white'
                  : 'bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 text-white dark:text-zinc-950'
              }`}
            >
              {isTranscribing ? (
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              ) : isListening ? (
                <Square className="h-4 w-4 fill-current" aria-hidden="true" />
              ) : (
                <Mic className="h-5 w-5" aria-hidden="true" />
              )}
            </button>

            <textarea
              ref={textareaRef}
              rows={1}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                isListening
                  ? 'Listening... tap stop when done'
                  : 'Ask MYRA in English or हिन्दी...'
              }
              className="max-h-[140px] min-h-[44px] flex-1 resize-none bg-transparent px-2 py-2.5 text-[15px] text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-500 dark:placeholder:text-zinc-400 focus:outline-none"
            />

            <button
              type="button"
              onClick={onOpenLiveVoice}
              aria-label="Open hands-free live voice mode"
              title="Hands-free Live Voice"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/80 dark:hover:bg-zinc-800 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors cursor-pointer"
            >
              <Radio className="h-5 w-5" aria-hidden="true" />
            </button>

            <button
              type="submit"
              disabled={!draft.trim() || isStreaming}
              aria-label="Send message"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:bg-zinc-800 dark:hover:bg-zinc-200 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <ArrowUp className="h-5 w-5" aria-hidden="true" />
            </button>
          </form>

          {wakeWordActive && !isListening && (
            <p className="text-center text-[11px] text-zinc-500 dark:text-zinc-400">
              In-app wake phrase active · Say &ldquo;Hey Myra&rdquo; while this tab is open
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
