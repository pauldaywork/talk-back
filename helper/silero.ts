import * as ort from 'onnxruntime-node'
import { FRAME } from './frames.ts'

const CHUNK = FRAME
const CONTEXT = 64 // 16 kHz; the official OnnxWrapper prepends it to each chunk

export class Silero {
  private state = new Float32Array(2 * 128)
  private context = new Float32Array(CONTEXT)
  private sr = new ort.Tensor('int64', BigInt64Array.from([16000n]), [])

  private constructor(private session: ort.InferenceSession) {}

  static async create(
    modelPath = new URL('../models/silero_vad.onnx', import.meta.url).pathname,
  ): Promise<Silero> {
    return new Silero(await ort.InferenceSession.create(modelPath, {
      interOpNumThreads: 1, intraOpNumThreads: 1,
    }))
  }

  reset(): void {
    this.state.fill(0)
    this.context.fill(0)
  }

  async probability(frame: Float32Array): Promise<number> {
    if (frame.length !== CHUNK) throw new Error(`Silero needs ${CHUNK}-sample frames, got ${frame.length}`)
    const input = new Float32Array(CONTEXT + CHUNK)
    input.set(this.context)
    input.set(frame, CONTEXT)
    const out = await this.session.run({
      input: new ort.Tensor('float32', input, [1, CONTEXT + CHUNK]),
      state: new ort.Tensor('float32', this.state, [2, 1, 128]),
      sr: this.sr,
    })
    this.state = new Float32Array(out.stateN.data as Float32Array)
    this.context = input.slice(-CONTEXT)
    return (out.output.data as Float32Array)[0]
  }
}
