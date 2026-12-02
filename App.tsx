import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Info,
  Menu,
  MessageSquare,
  Plus,
  Radio,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import type {
  ActiveView,
  Conversation,
  Message,
  MyraSettings,
} from './types';
import {
  blobToBase64,
  getSpeechRecognitionConstructor,
  speakWithBrowserVoice,
  stopBrowserSpeech,
  type BrowserSpeechRecognition,
} from './utils/audio';
import { useLiveVoice } from './hooks/useLiveVoice';
import { useWakeWord } from './hooks/useWakeWord';
import { ChatView } from './components/ChatView';
import { LiveVoiceView } from './components/LiveVoiceView';
import { CapabilitiesView } from './components/CapabilitiesView';
import { SettingsView } from './components/SettingsView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ProjectZipButton } from './components/ProjectZipButton';

interface MyraNativeWindow extends Window {
  MyraNative?: {
    isNativeApp?: () => boolean;
    isNativeSpeechAvailable?: () => boolean;
    startNativeSpeech?: (langTag: string) => void;
    stopNativeSpeech?: () => void;
    openAppSettings?: () => void;
    openServerUrlSettings?: () => void;
  };
  __myraNativeSpeechStart?: () => void;
  __myraNativeSpeechPartial?: (text: string) => void;
  __myraNativeSpeechResult?: (text: string) => void;
  __myraNativeSpeechError?: (message: string) => void;
}

const STORAGE_CONVERSATIONS_KEY = 'myra_conversations_v1';
const STORAGE_SETTINGS_KEY = 'myra_settings_v1';

const DEFAULT_SETTINGS: MyraSettings = {
  language: 'auto',
  voice: 'gemini-kore',
  autoSpeakReplies: true,
  continuousVoiceChat: false,
  wakeWordEnabled: false,
  theme: 'light',
};

function createEmptyConversation(): Conversation {
  return {
    id: `conv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: 'New conversation',
    updatedAt: Date.now(),
    messages: [],
  };
}

function loadConversations(): Conversation[] {
  try {
    const raw = localStorage.getItem(STORAGE_CONVERSATIONS_KEY);
    if (!raw) return [createEmptyConversation()];
    const parsed = JSON.parse(raw) as Conversation[];
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return [createEmptyConversation()];
}

function loadSettings(): MyraSettings {
  try {
    const raw = localStorage.getItem(STORAGE_SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<MyraSettings>) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function deriveTitle(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= 36) return clean;
  return `${clean.slice(0, 36).trim()}…`;
}

export default function App() {
  const [conversations, setConversations] = useState<Conversation[]>(loadConversations);
  const [activeConversationId, setActiveConversationId] = useState<string>(
    () => loadConversations()[0].id
  );
  const [settings, setSettings] = useState<MyraSettings>(loadSettings);
  const [activeView, setActiveView] = useState<ActiveView>('chat');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Chat streaming & voice input states
  const [isStreaming, setIsStreaming] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [chatError, setChatError] = useState<string | null>(null);

  // Speech playback states
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [loadingAudioMessageId, setLoadingAudioMessageId] = useState<string | null>(null);
  const [isPreviewingVoice, setIsPreviewingVoice] = useState(false);

  // Refs for cleanup and non-stale callbacks
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const activeConversationIdRef = useRef(activeConversationId);
  const conversationsRef = useRef(conversations);
  const settingsRef = useRef(settings);
  const activeViewRef = useRef(activeView);

  useEffect(() => {
    activeConversationIdRef.current = activeConversationId;
  }, [activeConversationId]);

  useEffect(() => {
    conversationsRef.current = conversations;
    try {
      localStorage.setItem(
        STORAGE_CONVERSATIONS_KEY,
        JSON.stringify(conversations.slice(0, 30))
      );
    } catch {
      // ignore quota errors
    }
  }, [conversations]);

  useEffect(() => {
    settingsRef.current = settings;
    try {
      localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // ignore quota errors
    }
    document.documentElement.classList.toggle('dark', settings.theme === 'dark');
  }, [settings]);

  useEffect(() => {
    activeViewRef.current = activeView;
  }, [activeView]);

  const activeConversation = useMemo(() => {
    return (
      conversations.find((c) => c.id === activeConversationId) ||
      conversations[0]
    );
  }, [conversations, activeConversationId]);

  const stopSpeaking = useCallback(() => {
    stopBrowserSpeech();
    if (audioPlayerRef.current) {
      audioPlayerRef.current.pause();
      audioPlayerRef.current.currentTime = 0;
      audioPlayerRef.current = null;
    }
    setSpeakingMessageId(null);
    setLoadingAudioMessageId(null);
    setIsPreviewingVoice(false);
  }, []);

  const updateSettings = useCallback((patch: Partial<MyraSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  // Save completed live turns into the active conversation memory
  const handleLiveTurnComplete = useCallback(
    (userText: string, modelText: string) => {
      const targetId = activeConversationIdRef.current;
      const now = Date.now();
      const appended: Message[] = [];

      if (userText) {
        appended.push({
          id: `u-live-${now}`,
          role: 'user',
          text: userText,
          timestamp: now,
          source: 'live',
        });
      }
      if (modelText) {
        appended.push({
          id: `m-live-${now + 1}`,
          role: 'model',
          text: modelText,
          timestamp: now + 1,
          source: 'live',
        });
      }
      if (appended.length === 0) return;

      setConversations((prev) =>
        prev.map((conv) => {
          if (conv.id !== targetId) return conv;
          const nextMessages = [...conv.messages, ...appended];
          return {
            ...conv,
            title:
              conv.messages.length === 0 && userText
                ? deriveTitle(userText)
                : conv.title,
            updatedAt: now,
            messages: nextMessages,
          };
        })
      );
    },
    []
  );

  const liveVoice = useLiveVoice({
    language: settings.language,
    voice: settings.voice,
    recentMessages: activeConversation?.messages || [],
    onTurnComplete: handleLiveTurnComplete,
  });

  const isLiveRunning =
    liveVoice.status === 'connecting' ||
    liveVoice.status === 'listening' ||
    liveVoice.status === 'speaking';

  // Forward ref for continuous voice loop re-triggering
  const startVoiceInputRef = useRef<() => void>(() => {});

  const speakText = useCallback(
    async (
      text: string,
      messageId: string,
      options?: { isPreview?: boolean; resumeListeningAfter?: boolean }
    ) => {
      stopSpeaking();
      const currentSettings = settingsRef.current;

      const handleSpeechDone = () => {
        setSpeakingMessageId(null);
        setLoadingAudioMessageId(null);
        setIsPreviewingVoice(false);
        if (
          options?.resumeListeningAfter &&
          settingsRef.current.continuousVoiceChat &&
          activeViewRef.current === 'chat'
        ) {
          window.setTimeout(() => {
            startVoiceInputRef.current();
          }, 350);
        }
      };

      if (options?.isPreview) {
        setIsPreviewingVoice(true);
      }

      if (currentSettings.voice === 'browser') {
        setSpeakingMessageId(messageId);
        speakWithBrowserVoice(text, currentSettings.language, handleSpeechDone);
        return;
      }

      setLoadingAudioMessageId(messageId);
      try {
        const voiceName =
          currentSettings.voice === 'gemini-zephyr' ? 'Zephyr' : 'Kore';
        const res = await fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text,
            voiceName,
            language: currentSettings.language,
          }),
        });

        const data = (await res.json()) as {
          audioBase64?: string;
          mimeType?: string;
          error?: string;
        };

        if (!res.ok || !data.audioBase64) {
          throw new Error(data.error || 'Unable to generate speech.');
        }

        const audio = new Audio(
          `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`
        );
        audioPlayerRef.current = audio;
        setLoadingAudioMessageId(null);
        setSpeakingMessageId(messageId);

        audio.onended = handleSpeechDone;
        audio.onerror = handleSpeechDone;

        await audio.play();
      } catch {
        // Fallback seamlessly to local browser voice if server TTS fails or autoplay blocks
        setLoadingAudioMessageId(null);
        setSpeakingMessageId(messageId);
        speakWithBrowserVoice(text, currentSettings.language, handleSpeechDone);
      }
    },
    [stopSpeaking]
  );

  const sendMessage = useCallback(
    async (rawText: string, source: 'text' | 'voice') => {
      const trimmed = rawText.trim();
      if (!trimmed) return;

      stopSpeaking();
      setChatError(null);
      setIsStreaming(true);

      const convId = activeConversationIdRef.current;
      const now = Date.now();
      const userMessage: Message = {
        id: `u-${now}`,
        role: 'user',
        text: trimmed,
        timestamp: now,
        source,
      };
      const assistantMessageId = `m-${now + 1}`;
      const assistantPlaceholder: Message = {
        id: assistantMessageId,
        role: 'model',
        text: '',
        timestamp: now + 1,
        source,
      };

      const existingConv = conversationsRef.current.find((c) => c.id === convId);
      const historyForApi = [
        ...(existingConv?.messages || []),
        userMessage,
      ].map((m) => ({
        role: m.role,
        text: m.text,
      }));

      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== convId) return c;
          return {
            ...c,
            title: c.messages.length === 0 ? deriveTitle(trimmed) : c.title,
            updatedAt: now,
            messages: [...c.messages, userMessage, assistantPlaceholder],
          };
        })
      );

      let accumulated = '';
      try {
        const response = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: historyForApi,
            language: settingsRef.current.language,
          }),
        });

        if (!response.ok) {
          let errMsg = 'Could not reach MYRA.';
          try {
            const errBody = (await response.json()) as { error?: string };
            if (errBody.error) errMsg = errBody.error;
          } catch {
            // ignore
          }
          throw new Error(errMsg);
        }

        const reader = response.body?.getReader();
        if (!reader) {
          throw new Error('Streaming response unavailable.');
        }

        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const lines = buffer.split('\n\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            const trimmedLine = line.trim();
            if (!trimmedLine.startsWith('data:')) continue;
            const jsonStr = trimmedLine.slice(5).trim();
            if (!jsonStr) continue;

            try {
              const payload = JSON.parse(jsonStr) as {
                text?: string;
                done?: boolean;
                error?: string;
              };
              if (payload.error) {
                throw new Error(payload.error);
              }
              if (payload.text) {
                accumulated += payload.text;
                const snapshot = accumulated;
                setConversations((prev) =>
                  prev.map((c) => {
                    if (c.id !== convId) return c;
                    return {
                      ...c,
                      messages: c.messages.map((m) =>
                        m.id === assistantMessageId
                          ? { ...m, text: snapshot }
                          : m
                      ),
                    };
                  })
                );
              }
            } catch (parseErr) {
              if (parseErr instanceof Error && parseErr.message !== 'Unexpected end of JSON input') {
                throw parseErr;
              }
            }
          }
        }

        if (!accumulated.trim()) {
          throw new Error('MYRA returned an empty response. Please try again.');
        }

        const shouldSpeak =
          source === 'voice' || settingsRef.current.autoSpeakReplies;
        if (shouldSpeak) {
          speakText(accumulated, assistantMessageId, {
            resumeListeningAfter: source === 'voice',
          });
        }
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Something went wrong.';
        setChatError(msg);
        // Remove empty placeholder on failure
        setConversations((prev) =>
          prev.map((c) => {
            if (c.id !== convId) return c;
            return {
              ...c,
              messages: c.messages.filter(
                (m) => m.id !== assistantMessageId || m.text.trim().length > 0
              ),
            };
          })
        );
      } finally {
        setIsStreaming(false);
      }
    },
    [speakText, stopSpeaking]
  );

  const stopVoiceInput = useCallback(() => {
    const nativeBridge = (window as MyraNativeWindow).MyraNative;
    if (nativeBridge?.stopNativeSpeech) {
      try {
        nativeBridge.stopNativeSpeech();
      } catch {
        // ignore
      }
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }

    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== 'inactive'
    ) {
      mediaRecorderRef.current.stop();
    }
    setIsListening(false);
  }, []);

  const startMediaRecorderFallback = useCallback(async () => {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error(
          'Microphone access is not supported in this browser or context.'
        );
      }
      if (typeof MediaRecorder === 'undefined') {
        throw new Error(
          'Audio recording is not supported in this browser. Try typing or using Chrome/Edge.'
        );
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      recordedChunksRef.current = [];

      const mimeType = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/mp4')
          ? 'audio/mp4'
          : '';

      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordedChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
        mediaRecorderRef.current = null;
        setIsListening(false);

        const blob = new Blob(recordedChunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        recordedChunksRef.current = [];

        if (blob.size < 400) {
          setChatError(
            'Recording was too short. Tap the mic, speak clearly, then tap stop.'
          );
          return;
        }

        setIsTranscribing(true);
        try {
          const audioBase64 = await blobToBase64(blob);
          const res = await fetch('/api/transcribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              audioBase64,
              mimeType: blob.type || 'audio/webm',
              language: settingsRef.current.language,
            }),
          });

          let data: { text?: string; error?: string } = {};
          try {
            data = (await res.json()) as { text?: string; error?: string };
          } catch {
            // Non-JSON response
          }

          if (!res.ok) {
            throw new Error(
              data.error ||
                `Speech-to-text failed (HTTP ${res.status}). Please try again.`
            );
          }

          const transcript = (data.text || '').trim();
          if (transcript) {
            sendMessage(transcript, 'voice');
          } else {
            setChatError(
              'No speech was detected. Please tap the mic and speak clearly in Hindi or English.'
            );
          }
        } catch (err) {
          setChatError(
            err instanceof Error
              ? err.message
              : 'Voice transcription failed. Please try again.'
          );
        } finally {
          setIsTranscribing(false);
        }
      };

      recorder.start();
      setIsListening(true);
    } catch (err) {
      setIsListening(false);
      const rawMsg = err instanceof Error ? err.message : '';
      if (
        rawMsg.includes('Permission') ||
        rawMsg.includes('NotAllowedError')
      ) {
        setChatError(
          'Microphone permission was denied. Please allow microphone access in your browser settings.'
        );
      } else if (rawMsg.includes('NotFoundError')) {
        setChatError(
          'No microphone was found on this device. Please connect a microphone and try again.'
        );
      } else {
        setChatError(rawMsg || 'Unable to access microphone.');
      }
    }
  }, [sendMessage]);

  useEffect(() => {
    const w = window as MyraNativeWindow;
    w.__myraNativeSpeechStart = () => {
      setIsListening(true);
      setChatError(null);
    };
    w.__myraNativeSpeechPartial = (text: string) => {
      setInterimTranscript(text);
    };
    w.__myraNativeSpeechResult = (text: string) => {
      setIsListening(false);
      setInterimTranscript('');
      const cleaned = text.trim();
      if (cleaned) {
        sendMessage(cleaned, 'voice');
      }
    };
    w.__myraNativeSpeechError = (message: string) => {
      setIsListening(false);
      setInterimTranscript('');
      if (message) {
        setChatError(message);
      }
    };
    return () => {
      delete w.__myraNativeSpeechStart;
      delete w.__myraNativeSpeechPartial;
      delete w.__myraNativeSpeechResult;
      delete w.__myraNativeSpeechError;
    };
  }, [sendMessage]);

  const startVoiceInput = useCallback(async () => {
    if (isListening || isStreaming || isTranscribing) return;
    stopSpeaking();
    setChatError(null);
    setInterimTranscript('');

    // Use native Android SpeechRecognizer when running inside MYRA Android APK
    const nativeBridge = (window as MyraNativeWindow).MyraNative;
    if (
      nativeBridge?.isNativeApp?.() &&
      nativeBridge?.isNativeSpeechAvailable?.() &&
      nativeBridge?.startNativeSpeech
    ) {
      const langTag = settingsRef.current.language === 'hi' ? 'hi-IN' : 'en-IN';
      nativeBridge.startNativeSpeech(langTag);
      return;
    }

    const RecognitionCtor = getSpeechRecognitionConstructor();

    if (RecognitionCtor) {
      try {
        const rec = new RecognitionCtor();
        recognitionRef.current = rec;
        rec.continuous = false;
        rec.interimResults = true;
        rec.lang = settingsRef.current.language === 'hi' ? 'hi-IN' : 'en-IN';

        let finalTranscript = '';
        let fallbackTriggered = false;

        rec.onstart = () => {
          setIsListening(true);
        };

        rec.onresult = (event) => {
          let interim = '';
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const res = event.results[i];
            if (res.isFinal) {
              finalTranscript += res[0].transcript + ' ';
            } else {
              interim += res[0].transcript;
            }
          }
          setInterimTranscript((finalTranscript + interim).trim());
        };

        rec.onerror = (event) => {
          setIsListening(false);
          recognitionRef.current = null;
          if (
            event.error === 'not-allowed' ||
            event.error === 'service-not-allowed'
          ) {
            setChatError(
              'Microphone permission was denied. Please enable microphone access to speak to MYRA.'
            );
          } else if (event.error === 'audio-capture') {
            setChatError(
              'No microphone was detected. Check that your mic is connected and not used by another app.'
            );
          } else if (event.error === 'no-speech') {
            setChatError(
              'No speech was heard. Tap the mic and speak clearly in Hindi or English.'
            );
          } else if (event.error === 'network') {
            // Browser speech service unavailable — fall back seamlessly to server Gemini transcription
            fallbackTriggered = true;
            startMediaRecorderFallback();
          } else if (event.error !== 'aborted') {
            setChatError(
              `Voice input could not complete (${event.error}). Please try again.`
            );
          }
        };

        rec.onend = () => {
          setIsListening(false);
          recognitionRef.current = null;
          const spoken = finalTranscript.trim();
          setInterimTranscript('');
          if (spoken && !fallbackTriggered) {
            sendMessage(spoken, 'voice');
          }
        };

        rec.start();
        return;
      } catch {
        // Fall through to MediaRecorder fallback below
      }
    }

    await startMediaRecorderFallback();
  }, [
    isListening,
    isStreaming,
    isTranscribing,
    sendMessage,
    startMediaRecorderFallback,
    stopSpeaking,
  ]);

  useEffect(() => {
    startVoiceInputRef.current = () => {
      startVoiceInput();
    };
  }, [startVoiceInput]);

  const handleToggleVoiceInput = useCallback(() => {
    if (isListening) {
      stopVoiceInput();
    } else {
      startVoiceInput();
    }
  }, [isListening, startVoiceInput, stopVoiceInput]);

  // Honest foreground-only "Hey Myra" wake phrase listener
  const wakeWord = useWakeWord({
    enabled: settings.wakeWordEnabled,
    paused:
      isLiveRunning ||
      isListening ||
      isStreaming ||
      isTranscribing ||
      Boolean(speakingMessageId) ||
      Boolean(loadingAudioMessageId),
    onWakeDetected: (commandText) => {
      setActiveView('chat');
      if (commandText) {
        sendMessage(commandText, 'voice');
      } else {
        window.setTimeout(() => {
          startVoiceInputRef.current();
        }, 250);
      }
    },
  });

  const handleNewConversation = useCallback(() => {
    stopSpeaking();
    stopVoiceInput();
    if (isLiveRunning) {
      liveVoice.stopSession();
    }
    const fresh = createEmptyConversation();
    setConversations((prev) => [fresh, ...prev]);
    setActiveConversationId(fresh.id);
    setActiveView('chat');
    setMobileMenuOpen(false);
    setChatError(null);
  }, [isLiveRunning, liveVoice, stopSpeaking, stopVoiceInput]);

  const handleSelectConversation = useCallback(
    (id: string) => {
      stopSpeaking();
      setActiveConversationId(id);
      setActiveView('chat');
      setMobileMenuOpen(false);
    },
    [stopSpeaking]
  );

  const handleDeleteConversation = useCallback(
    (id: string, e: React.MouseEvent) => {
      e.stopPropagation();
      setConversations((prev) => {
        const remaining = prev.filter((c) => c.id !== id);
        if (remaining.length === 0) {
          const fresh = createEmptyConversation();
          setActiveConversationId(fresh.id);
          return [fresh];
        }
        if (activeConversationIdRef.current === id) {
          setActiveConversationId(remaining[0].id);
        }
        return remaining;
      });
    },
    []
  );

  const handleClearAllConversations = useCallback(() => {
    stopSpeaking();
    const fresh = createEmptyConversation();
    setConversations([fresh]);
    setActiveConversationId(fresh.id);
  }, [stopSpeaking]);

  const handlePreviewVoice = useCallback(() => {
    const sample =
      settings.language === 'hi'
        ? 'नमस्ते! मैं मायरा हूँ। मैं हिन्दी और अंग्रेज़ी दोनों में आपकी मदद कर सकती हूँ।'
        : settings.language === 'hinglish'
          ? 'Namaste! Main MYRA hoon. Aap mujhse Hindi ya English mein kuch bhi pooch sakte hain.'
          : 'Hello! I am MYRA, your bilingual assistant. नमस्ते, बताइए आज मैं आपकी क्या मदद कर सकती हूँ?';
    speakText(sample, 'voice-preview', { isPreview: true });
  }, [settings.language, speakText]);

  const navigateTo = useCallback(
    (view: ActiveView) => {
      if (view !== 'live' && isLiveRunning) {
        liveVoice.stopSession();
      }
      setActiveView(view);
      setMobileMenuOpen(false);
    },
    [isLiveRunning, liveVoice]
  );

  const navItems: Array<{
    id: ActiveView;
    label: string;
    icon: typeof MessageSquare;
  }> = [
    { id: 'chat', label: 'Chat', icon: MessageSquare },
    { id: 'live', label: 'Live Voice', icon: Radio },
    { id: 'capabilities', label: 'Capabilities', icon: Info },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col">
      <div className="p-4">
        <button
          type="button"
          onClick={handleNewConversation}
          className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 text-white dark:text-zinc-950 px-4 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          New conversation
        </button>
      </div>

      {/* Mobile Navigation Links inside Drawer */}
      <nav className="px-3 pb-3 space-y-1 md:hidden" aria-label="Primary navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigateTo(item.id)}
              className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-zinc-200/80 dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50'
                  : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              {item.label}
            </button>
          );
        })}
        <div className="my-2 border-t border-zinc-200/80 dark:border-zinc-800/80" />
      </nav>

      {/* Saved Conversations List */}
      <div className="px-4 pb-2 text-xs font-medium text-zinc-500 dark:text-zinc-400">
        Recent Conversations
      </div>
      <div className="flex-1 overflow-y-auto px-3 pb-4 space-y-1">
        {conversations.map((conv) => {
          const isSelected =
            conv.id === activeConversation?.id && activeView === 'chat';
          return (
            <div
              key={conv.id}
              onClick={() => handleSelectConversation(conv.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleSelectConversation(conv.id);
                }
              }}
              className={`group flex min-h-[44px] items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-zinc-200/80 dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 font-medium'
                  : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900'
              }`}
            >
              <span className="truncate">{conv.title}</span>
              <button
                type="button"
                aria-label={`Delete ${conv.title}`}
                onClick={(e) => handleDeleteConversation(conv.id, e)}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-400 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 hover:bg-zinc-200 dark:hover:bg-zinc-700 hover:text-zinc-900 dark:hover:text-zinc-100 transition-opacity cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Quiet Local Status Summary + App Install & Project Export */}
      <div className="border-t border-zinc-200/80 dark:border-zinc-800/80 p-4 text-xs text-zinc-500 dark:text-zinc-400 space-y-2">
        <PWAInstallButton compact />
        <ProjectZipButton compact />
        <div className="space-y-1 pt-1">
          <p className="truncate">
            Voice:{' '}
            <span className="text-zinc-800 dark:text-zinc-200 font-medium">
              {settings.voice === 'gemini-kore'
                ? 'Kore (Warm)'
                : settings.voice === 'gemini-zephyr'
                  ? 'Zephyr (Bright)'
                  : 'Browser Voice'}
            </span>
          </p>
          <p className="truncate">
            Language:{' '}
            <span className="text-zinc-800 dark:text-zinc-200 font-medium">
              {settings.language === 'auto'
                ? 'Auto (Hindi + English)'
                : settings.language === 'hi'
                  ? 'हिन्दी'
                  : settings.language === 'hinglish'
                    ? 'Hinglish'
                    : 'English'}
            </span>
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-[#F8F9FA] dark:bg-[#0E1114] text-zinc-900 dark:text-zinc-100">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="shrink-0 h-14 border-b border-zinc-200/80 dark:border-zinc-800/80 bg-white/90 dark:bg-[#12161B]/90 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-8 z-30">
        {/* Zone 1: Brand wordmark (plus mobile menu icon on small screens) */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open conversations and navigation"
            className="flex lg:hidden h-10 w-10 -ml-2 items-center justify-center rounded-xl text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => navigateTo('chat')}
            className="font-display text-lg font-bold tracking-tight text-zinc-950 dark:text-zinc-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            MYRA
          </button>
        </div>

        {/* Zone 2: 4 clean single-line text navigation links */}
        <nav
          className="hidden md:flex items-center gap-7 text-sm font-medium"
          aria-label="Main navigation"
        >
          {navItems.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'text-teal-700 dark:text-teal-400'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                }`}
              >
                {item.label}
                {active && (
                  <span className="absolute inset-x-0 -bottom-[17px] h-0.5 bg-teal-700 dark:bg-teal-400" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary contextual CTA */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => navigateTo(activeView === 'live' ? 'chat' : 'live')}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 text-white dark:text-zinc-900 px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {activeView === 'live' ? 'Back to Chat' : 'Live Voice'}
          </button>
        </div>
      </header>

      {/* Main Content Shell: Desktop Sidebar + Active Stage */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Desktop Persistent Sidebar */}
        <aside className="hidden lg:flex w-[272px] shrink-0 flex-col border-r border-zinc-200/80 dark:border-zinc-800/80 bg-white/60 dark:bg-[#12161B]/60">
          {renderSidebarContent()}
        </aside>

        {/* Mobile Slide-Over Navigation & History Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-black/45 backdrop-blur-xs"
              onClick={() => setMobileMenuOpen(false)}
              aria-hidden="true"
            />
            <aside className="relative flex w-[290px] max-w-[85vw] flex-col bg-white dark:bg-[#12161B] shadow-2xl">
              <div className="flex h-14 items-center justify-between border-b border-zinc-200/80 dark:border-zinc-800/80 px-4">
                <span className="font-display text-lg font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
                  MYRA
                </span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close menu"
                  className="flex h-10 w-10 items-center justify-center rounded-xl text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="flex-1 min-h-0 overflow-hidden">
                {renderSidebarContent()}
              </div>
            </aside>
          </div>
        )}

        {/* Active Stage */}
        <main className="flex flex-1 min-w-0 flex-col overflow-hidden">
          {activeView === 'chat' && (
            <ChatView
              messages={activeConversation?.messages || []}
              isStreaming={isStreaming}
              isListening={isListening}
              isTranscribing={isTranscribing}
              interimTranscript={interimTranscript}
              speakingMessageId={speakingMessageId}
              loadingAudioMessageId={loadingAudioMessageId}
              error={chatError}
              wakeWordActive={wakeWord.active}
              onDismissError={() => setChatError(null)}
              onSendMessage={sendMessage}
              onToggleVoiceInput={handleToggleVoiceInput}
              onSpeakMessage={(msg) => speakText(msg.text, msg.id)}
              onStopSpeaking={stopSpeaking}
              onOpenLiveVoice={() => navigateTo('live')}
            />
          )}

          {activeView === 'live' && (
            <LiveVoiceView
              status={liveVoice.status}
              error={liveVoice.error}
              muted={liveVoice.muted}
              inputLevel={liveVoice.inputLevel}
              outputLevel={liveVoice.outputLevel}
              transcripts={liveVoice.transcripts}
              language={settings.language}
              voice={settings.voice}
              isDark={settings.theme === 'dark'}
              onStart={liveVoice.startSession}
              onStop={liveVoice.stopSession}
              onToggleMute={liveVoice.toggleMute}
              onInterrupt={liveVoice.interruptMyra}
              onClearTranscripts={liveVoice.clearTranscripts}
              onChangeLanguage={(lang) => updateSettings({ language: lang })}
              onChangeVoice={(v) => updateSettings({ voice: v })}
            />
          )}

          {activeView === 'capabilities' && (
            <CapabilitiesView
              wakeWordEnabled={settings.wakeWordEnabled}
              onGoToLive={() => navigateTo('live')}
              onGoToSettings={() => navigateTo('settings')}
            />
          )}

          {activeView === 'settings' && (
            <SettingsView
              settings={settings}
              conversationCount={conversations.length}
              wakeWordActive={wakeWord.active}
              wakeWordError={wakeWord.lastError}
              isPreviewingVoice={isPreviewingVoice}
              onUpdateSettings={updateSettings}
              onPreviewVoice={handlePreviewVoice}
              onStopPreview={stopSpeaking}
              onClearAllConversations={handleClearAllConversations}
            />
          )}
        </main>
      </div>
    </div>
  );
}
