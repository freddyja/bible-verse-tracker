import type { Language } from '../i18n/messages'
import { readVoicePrefs, type VoicePrefs, type VoiceStyle } from './prefs'

const utteranceLang: Record<Language, string> = {
  en: 'en-US',
  es: 'es-ES',
  pt: 'pt-BR',
}

/**
 * Pace and tone on top of the phone's own voice.
 * Pitch is the timbre shift; rate is the pace. Neither picks a different voice.
 */
const STYLE: Record<VoiceStyle, { rate: number; pitch: number }> = {
  calm: { rate: 0.82, pitch: 0.92 },
  clear: { rate: 0.96, pitch: 1 },
  warm: { rate: 0.9, pitch: 1.08 },
}

export function canSpeak(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window
}

/**
 * iPhone, iPad, and iPadOS (which reports a desktop Mac user agent).
 * Speech on these must start inside the tap. pause/resume is unreliable there.
 */
export function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent || ''
  if (/iPhone|iPad|iPod/.test(ua)) return true
  return navigator.platform === 'MacIntel' && (navigator.maxTouchPoints ?? 0) > 1
}

/** Chrome can stall a long utterance. The same nudge cuts iOS speech off. */
export function keepsSpeechAlive(): boolean {
  return !isIosDevice()
}

type PlaybackNavigator = Navigator & {
  audioSession?: { type?: string }
}

/**
 * Play speech even when the iPhone silent switch is on.
 * Browsers without the Audio Session API are left alone.
 */
export function preparePlaybackSession(): void {
  if (typeof navigator === 'undefined') return
  const session = (navigator as PlaybackNavigator).audioSession
  if (!session || typeof session.type !== 'string') return
  try {
    session.type = 'playback'
  } catch (error) {
    console.warn('Could not set audio session to playback', error)
  }
}

export function utteranceLanguage(language: Language): string {
  return utteranceLang[language]
}

/**
 * Stop current speech. Returns false when there is nothing to stop.
 * An idle cancel() makes some phones fire voiceschanged in a loop and
 * ignore later taps, including the language buttons in Settings.
 * Canceling also makes Chrome drop a speak queued in the same turn.
 */
export function cancelSpeech(): boolean {
  if (!canSpeak()) return false
  const synth = window.speechSynthesis
  try {
    if (!synth.speaking && !synth.pending) return false
    synth.cancel()
    return true
  } catch (error) {
    console.warn('speechSynthesis.cancel failed', error)
    return false
  }
}

export function ignoredSpeechError(error: string | undefined): boolean {
  return error === 'canceled' || error === 'interrupted' || error === 'cancelled'
}

const CANCEL_SETTLE_MS = 100
const CANCEL_GIVE_UP_MS = 400

/** How long to wait for onstart before telling the reader there was no sound. */
export const SPEECH_START_GRACE_MS = 1500

function speakNow(
  synth: SpeechSynthesis,
  utterance: SpeechSynthesisUtterance,
  onSpeakError: () => void,
  onQueued?: () => void,
) {
  try {
    if (synth.paused) synth.resume()
  } catch (error) {
    console.warn('speechSynthesis.resume failed', error)
  }
  try {
    synth.speak(utterance)
    onQueued?.()
  } catch (error) {
    console.warn('speechSynthesis.speak failed', error)
    onSpeakError()
  }
}

/**
 * Speak inside the current turn.
 * iOS drops speech that starts after a timer, so it always speaks now.
 * Chrome drops a speak queued in the same turn as cancel(), so only that
 * case waits for the queue to clear.
 */
export function speakWhenReady(
  utterance: SpeechSynthesisUtterance,
  isCurrent: () => boolean,
  onSpeakError: () => void,
  options?: { waitForCancel?: boolean; onQueued?: () => void },
): void {
  if (!canSpeak()) {
    onSpeakError()
    return
  }
  preparePlaybackSession()
  const synth = window.speechSynthesis
  const deferForCancel = Boolean(options?.waitForCancel) && !isIosDevice()
  if (!deferForCancel) {
    if (!isCurrent()) return
    speakNow(synth, utterance, onSpeakError, options?.onQueued)
    return
  }
  const settleMs = CANCEL_SETTLE_MS
  const started = Date.now()
  const step = () => {
    if (!isCurrent()) return
    let busy = false
    try {
      busy = Boolean(synth.speaking || synth.pending)
    } catch (error) {
      console.warn('speechSynthesis state failed', error)
      busy = false
    }
    const age = Date.now() - started
    if ((busy || age < settleMs) && age < CANCEL_GIVE_UP_MS) {
      window.setTimeout(step, 20)
      return
    }
    speakNow(synth, utterance, onSpeakError, options?.onQueued)
  }
  window.setTimeout(step, 0)
}

/**
 * Call onMissed if speech has not started when the timer fires.
 * The returned function cancels the watch.
 */
export function watchForSpeechStart(hasStarted: () => boolean, onMissed: () => void, graceMs = SPEECH_START_GRACE_MS): () => void {
  const timer = window.setTimeout(() => {
    if (!hasStarted()) onMissed()
  }, graceMs)
  return () => window.clearTimeout(timer)
}

/**
 * Silent utterance that unlocks iPhone and iPad speech during the tap.
 * Returns immediately. The real utterance is spoken by the caller, not after this ends.
 */
export function warmUpIosSpeech(language: Language): boolean {
  if (!isIosDevice() || !canSpeak()) return false
  preparePlaybackSession()
  try {
    const primer = new SpeechSynthesisUtterance(' ')
    applyVoice(primer, language)
    primer.volume = 0
    primer.onerror = (event) => {
      if (!ignoredSpeechError(event.error)) console.warn('Speech warm-up error', event.error)
    }
    window.speechSynthesis.speak(primer)
    return true
  } catch (error) {
    console.warn('Speech warm-up failed', error)
    return false
  }
}

export type VoiceApplyOptions = {
  /**
   * A failed first speak can try again. The retry uses the same system voice
   * and style. It does not switch voices or shift pitch for gender.
   */
  pitchOnly?: boolean
}

function clearVoice(utterance: SpeechSynthesisUtterance) {
  try {
    utterance.voice = null
  } catch (error) {
    console.warn('Could not leave the system voice in place', error)
  }
}

/**
 * Read Out Loud uses the device's default voice for this language.
 * Calm, Clear, and Warm only change rate and pitch on that voice.
 */
export function applyVoice(
  utterance: SpeechSynthesisUtterance,
  language: Language,
  prefs: VoicePrefs = readVoicePrefs(),
  options?: VoiceApplyOptions,
): void {
  // A retry after a failed speak uses this same style. It does not pick a voice.
  void options
  const prosody = STYLE[prefs.style] ?? STYLE.clear
  try {
    utterance.lang = utteranceLanguage(language)
    utterance.rate = prosody.rate
    utterance.pitch = prosody.pitch
  } catch (error) {
    console.warn('Could not apply speech pace', error)
  }
  clearVoice(utterance)
}

