// The /talk-back settings, kept across sessions: the mic, the voice, the tone and the prompt.
import type { EngineInterface } from 'claude-code'

import { PERSONAL_TONES, TONES, VOICES, WORK_TONES } from '../shared/voices.ts'
import { micList, parseMics } from './lib/mics.ts'
import { CONVERSATION_PROMPTS } from './lib/prompts.ts'

// A /talk-back pick, kept across sessions; unset when none was made.
async function stored($: EngineInterface, key: string): Promise<string | undefined> {
  return (await $.store.get(key)) as string | undefined
}

const MIC_KEY = 'mic' // the chosen mic's PipeWire node name; unset follows the system default

async function listMics($: EngineInterface) {
  return parseMics((await $.process.run(['pw-dump'])).stdout)
}

// `/talk-back mic` lists the mics; `/talk-back mic <n>` picks one, 0 the system default.
export async function chooseMic($: EngineInterface, pick: string): Promise<string> {
  const { mics, systemDefault } = await listMics($)
  const chosen = await stored($, MIC_KEY)
  if (!pick) return micList(mics, chosen, systemDefault)
  const n = Number(pick)
  if (n === 0) { await $.store.delete(MIC_KEY); return 'talk-back will follow the system default mic.' }
  const mic = Number.isInteger(n) ? mics[n - 1] : undefined
  if (!mic) return `There is no mic ${pick}.\n${micList(mics, chosen, systemDefault)}`
  await $.store.set(MIC_KEY, mic.name)
  return `talk-back will use ${mic.label}. It takes effect at the next /talk-back.`
}

// The chosen mic for the helper, unless it is unplugged: then the system default.
// Never throws: a mic problem never blocks the session.
async function micEnv($: EngineInterface): Promise<Record<string, string>> {
  const chosen = await stored($, MIC_KEY).catch(() => undefined)
  if (!chosen) return {}
  const mics = await listMics($).then(r => r.mics, () => undefined)
  if (!mics || mics.some(m => m.name === chosen)) return { TALKBACK_MIC_TARGET: chosen } // !mics: can't tell, try it
  $.ui.toast("The mic you chose isn't plugged in, so the system default is used.")
  return {}
}

// A list of names, ✓ on the chosen one.
const ticked = (names: string[], chosen: string) => names.map(n => (n === chosen ? `${n} ✓` : n)).join(', ')

const VOICE_KEY = 'voice'

// `/talk-back voice` shows the voices; `/talk-back voice <name>` picks one.
export async function chooseVoice($: EngineInterface, pick: string): Promise<string> {
  const chosen = (await stored($, VOICE_KEY)) ?? VOICES[0]
  const name = pick.toLowerCase()
  if (VOICES.includes(name)) {
    await $.store.set(VOICE_KEY, name)
    return `talk-back will speak as ${name}. It takes effect at the next /talk-back.`
  }
  return `${pick ? `There is no voice ${pick}. ` : ''}Voices: ${ticked(VOICES, chosen)}. Pick one with /talk-back voice <name>.`
}

const TONE_KEY = 'tone'

// `/talk-back tone` shows the tones; `/talk-back tone <name>` picks one.
export async function chooseTone($: EngineInterface, pick: string): Promise<string> {
  const chosen = (await stored($, TONE_KEY)) ?? 'warm'
  const name = pick.toLowerCase()
  if (Object.hasOwn(TONES, name)) {
    await $.store.set(TONE_KEY, name)
    return `talk-back will speak in the ${name} tone. It takes effect at the next /talk-back.`
  }
  const list = (tones: Record<string, string>) => ticked(Object.keys(tones), chosen)
  return `${pick ? `There is no tone ${pick}. ` : ''}Personal: ${list(PERSONAL_TONES)}. Work: ${list(WORK_TONES)}. Pick one with /talk-back tone <name>.`
}

const PROMPT_KEY = 'prompt'
const PROMPT_NAMES = Object.keys(CONVERSATION_PROMPTS)

// `/talk-back prompt` shows the system prompts; `/talk-back prompt <name>` picks one.
export async function choosePrompt($: EngineInterface, pick: string): Promise<string> {
  const chosen = (await stored($, PROMPT_KEY)) ?? PROMPT_NAMES[0]
  const name = pick.toLowerCase()
  if (Object.hasOwn(CONVERSATION_PROMPTS, name)) {
    await $.store.set(PROMPT_KEY, name)
    return `talk-back will use the ${name} prompt. It takes effect at the next /talk-back.`
  }
  return `${pick ? `There is no prompt ${pick}. ` : ''}Prompts: ${ticked(PROMPT_NAMES, chosen)}. Pick one with /talk-back prompt <name>.`
}

// The chosen system prompt's name, the default if none or a removed one was picked. Never throws.
export async function conversationPrompt($: EngineInterface): Promise<string> {
  const name = await stored($, PROMPT_KEY).catch(() => undefined)
  return name && Object.hasOwn(CONVERSATION_PROMPTS, name) ? name : PROMPT_NAMES[0]
}

const RAMBLE_KEY = 'ramble' // 'off' turns ramble mode off; unset is on

// `/talk-back ramble` shows whether ramble mode is on; `/talk-back ramble on|off` sets it.
export async function chooseRamble($: EngineInterface, pick: string): Promise<string> {
  const name = pick.toLowerCase()
  if (name === 'on' || name === 'off') {
    await $.store.set(RAMBLE_KEY, name)
    return `Ramble mode is ${name}. It takes effect at the next /talk-back.`
  }
  const state = (await stored($, RAMBLE_KEY)) === 'off' ? 'off' : 'on'
  return `${pick ? `There is no ramble setting ${pick}. ` : ''}Ramble mode is ${state}. Set it with /talk-back ramble on|off.`
}

// Whether "I'm going to ramble" holds replies until "I'm done". Never throws.
export async function canRamble($: EngineInterface): Promise<boolean> {
  return (await stored($, RAMBLE_KEY).catch(() => undefined)) !== 'off'
}

const PAUSE_KEY = 'pause' // seconds of silence after a paragraph; unset is the helper's default, 1

// `/talk-back pause` shows the pause after a paragraph; `/talk-back pause 0.5` sets it in seconds.
export async function choosePause($: EngineInterface, pick: string): Promise<string> {
  const s = Number(pick)
  if (pick && Number.isFinite(s) && s >= 0 && s <= 10) {
    await $.store.set(PAUSE_KEY, String(s))
    return `talk-back will pause ${s} s after a paragraph. It takes effect at the next /talk-back.`
  }
  const now = (await stored($, PAUSE_KEY)) ?? '1'
  return `${pick ? `${pick} isn't a pause from 0 to 10 seconds. ` : ''}The pause after a paragraph is ${now} s. Set it with /talk-back pause <seconds>, such as /talk-back pause 0.5.`
}

const DEBUG_KEY = 'debug' // 'true' beeps around each TTS block; unset is false

// `/talk-back debug` shows whether debug is on; `/talk-back debug true|false` sets it.
export async function chooseDebug($: EngineInterface, pick: string): Promise<string> {
  const name = pick.toLowerCase()
  if (name === 'true' || name === 'false') {
    await $.store.set(DEBUG_KEY, name)
    return `Debug is ${name}. It takes effect at the next /talk-back, and at once for /talk-back test.`
  }
  const state = (await stored($, DEBUG_KEY)) === 'true' ? 'true' : 'false'
  return `${pick ? `There is no debug setting ${pick}. ` : ''}Debug is ${state}: when true, a high beep plays before each block of speech and a low one after. Set it with /talk-back debug true|false.`
}

const RECORD_KEY = 'record' // 'on' saves each session's mic and messages for replaying; unset is off

// `/talk-back record` shows whether sessions are recorded; `/talk-back record on|off` sets it.
export async function chooseRecord($: EngineInterface, pick: string): Promise<string> {
  const name = pick.toLowerCase()
  if (name === 'on' || name === 'off') {
    await $.store.set(RECORD_KEY, name)
    return `Recording is ${name}. It takes effect at the next /talk-back.`
  }
  const state = (await stored($, RECORD_KEY)) === 'on' ? 'on' : 'off'
  return `${pick ? `There is no record setting ${pick}. ` : ''}Recording is ${state}: when on, each session's mic audio and events are saved in ~/.cache/talk-back/recordings, to replay offline. Set it with /talk-back record on|off.`
}

// Records, plays back and reports levels from the mic a session would use.
export async function micTest($: EngineInterface) {
  const env = await micEnv($)
  const r = await $.process.run(['bun', `${$.plugin.root}/helper/micTest.ts`], { env, timeoutMs: 15000 })
  if (r.exitCode !== 0) throw new Error(r.stderr.trim() || `exit ${r.exitCode}`)
  const { peakDb, rmsDb, verdict } = JSON.parse(r.stdout.trim().split('\n').pop()!)
  const advice = {
    silent: 'Heard nothing: check the mic is unmuted, or pick another with /talk-back mic.',
    quiet: 'Quiet: raise its input volume in your sound settings (for the default mic: wpctl set-volume @DEFAULT_AUDIO_SOURCE@ 0.8).',
    fine: 'Level is fine.',
  }[verdict as 'silent' | 'quiet' | 'fine']
  $.ui.toast(`Mic test: peak ${peakDb} dBFS, RMS ${rmsDb} dBFS. ${advice}`)
}

export const TEST_SIZES = ['short', 'medium', 'long']

// Speaks a sample reply of one of TEST_SIZES with the chosen voice and tone.
export async function voiceTest($: EngineInterface, size: string) {
  const env = await helperEnv($)
  const r = await $.process.run(['bun', `${$.plugin.root}/helper/voiceTest.ts`, size], { env, timeoutMs: 600000 })
  if (r.exitCode !== 0) throw new Error(r.stderr.trim() || `exit ${r.exitCode}`)
}

// The helper's environment: the chosen mic, voice, tone, paragraph pause, debug and recording. Never throws.
export async function helperEnv($: EngineInterface): Promise<Record<string, string>> {
  const env = await micEnv($)
  const voice = await stored($, VOICE_KEY).catch(() => undefined)
  if (voice) env.TALKBACK_VOICE = voice
  const tone = await stored($, TONE_KEY).catch(() => undefined)
  if (tone && Object.hasOwn(TONES, tone)) env.TALKBACK_INSTRUCTIONS = TONES[tone]
  const pause = await stored($, PAUSE_KEY).catch(() => undefined)
  if (pause) env.TALKBACK_PAUSE_S = pause
  if ((await stored($, DEBUG_KEY).catch(() => undefined)) === 'true') env.TALKBACK_DEBUG = 'true'
  if ((await stored($, RECORD_KEY).catch(() => undefined)) === 'on') env.TALKBACK_RECORD = 'true'
  return env
}
