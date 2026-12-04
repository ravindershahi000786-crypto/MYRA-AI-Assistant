import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  LanguageMode,
  LiveSessionStatus,
  LiveTranscriptItem,
  Message,
  VoiceEngine,
} from '../types';
import {
  base64Pcm24kToFloat32,
  computeRms,
  downsampleTo16kPcm,
  int16ToBase64,
} from '../utils/audio';

interface UseLiveVoiceOptions {
  language: LanguageMode;
  voice: VoiceEngine;
  recentMessages: Message[];
  onTurnComplete: (userText: string, modelText: string) => void;
}

export function useLiveVoice({
  language,
  voice,
  recentMessages,
  onTurnComplete,
}: UseLiveVoiceOptions) {
  const [status, setStatus] = useState<LiveSessionStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [inputLevel, setInputLevel] = useState(0);
  const [outputLevel, setOutputLevel] = useState(0);
  const [transcripts, setTranscripts] = useState<LiveTranscriptItem[]>([]);

  const wsRef = useRef<WebSocket | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const mutedRef = useRef(false);
  const nextStartTimeRef = useRef(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());

  // Accumulate current turn text so it saves cleanly to conversation memory
  const currentUserTextRef = useRef('');
  const currentModelTextRef = useRef('');
  const onTurnCompleteRef = useRef(onTurnComplete);

  useEffect(() => {
    onTurnCompleteRef.current = onTurnComplete;
  }, [onTurnComplete]);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  const stopAllPlayback = useCallback(() => {
    activeSourcesRef.current.forEach((src) => {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // already stopped
      }
    });
    activeSourcesRef.current.clear();
    if (outputCtxRef.current) {
      nextStartTimeRef.current = outputCtxRef.current.currentTime;
    } else {
      nextStartTimeRef.current = 0;
    }
    setOutputLevel(0);
  }, []);

  const cleanup = useCallback(() => {
    stopAllPlayback();

    if (processorRef.current) {
      processorRef.current.onaudioprocess = null;
      try {
        processorRef.current.disconnect();
      } catch {
        // ignore
      }
      processorRef.current = null;
    }

    if (sourceRef.current) {
      try {
        sourceRef.current.disconnect();
      } catch {
        // ignore
      }
      sourceRef.current = null;
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }

    if (inputCtxRef.current) {
      inputCtxRef.current.close().catch(() => {});
      inputCtxRef.current = null;
    }

    if (outputCtxRef.current) {
      outputCtxRef.current.close().catch(() => {});
      outputCtxRef.current = null;
    }

    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }

    setInputLevel(0);
    setOutputLevel(0);
  }, [stopAllPlayback]);

  const scheduleOutputAudio = useCallback((base64Pcm: string) => {
    const ctx = outputCtxRef.current;
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const float32 = base64Pcm24kToFloat32(base64Pcm);
    if (float32.length === 0) return;

    const rms = computeRms(float32);
    setOutputLevel(Math.min(1, rms * 4.5));

    const buffer = ctx.createBuffer(1, float32.length, 24000);
    buffer.getChannelData(0).set(float32);

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(ctx.destination);

    const now = ctx.currentTime;
    const startAt = Math.max(now + 0.015, nextStartTimeRef.current);
    nextStartTimeRef.current = startAt + buffer.duration;

    activeSourcesRef.current.add(src);
    setStatus('speaking');

    src.onended = () => {
      activeSourcesRef.current.delete(src);
      if (activeSourcesRef.current.size === 0) {
        setOutputLevel(0);
        setStatus((prev) => (prev === 'speaking' ? 'listening' : prev));
      }
    };

    src.start(startAt);
  }, []);

  const upsertLiveTranscript = useCallback(
    (role: 'user' | 'model', chunk: string, isFinal: boolean) => {
      setTranscripts((prev) => {
        const next = [...prev];
        const last = next[next.length - 1];
        if (last && last.role === role && !last.isFinal) {
          next[next.length - 1] = {
            ...last,
            text: last.text + chunk,
            isFinal,
          };
        } else if (chunk.trim()) {
          next.push({
            id: `${role}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            role,
            text: chunk,
            isFinal,
            timestamp: Date.now(),
          });
        }
        return next.slice(-24);
      });
    },
    []
  );

  const finalizeLiveTurn = useCallback(() => {
    const uText = currentUserTextRef.current.trim();
    const mText = currentModelTextRef.current.trim();

    setTranscripts((prev) => prev.map((item) => ({ ...item, isFinal: true })));

    if (uText || mText) {
      onTurnCompleteRef.current(uText, mText);
    }

    currentUserTextRef.current = '';
    currentModelTextRef.current = '';
  }, []);

  const startSession = useCallback(async () => {
    cleanup();
    setError(null);
    setStatus('connecting');
    setMuted(false);
    mutedRef.current = false;
    currentUserTextRef.current = '';
    currentModelTextRef.current = '';

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error(
          'Microphone access is not available in this browser or context.'
        );
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
      });
      streamRef.current = stream;

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;

      const inputCtx = new AudioCtx({ sampleRate: 16000 });
      const outputCtx = new AudioCtx({ sampleRate: 24000 });
      inputCtxRef.current = inputCtx;
      outputCtxRef.current = outputCtx;
      nextStartTimeRef.current = outputCtx.currentTime;

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/api/live`);
      wsRef.current = ws;

      ws.onopen = () => {
        const voiceName = voice === 'gemini-zephyr' ? 'Zephyr' : 'Kore';
        ws.send(
          JSON.stringify({
            type: 'setup',
            voiceName,
            language,
            recentHistory: recentMessages.slice(-8).map((m) => ({
              role: m.role,
              text: m.text,
            })),
          })
        );
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data as string) as {
            type?: string;
            data?: string;
            text?: string;
            message?: string;
          };

          if (msg.type === 'ready') {
            setStatus('listening');

            const source = inputCtx.createMediaStreamSource(stream);
            const processor = inputCtx.createScriptProcessor(4096, 1, 1);
            sourceRef.current = source;
            processorRef.current = processor;

            // Connect through zero-gain node to avoid mic echo while keeping ScriptProcessor alive
            const silentGain = inputCtx.createGain();
            silentGain.gain.value = 0;

            processor.onaudioprocess = (audioEvent) => {
              if (mutedRef.current) {
                setInputLevel(0);
                return;
              }
              const channelData = audioEvent.inputBuffer.getChannelData(0);
              const rms = computeRms(channelData);
              setInputLevel(Math.min(1, rms * 5.2));

              if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
                const pcm16k = downsampleTo16kPcm(
                  channelData,
                  inputCtx.sampleRate
                );
                const base64 = int16ToBase64(pcm16k);
                wsRef.current.send(
                  JSON.stringify({ type: 'audio', data: base64 })
                );
              }
            };

            source.connect(processor);
            processor.connect(silentGain);
            silentGain.connect(inputCtx.destination);
            return;
          }

          if (msg.type === 'audio' && msg.data) {
            scheduleOutputAudio(msg.data);
            return;
          }

          if (msg.type === 'interrupted') {
            stopAllPlayback();
            setStatus('listening');
            return;
          }

          if (msg.type === 'inputTranscript' && msg.text) {
            currentUserTextRef.current += msg.text;
            upsertLiveTranscript('user', msg.text, false);
            return;
          }

          if (msg.type === 'outputTranscript' && msg.text) {
            currentModelTextRef.current += msg.text;
            upsertLiveTranscript('model', msg.text, false);
            return;
          }

          if (msg.type === 'turnComplete') {
            finalizeLiveTurn();
            return;
          }

          if (msg.type === 'error') {
            setError(msg.message || 'Live voice session encountered an error.');
            setStatus('error');
            cleanup();
            return;
          }

          if (msg.type === 'closed') {
            setStatus((prev) => (prev === 'error' ? prev : 'idle'));
            cleanup();
          }
        } catch {
          // ignore malformed messages
        }
      };

      ws.onerror = () => {
        setError(
          'Could not connect to MYRA Live voice server. Please check your connection and try again.'
        );
        setStatus('error');
        cleanup();
      };

      ws.onclose = () => {
        setStatus((prev) => (prev === 'error' ? prev : 'idle'));
      };
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Could not start hands-free live voice session.';
      setError(
        msg.includes('Permission') || msg.includes('NotAllowedError')
          ? 'Microphone permission was denied. Please allow microphone access in your browser settings.'
          : msg
      );
      setStatus('error');
      cleanup();
    }
  }, [
    cleanup,
    finalizeLiveTurn,
    language,
    recentMessages,
    scheduleOutputAudio,
    stopAllPlayback,
    upsertLiveTranscript,
    voice,
  ]);

  const stopSession = useCallback(() => {
    finalizeLiveTurn();
    cleanup();
    setStatus('idle');
    setError(null);
  }, [cleanup, finalizeLiveTurn]);

  const toggleMute = useCallback(() => {
    setMuted((prev) => !prev);
  }, []);

  const interruptMyra = useCallback(() => {
    stopAllPlayback();
    setStatus((prev) => (prev === 'speaking' ? 'listening' : prev));
  }, [stopAllPlayback]);

  const clearTranscripts = useCallback(() => {
    setTranscripts([]);
  }, []);

  useEffect(() => {
    return () => {
      cleanup();
    };
  }, [cleanup]);

  return {
    status,
    error,
    muted,
    inputLevel,
    outputLevel,
    transcripts,
    startSession,
    stopSession,
    toggleMute,
    interruptMyra,
    clearTranscripts,
  };
}
