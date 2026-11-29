type SoundCue = 'move' | 'check';

type AudioWindow = Window & { webkitAudioContext?: typeof AudioContext };

let context: AudioContext | null = null;

// Контекст создаём только из обработчика действия пользователя.
export function unlockSound(): void {
  if (typeof window === 'undefined') return;
  if (!context) {
    const AudioContextClass =
      window.AudioContext ?? (window as AudioWindow).webkitAudioContext;
    if (!AudioContextClass) return;
    context = new AudioContextClass();
  }
  if (context.state === 'suspended') void context.resume();
}

export function playSound(cue: SoundCue): void {
  const audio = context;
  if (!audio || audio.state !== 'running') return;

  const at = audio.currentTime;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = 'sine';
  oscillator.frequency.setValueAtTime(cue === 'check' ? 880 : 440, at);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(0.08, at + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.09);
  oscillator.connect(gain);
  gain.connect(audio.destination);
  oscillator.start(at);
  oscillator.stop(at + 0.1);
}
