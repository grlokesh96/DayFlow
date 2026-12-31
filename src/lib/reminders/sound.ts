import type { ReminderSoundId } from "../../types/reminders";

let audioContext: AudioContext | null = null;
let activeNodes: OscillatorNode[] = [];
let activeGains: GainNode[] = [];

function getContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Context =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Context) return null;
  if (!audioContext) audioContext = new Context();
  return audioContext;
}

export function stopReminderSound(): void {
  for (const node of activeNodes) {
    try {
      node.stop();
    } catch {
      // Already stopped.
    }
  }
  for (const gain of activeGains) {
    try {
      gain.disconnect();
    } catch {
      // Already disconnected.
    }
  }
  activeNodes = [];
  activeGains = [];
}

interface Tone {
  frequency: number;
  start: number;
  duration: number;
  type?: OscillatorType;
}

function tonesFor(soundId: ReminderSoundId): Tone[] {
  if (soundId === "bell") {
    return [
      { frequency: 880, start: 0, duration: 0.7, type: "sine" },
      { frequency: 1320, start: 0.03, duration: 0.55, type: "sine" },
    ];
  }
  if (soundId === "pulse") {
    return [
      { frequency: 440, start: 0, duration: 0.16, type: "triangle" },
      { frequency: 440, start: 0.24, duration: 0.16, type: "triangle" },
      { frequency: 660, start: 0.48, duration: 0.22, type: "triangle" },
    ];
  }
  return [
    { frequency: 523.25, start: 0, duration: 0.45, type: "sine" },
    { frequency: 659.25, start: 0.16, duration: 0.45, type: "sine" },
    { frequency: 783.99, start: 0.32, duration: 0.5, type: "sine" },
  ];
}

/**
 * Play a locally generated alert. No audio files or network requests.
 * Returns false when the browser has not allowed audio yet.
 */
export async function playReminderSound(
  soundId: ReminderSoundId,
  volume: number,
): Promise<boolean> {
  const context = getContext();
  if (!context) return false;
  try {
    if (context.state === "suspended") {
      await context.resume();
    }
    if (context.state !== "running") return false;
    stopReminderSound();
    const now = context.currentTime;
    for (const tone of tonesFor(soundId)) {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = tone.type ?? "sine";
      oscillator.frequency.value = tone.frequency;
      const start = now + tone.start;
      const end = start + tone.duration;
      const level = Math.min(1, Math.max(0, volume)) * 0.14;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(level, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, end);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(start);
      oscillator.stop(end + 0.02);
      activeNodes.push(oscillator);
      activeGains.push(gain);
    }
    return true;
  } catch {
    return false;
  }
}

/** Resume/create audio from an explicit user gesture (preview, timer start). */
export async function primeAudio(): Promise<boolean> {
  const context = getContext();
  if (!context) return false;
  try {
    if (context.state === "suspended") await context.resume();
    return context.state === "running";
  } catch {
    return false;
  }
}