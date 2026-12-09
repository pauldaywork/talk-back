import { expect, test } from 'bun:test'
import { micList, parseMics } from './mics.ts'

const source = (id: number, name: string, nick?: string, description?: string) => ({
  id, type: 'PipeWire:Interface:Node',
  info: { props: { 'media.class': 'Audio/Source', 'node.name': name, 'node.nick': nick, 'node.description': description } },
})
const DUMP = JSON.stringify([
  source(40, 'dummy_source', undefined, 'Dummy Source for Restricted Clients'),
  source(118, 'alsa_input.Mic2', 'Stereo Microphone', 'Alder Lake Stereo Microphone'),
  source(112, 'alsa_input.Mic1', undefined, 'Alder Lake Digital Microphone'),
  { id: 60, type: 'PipeWire:Interface:Node', info: { props: { 'media.class': 'Audio/Sink', 'node.name': 'speakers' } } },
  {
    id: 43, type: 'PipeWire:Interface:Metadata', props: { 'metadata.name': 'default' },
    metadata: [{ subject: 0, key: 'default.audio.source', type: 'Spa:String:JSON', value: { name: 'alsa_input.Mic1' } }],
  },
])

test('lists the real microphones and the system default', () => {
  expect(parseMics(DUMP)).toEqual({
    mics: [
      { name: 'alsa_input.Mic2', label: 'Stereo Microphone' },
      { name: 'alsa_input.Mic1', label: 'Alder Lake Digital Microphone' },
    ],
    systemDefault: 'alsa_input.Mic1',
  })
})

test('the list ticks the chosen mic, or the system default when none is chosen', () => {
  const { mics, systemDefault } = parseMics(DUMP)
  expect(micList(mics, 'alsa_input.Mic2', systemDefault)).toBe([
    '1. Stereo Microphone ✓',
    '2. Alder Lake Digital Microphone (system default)',
    '0. Follow the system default',
    'Pick one with /talk-back mic <number>.',
  ].join('\n'))
  expect(micList(mics, undefined, systemDefault)).toContain('0. Follow the system default ✓')
})

test('a chosen mic that is unplugged falls back to the default, and says so', () => {
  const { mics, systemDefault } = parseMics(DUMP)
  const text = micList(mics, 'usb_headset', systemDefault)
  expect(text).toContain('0. Follow the system default ✓')
  expect(text).toContain('not plugged in')
})
