// Peak and RMS of s16le samples in dBFS (0 = full scale; digital silence is -Infinity, clamped to -99).
export function levels(pcm: Uint8Array): { peakDb: number; rmsDb: number } {
  const s = new Int16Array(pcm.buffer, pcm.byteOffset, pcm.byteLength >> 1)
  let peak = 0, sum = 0
  for (const v of s) { peak = Math.max(peak, Math.abs(v)); sum += v * v }
  const db = (x: number) => (x > 0 ? Math.max(-99, Math.round(20 * Math.log10(x / 32768))) : -99)
  return { peakDb: db(peak), rmsDb: db(Math.sqrt(sum / (s.length || 1))) }
}

// Thresholds: a mic's own noise floor sits near -60 dBFS peak, so under -50 nothing was said (muted or wrong mic).
// Speech at a sane gain peaks around -12 to -3 dBFS; peaks under -20 will transcribe badly.
export const verdict = (peakDb: number): 'silent' | 'quiet' | 'fine' =>
  peakDb < -50 ? 'silent' : peakDb < -20 ? 'quiet' : 'fine'
