/**
 * Speech readback checks. Run with: npx vite-node scripts/check-speech.ts
 * iOS must call speechSynthesis.speak inside the tap. Chrome may wait only after cancel.
 */
import type { Language } from '../src/i18n/messages'

type Spoken = { text: string; volume: number; lang: string }

const failures: string[] = []
const spoken: Spoken[] = []
const scheduled: Array<() => void> = []
let speaking = false
let pending = false

function expect(cond: boolean, message: string) {
  if (!cond) failures.push(message)
}

function setNavigator(options: {
  userAgent: string
  platform?: string
  maxTouchPoints?: number
  audioSession?: { type: string } | null
}) {
  const nav: Record<string, unknown> = {
    userAgent: options.userAgent,
    platform: options.platform ?? 'Linux',
    maxTouchPoints: options.maxTouchPoints ?? 0,
  }
  if (options.audioSession !== null) nav.audioSession = options.audioSession
  Object.defineProperty(globalThis, 'navigator', { value: nav, configurable: true })
}

class FakeUtterance {
  text: string
  voice: SpeechSynthesisVoice | null = null
  lang = ''
  pitch = 1
  rate = 1
  volume = 1
  onstart: (() => void) | null = null
  onend: (() => void) | null = null
  onerror: ((event: { error?: string }) => void) | null = null
  constructor(text: string) {
    this.text = text
  }
}

const synth = {
  getVoices: () => [] as SpeechSynthesisVoice[],
  get speaking() {
    return speaking
  },
  get pending() {
    return pending
  },
  paused: false,
  cancel() {
    speaking = false
    pending = false
  },
  resume() {},
  speak(utterance: FakeUtterance) {
    spoken.push({ text: utterance.text, volume: utterance.volume, lang: utterance.lang })
    speaking = true
    pending = false
  },
  addEventListener() {},
  removeEventListener() {},
}

Object.defineProperty(globalThis, 'window', {
  value: {
    speechSynthesis: synth,
    setTimeout(fn: () => void) {
      scheduled.push(fn)
      return scheduled.length
    },
    clearTimeout() {},
    setInterval() {
      return 0
    },
    clearInterval() {},
  },
  configurable: true,
})

Object.defineProperty(globalThis, 'SpeechSynthesisUtterance', {
  value: FakeUtterance,
  configurable: true,
})

Object.defineProperty(globalThis, 'localStorage', {
  value: {
    getItem: () => null,
    setItem() {},
    removeItem() {},
  },
  configurable: true,
})

setNavigator({
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15',
  platform: 'iPhone',
  maxTouchPoints: 5,
  audioSession: { type: 'auto' },
})

const voices = await import('../src/speech/voices')
const dictation = await import('../src/speech/dictation')
const queue = await import('../src/speech/passageQueue')
const i18n = await import('../src/i18n/messages')

function resetSpeech() {
  spoken.length = 0
  scheduled.length = 0
  speaking = false
  pending = false
  synth.paused = false
}

function utterance(text: string) {
  return new FakeUtterance(text) as unknown as SpeechSynthesisUtterance
}

const iosUa = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15'
const androidUa = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120.0.0.0 Mobile'

setNavigator({
  userAgent: iosUa,
  platform: 'iPhone',
  maxTouchPoints: 5,
  audioSession: { type: 'auto' },
})
expect(voices.isIosDevice(), 'iPhone is treated as iOS')
setNavigator({
  userAgent: 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15',
  platform: 'iPad',
  maxTouchPoints: 5,
  audioSession: null,
})
expect(voices.isIosDevice(), 'iPad is treated as iOS')
setNavigator({
  userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15',
  platform: 'MacIntel',
  maxTouchPoints: 5,
  audioSession: null,
})
expect(voices.isIosDevice(), 'iPadOS desktop UA is treated as iOS')
setNavigator({
  userAgent: androidUa,
  platform: 'Linux armv8l',
  maxTouchPoints: 5,
  audioSession: null,
})
expect(!voices.isIosDevice(), 'Android is not treated as iOS')
expect(voices.keepsSpeechAlive(), 'Android keeps the pause/resume nudge')
setNavigator({
  userAgent: iosUa,
  platform: 'iPhone',
  maxTouchPoints: 5,
  audioSession: { type: 'auto' },
})
expect(!voices.keepsSpeechAlive(), 'iOS does not use the pause/resume nudge')

resetSpeech()
const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession
voices.preparePlaybackSession()
expect(session?.type === 'playback', 'audio session switches to playback')
setNavigator({ userAgent: androidUa, platform: 'Linux', maxTouchPoints: 0, audioSession: null })
voices.preparePlaybackSession()
expect(true, 'a missing audio session is ignored')

setNavigator({
  userAgent: iosUa,
  platform: 'iPhone',
  maxTouchPoints: 5,
  audioSession: { type: 'auto' },
})
resetSpeech()
let spokeSync = false
voices.speakWhenReady(utterance('For God so loved the world.'), () => true, () => {}, {
  waitForCancel: true,
  onQueued: () => {
    spokeSync = scheduled.length === 0
  },
})
expect(spoken.length === 1, `iOS speaks inside the call, queued ${spoken.length} and deferred ${scheduled.length}`)
expect(spoken[0]?.text === 'For God so loved the world.', 'iOS speaks the verse text')
expect(scheduled.length === 0, 'iOS does not defer speech with a timer, even after cancel')
expect(spokeSync, 'iOS onQueued runs before a timer')
expect(spoken[0]?.lang === 'en-US' || spoken[0]?.lang === '', 'language is applied by the caller, not a voice name')

resetSpeech()
const warmed = voices.warmUpIosSpeech('es')
voices.speakWhenReady(utterance('En el principio.'), () => true, () => {})
expect(warmed, 'iOS warm-up runs')
expect(spoken.length === 2, `warm-up then the verse, got ${spoken.length}`)
expect(spoken[0]?.volume === 0, 'warm-up is silent')
expect(spoken[1]?.text === 'En el principio.', 'the verse is queued without waiting for the warm-up to finish')
expect(scheduled.length === 0, 'warm-up does not wait on a timer')

setNavigator({ userAgent: androidUa, platform: 'Linux armv8l', maxTouchPoints: 5, audioSession: null })
resetSpeech()
expect(voices.warmUpIosSpeech('en' satisfies Language) === false, 'Android does not play the silent warm-up')
expect(spoken.length === 0, 'Android warm-up does not speak')
voices.speakWhenReady(utterance('In the beginning.'), () => true, () => {})
expect(spoken.length === 1 && scheduled.length === 0, 'Chrome speaks immediately when nothing was cancelled')

resetSpeech()
speaking = true
voices.speakWhenReady(utterance('After cancel.'), () => true, () => {}, { waitForCancel: true })
expect(spoken.length === 0, 'Chrome does not speak in the same turn as cancel')
expect(scheduled.length > 0, 'Chrome waits out the cancel before speaking')

resetSpeech()
let missed = false
const cancelWatch = voices.watchForSpeechStart(() => false, () => {
  missed = true
})
expect(!missed, 'the start watch does not fire early')
const pendingTimers = scheduled.splice(0)
expect(pendingTimers.length === 1, 'the start watch arms one timer')
pendingTimers[0]?.()
expect(missed, 'the start watch reports when speech never starts')
cancelWatch()

const chapters = [
  ['In the beginning', 'And the earth', 'And God said'],
  ['Thus the heavens'],
]
expect(
  queue.nextSpokenPassage(chapters, { bookIndex: 0, chapter: 1, verse: 1 }, 'chapter')?.verse === 2,
  'a chapter reads the next verse, not the whole chapter',
)
expect(
  queue.nextSpokenPassage(chapters, { bookIndex: 0, chapter: 1, verse: 3 }, 'chapter') === null,
  'a chapter stops at the last verse',
)
const continued = queue.nextSpokenPassage(chapters, { bookIndex: 0, chapter: 1, verse: 3 }, 'continue')
expect(continued?.chapter === 2 && continued.verse === 1, 'continue moves to the next chapter, one verse')
expect(queue.nextSpokenPassage(chapters, { bookIndex: 0, chapter: 1, verse: 1 }, 'verse') === null, 'verse mode speaks once')

expect(
  i18n.messages.en.listenNoSound === 'No sound? Check your volume or silent switch, then tap Listen again.',
  'English quiet hint is gentle and specific',
)
expect(i18n.messages.es.listenNoSound.includes('Escuchar'), 'Spanish quiet hint names Escuchar')
expect(i18n.messages.pt.listenNoSound.includes('Ouvir'), 'Portuguese quiet hint names Ouvir')

let tracksStopped = 0
let abortCount = 0
let stopCount = 0

class FakeRecognition {
  lang = ''
  continuous = false
  interimResults = false
  onresult: (() => void) | null = null
  onerror: (() => void) | null = null
  onend: (() => void) | null = null
  stream = {
    getTracks: () => [
      {
        stop: () => {
          tracksStopped += 1
        },
      },
    ],
  }
  start() {}
  stop() {
    stopCount += 1
  }
  abort() {
    abortCount += 1
  }
}

Object.assign(window, { SpeechRecognition: FakeRecognition })

let ended = 0
const id = dictation.startDictation('pt', {
  onUpdate() {},
  onRestart() {},
  onEnd() {
    ended += 1
  },
  onError() {},
})
expect(id !== null, 'dictation can start')
dictation.releaseDictation()
expect(abortCount === 1, 'readback aborts dictation')
expect(tracksStopped === 1, 'readback stops the microphone track')
expect(ended === 1, 'dictation tells the field it ended')
expect(stopCount === 0, 'readback does not wait on a graceful stop')

const restarted = dictation.startDictation('en', {
  onUpdate() {},
  onRestart() {},
  onEnd() {},
  onError() {},
})
expect(restarted !== null, 'dictation can start again after release')
dictation.releaseDictation()

if (failures.length) {
  console.error(failures.join('\n'))
  process.exit(1)
}
console.log('speech checks passed')
