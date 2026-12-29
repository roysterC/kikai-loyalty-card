let audio: AudioContext | undefined;

/** Browsers only allow sound after a press, so this is called from the Start button. */
export function allowSound() {
  try {
    audio ??= new AudioContext();
    void audio.resume();
  } catch {}
}

/** Heard across a counter without looking: two notes up for a stamp, three for a reward, one low for no. */
const TUNES = { stamp: [660, 990], reward: [660, 880, 1320], no: [240] };

export function sound(tune: keyof typeof TUNES) {
  navigator.vibrate?.(tune === "no" ? [60, 60, 60] : 80);
  if (!audio) return;
  const now = audio.currentTime;
  TUNES[tune].forEach((pitch, i) => {
    const at = now + i * 0.11;
    const [note, volume] = [audio!.createOscillator(), audio!.createGain()];
    note.frequency.value = pitch;
    note.type = tune === "no" ? "triangle" : "sine";
    volume.gain.setValueAtTime(0, at);
    volume.gain.linearRampToValueAtTime(0.25, at + 0.01);
    volume.gain.exponentialRampToValueAtTime(0.001, at + 0.28);
    note.connect(volume).connect(audio!.destination);
    note.start(at);
    note.stop(at + 0.3);
  });
}
