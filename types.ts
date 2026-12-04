export type LanguageMode = 'auto' | 'en' | 'hi' | 'hinglish';

export type VoiceEngine = 'gemini-kore' | 'gemini-zephyr' | 'browser';

export type ActiveView = 'chat' | 'live' | 'capabilities' | 'settings';

export interface Message {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: number;
  source?: 'text' | 'voice' | 'live';
}

export interface Conversation {
  id: string;
  title: string;
  updatedAt: number;
  messages: Message[];
}

export interface MyraSettings {
  language: LanguageMode;
  voice: VoiceEngine;
  autoSpeakReplies: boolean;
  continuousVoiceChat: boolean;
  wakeWordEnabled: boolean;
  theme: 'light' | 'dark';
}

export type LiveSessionStatus = 'idle' | 'connecting' | 'listening' | 'speaking' | 'error';

export interface LiveTranscriptItem {
  id: string;
  role: 'user' | 'model';
  text: string;
  isFinal: boolean;
  timestamp: number;
}
