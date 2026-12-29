/**
 * The built-in sound bank.
 *
 * Every sound is synthesized on the page with the Web Audio API — oscillators
 * and gain envelopes only — so the package ships no audio bytes and carries no
 * third-party licence obligation. Each preset is a pure function of
 * (context, destination, start time); the master gain is applied by the caller.
 *
 * All presets stay under ~0.7 s: a notification, not a track.
 */

/** One named, playable sound. */
export interface SoundPreset {
  /** Stable id, stored in settings. */
  readonly id: string
  /** User-facing label in the settings panel. */
  readonly label: string
  /** Schedule the sound on `out` starting at `start` (context time). */
  readonly play: (context: AudioContext, out: GainNode, start: number) => void
}

/** One oscillator voice with a percussive envelope and an optional glide. */
interface ToneOptions {
  readonly type: OscillatorType
  /** Start frequency in Hz. */
  readonly freq: number
  /** Glide target in Hz; omit for a steady tone. */
  readonly to?: number
  /** Offset from the sound's start, in seconds. */
  readonly t: number
  /** Total envelope length, in seconds. */
  readonly dur: number
  /** Envelope peak, 0–1 before the master gain. */
  readonly peak: number
}

/** Schedule one enveloped oscillator into `out`. */
function tone(context: AudioContext, out: GainNode, o: ToneOptions): void {
  const oscillator = context.createOscillator()
  oscillator.type = o.type
  const voice = context.createGain()
  oscillator.frequency.setValueAtTime(o.freq, o.t)
  if (o.to !== undefined) oscillator.frequency.exponentialRampToValueAtTime(o.to, o.t + o.dur * 0.8)
  voice.gain.setValueAtTime(0.0001, o.t)
  voice.gain.exponentialRampToValueAtTime(o.peak, o.t + 0.012)
  voice.gain.exponentialRampToValueAtTime(0.0001, o.t + o.dur)
  oscillator.connect(voice).connect(out)
  oscillator.start(o.t)
  oscillator.stop(o.t + o.dur + 0.02)
}

/** The default: a descending two-tone doorbell chime with a soft bell shimmer. */
const DING_DONG: SoundPreset = {
  id: 'ding-dong',
  label: 'Ding-dong (doorbell, default)',
  play: (context, out, start) => {
    tone(context, out, { type: 'sine', freq: 987.77, t: start, dur: 0.5, peak: 0.8 })
    tone(context, out, { type: 'sine', freq: 1975.5, t: start, dur: 0.25, peak: 0.15 })
    tone(context, out, { type: 'sine', freq: 659.25, t: start + 0.3, dur: 0.65, peak: 0.8 })
    tone(context, out, { type: 'sine', freq: 1318.5, t: start + 0.3, dur: 0.3, peak: 0.15 })
  },
}

/** A short rising-falling blip: the classic bubble-pop. */
const POP: SoundPreset = {
  id: 'pop',
  label: 'Pop',
  play: (context, out, start) => {
    tone(context, out, { type: 'sine', freq: 540, to: 170, t: start, dur: 0.09, peak: 0.9 })
  },
}

/** An upward "blop" with a tiny glint on top. */
const BUBBLE: SoundPreset = {
  id: 'bubble',
  label: 'Bubble',
  play: (context, out, start) => {
    tone(context, out, { type: 'sine', freq: 280, to: 860, t: start, dur: 0.13, peak: 0.7 })
    tone(context, out, { type: 'sine', freq: 1200, t: start + 0.12, dur: 0.06, peak: 0.25 })
  },
}

/** Four quick high pings climbing an octave. */
const SPARKLE: SoundPreset = {
  id: 'sparkle',
  label: 'Sparkle',
  play: (context, out, start) => {
    const notes = [1046.5, 1318.5, 1568.0, 2093.0]
    notes.forEach((freq, i) => {
      tone(context, out, { type: 'sine', freq, t: start + i * 0.055, dur: 0.16, peak: 0.5 })
    })
  },
}

/** Two bird-like double chirps. */
const CHIRP: SoundPreset = {
  id: 'chirp',
  label: 'Chirp',
  play: (context, out, start) => {
    for (const base of [start, start + 0.12]) {
      tone(context, out, { type: 'sine', freq: 2500, to: 3300, t: base, dur: 0.05, peak: 0.5 })
      tone(context, out, { type: 'sine', freq: 3300, to: 2600, t: base + 0.06, dur: 0.05, peak: 0.5 })
    }
  },
}

/** The gentle two-note coin: a soft step up. */
const COIN: SoundPreset = {
  id: 'coin',
  label: 'Coin',
  play: (context, out, start) => {
    tone(context, out, { type: 'triangle', freq: 987.77, t: start, dur: 0.09, peak: 0.6 })
    tone(context, out, { type: 'triangle', freq: 1318.51, t: start + 0.09, dur: 0.28, peak: 0.6 })
  },
}

/** The bank, in display order. `ding-dong` first: it is the default. */
export const PRESETS: readonly SoundPreset[] = [DING_DONG, POP, BUBBLE, SPARKLE, CHIRP, COIN]

/** Every known preset id. */
export const PRESET_IDS: readonly string[] = PRESETS.map((preset) => preset.id)

/** The default preset id, used when settings hold nothing or something unknown. */
export const DEFAULT_PRESET_ID = 'ding-dong'

/**
 * Look a preset up by id, falling back to the default.
 * @param id - candidate preset id.
 * @returns the preset to play.
 */
export function findPreset(id: string): SoundPreset {
  return PRESETS.find((preset) => preset.id === id) ?? DING_DONG
}