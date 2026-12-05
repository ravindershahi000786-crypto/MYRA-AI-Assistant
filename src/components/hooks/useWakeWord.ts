import { useEffect, useRef, useState } from 'react';
import {
  getSpeechRecognitionConstructor,
  playWakeChime,
  type BrowserSpeechRecognition,
} from '../utils/audio';

interface UseWakeWordOptions {
  enabled: boolean;
  paused: boolean;
  onWakeDetected: (commandText: string) => void;
}

const WAKE_PATTERNS = [
  /(?:hey|hi|ok|okay|hello)\s+(?:myra|mira|mayra|maira|meera)\b[,\s]*(.*)/i,
  /\b(?:myra|mayra)\b[,\s]+(.+)/i,
  /(?:हे|हाय|ओके|हेलो)\s*(?:मायरा|मीरा|मैरा)[,\s।]*(.*)/i,
  /^(?:मायरा)[,\s।]*(.*)/i,
];

function extractWakeCommand(transcript: string): { matched: boolean; command: string } {
  const cleaned = transcript.trim();
  for (const regex of WAKE_PATTERNS) {
    const match = cleaned.match(regex);
    if (match) {
      return {
        matched: true,
        command: (match[1] || '').trim(),
      };
    }
  }
  return { matched: false, command: '' };
}

export function useWakeWord({
  enabled,
  paused,
  onWakeDetected,
}: UseWakeWordOptions) {
  const supported = Boolean(getSpeechRecognitionConstructor());
  const [active, setActive] = useState(false);
  const [lastError, setLastError] = useState<string | null>(null);

  const onWakeRef = useRef(onWakeDetected);
  const cooldownUntilRef = useRef(0);

  useEffect(() => {
    onWakeRef.current = onWakeDetected;
  }, [onWakeDetected]);

  useEffect(() => {
    if (!supported || !enabled || paused) {
      setActive(false);
      return;
    }

    const RecognitionCtor = getSpeechRecognitionConstructor();
    if (!RecognitionCtor) return;

    let recognition: BrowserSpeechRecognition | null = null;
    let shouldRestart = true;
    let restartTimer: number | null = null;

    const startListener = () => {
      if (!shouldRestart || document.visibilityState === 'hidden') return;

      try {
        recognition = new RecognitionCtor();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = 'en-IN';

        recognition.onstart = () => {
          setActive(true);
          setLastError(null);
        };

        recognition.onresult = (event) => {
          if (Date.now() < cooldownUntilRef.current) return;

          let latestFinal = '';
          let latestInterim = '';

          for (let i = event.resultIndex; i < event.results.length; i++) {
            const res = event.results[i];
            const piece = res[0]?.transcript || '';
            if (res.isFinal) {
              latestFinal += piece + ' ';
            } else {
              latestInterim += piece + ' ';
            }
          }

          const candidate = latestFinal.trim() || latestInterim.trim();
          if (!candidate) return;

          const { matched, command } = extractWakeCommand(candidate);
          if (matched) {
            // If user said "Hey Myra" + trailing command, wait briefly for final result;
            // if it's final or just the wake phrase alone, trigger immediately.
            if (latestFinal.trim() || !command) {
              cooldownUntilRef.current = Date.now() + 2200;
              shouldRestart = false;
              try {
                recognition?.stop();
              } catch {
                // ignore
              }
              playWakeChime();
              onWakeRef.current(command);
            }
          }
        };

        recognition.onerror = (event) => {
          if (
            event.error === 'not-allowed' ||
            event.error === 'service-not-allowed'
          ) {
            shouldRestart = false;
            setActive(false);
            setLastError(
              'Microphone permission is required for in-app "Hey Myra" detection.'
            );
          } else if (event.error !== 'no-speech' && event.error !== 'aborted') {
            setLastError(`Wake listener paused (${event.error}).`);
          }
        };

        recognition.onend = () => {
          setActive(false);
          if (shouldRestart && document.visibilityState !== 'hidden') {
            restartTimer = window.setTimeout(() => {
              startListener();
            }, 450);
          }
        };

        recognition.start();
      } catch {
        setActive(false);
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        try {
          recognition?.stop();
        } catch {
          // ignore
        }
      } else if (shouldRestart) {
        startListener();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    startListener();

    return () => {
      shouldRestart = false;
      document.removeEventListener('visibilitychange', handleVisibility);
      if (restartTimer !== null) {
        window.clearTimeout(restartTimer);
      }
      try {
        recognition?.abort();
      } catch {
        // ignore
      }
      setActive(false);
    };
  }, [enabled, paused, supported]);

  return {
    supported,
    active,
    lastError,
  };
}
