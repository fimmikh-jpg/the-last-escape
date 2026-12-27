import type { LanguageMode } from '../types/game';

/**
 * Offline SpeechSynthesis wrapper using device-local TTS voices.
 * Never makes any network requests or cloud API calls.
 */
class OfflineSpeechEngine {
  public isSupported(): boolean {
    return typeof window !== 'undefined' && 'speechSynthesis' in window;
  }

  public stop(): void {
    if (!this.isSupported()) return;
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore browser voice cancellation quirks
    }
  }

  public pause(): void {
    if (!this.isSupported()) return;
    try {
      window.speechSynthesis.pause();
    } catch {
      // ignore
    }
  }

  public resume(): void {
    if (!this.isSupported()) return;
    try {
      window.speechSynthesis.resume();
    } catch {
      // ignore
    }
  }

  public speak(
    text: string,
    options: {
      rate?: number;
      language?: LanguageMode;
      onEnd?: () => void;
      onError?: () => void;
    } = {},
  ): boolean {
    if (!this.isSupported()) return false;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = options.rate ?? 1;
      utter.pitch = 0.96;
      const desiredLang = options.language === 'ur' ? 'ur-PK' : 'en-US';
      utter.lang = desiredLang;

      const voices = window.speechSynthesis.getVoices();
      const match =
        voices.find((v) =>
          v.lang.toLowerCase().startsWith(desiredLang.slice(0, 2)),
        ) ||
        voices.find((v) => v.lang.toLowerCase().startsWith('en'));
      if (match) utter.voice = match;

      utter.onend = () => options.onEnd?.();
      utter.onerror = () => options.onError?.();
      window.speechSynthesis.speak(utter);
      return true;
    } catch {
      options.onError?.();
      return false;
    }
  }
}

export const speechEngine = new OfflineSpeechEngine();
