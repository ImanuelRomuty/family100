"use client";

import { useCallback } from "react";

import { useUiStore } from "@/stores/ui-store";

export type SoundCue = "correct" | "wrong" | "strike" | "roundComplete" | "winner";

type AudioContextCtor = typeof AudioContext;

function getAudioContextCtor(): AudioContextCtor | null {
  if (typeof window === "undefined") return null;
  const candidate =
    window.AudioContext ??
    (window as typeof window & { webkitAudioContext?: AudioContextCtor }).webkitAudioContext;
  return candidate ?? null;
}

/**
 * Tiny synthesised sound-effects engine (Web Audio). No audio files are needed,
 * so the sounds also work offline and do not block animations or input.
 */
class SoundEffectEngine {
  private context: AudioContext | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (this.context) return this.context;

    const Ctor = getAudioContextCtor();
    if (!Ctor) return null;

    try {
      this.context = new Ctor();
      return this.context;
    } catch {
      return null;
    }
  }

  private tone(
    context: AudioContext,
    frequency: number,
    startOffset: number,
    duration: number,
    options: { type?: OscillatorType; volume?: number; endFrequency?: number } = {},
  ): void {
    const { type = "sine", volume = 0.08, endFrequency } = options;
    const startedAt = context.currentTime + startOffset;
    const oscillator = context.createOscillator();
    const gain = context.createGain();

    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, startedAt);
    if (endFrequency) {
      oscillator.frequency.exponentialRampToValueAtTime(
        Math.max(20, endFrequency),
        startedAt + duration,
      );
    }

    gain.gain.setValueAtTime(0.0001, startedAt);
    gain.gain.exponentialRampToValueAtTime(volume, startedAt + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, startedAt + duration);

    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(startedAt);
    oscillator.stop(startedAt + duration + 0.04);
  }

  play(cue: SoundCue): void {
    const context = this.ensureContext();
    if (!context) return;

    if (context.state === "suspended") {
      void context.resume().catch(() => undefined);
    }

    switch (cue) {
      case "correct": {
        this.tone(context, 659.25, 0, 0.18, { type: "triangle", volume: 0.09 });
        this.tone(context, 783.99, 0.1, 0.2, { type: "triangle", volume: 0.09 });
        this.tone(context, 1046.5, 0.2, 0.32, { type: "triangle", volume: 0.1 });
        break;
      }
      case "wrong": {
        this.tone(context, 196, 0, 0.18, {
          type: "sawtooth",
          volume: 0.07,
          endFrequency: 146.83,
        });
        this.tone(context, 146.83, 0.19, 0.24, {
          type: "sawtooth",
          volume: 0.06,
          endFrequency: 110,
        });
        break;
      }
      case "strike": {
        this.tone(context, 123.47, 0, 0.5, { type: "square", volume: 0.055 });
        this.tone(context, 130.81, 0, 0.5, { type: "sawtooth", volume: 0.045 });
        this.tone(context, 61.74, 0.04, 0.52, { type: "sine", volume: 0.1 });
        break;
      }
      case "roundComplete": {
        [523.25, 659.25, 783.99, 1046.5].forEach((frequency, index) => {
          this.tone(context, frequency, index * 0.09, 0.36, {
            type: "triangle",
            volume: 0.085,
          });
        });
        this.tone(context, 261.63, 0.3, 0.65, { type: "sine", volume: 0.06 });
        break;
      }
      case "winner": {
        const melody = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.51];
        melody.forEach((frequency, index) => {
          this.tone(context, frequency, index * 0.14, 0.3, {
            type: "triangle",
            volume: 0.09,
          });
        });
        [261.63, 329.63, 392].forEach((frequency) => {
          this.tone(context, frequency, 0.98, 0.9, { type: "sine", volume: 0.055 });
        });
        break;
      }
      default:
        break;
    }
  }
}

export const soundEngine = new SoundEffectEngine();

export function useSoundEffect(): (cue: SoundCue) => void {
  return useCallback((cue: SoundCue) => {
    if (!useUiStore.getState().soundEnabled) return;
    soundEngine.play(cue);
  }, []);
}

export function playIfEnabled(cue: SoundCue): void {
  if (!useUiStore.getState().soundEnabled) return;
  soundEngine.play(cue);
}
