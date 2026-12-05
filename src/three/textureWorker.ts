/**
 * The texture worker, kept free of three.js so the entry can start it at once (main.tsx), in parallel with
 * the download of the 3D code; textures.ts later picks up the finished bitmaps.
 */
import type { TextureKey } from './textureDraw'

type Waiter = { ok: (bitmap: ImageBitmap) => void; fail: () => void }

const done = new Map<TextureKey, ImageBitmap>()
const waiting = new Map<TextureKey, Waiter[]>()
const requested = new Set<TextureKey>()
let worker: Worker | null | undefined

const supported = () =>
  typeof Worker !== 'undefined' &&
  typeof OffscreenCanvas !== 'undefined' &&
  typeof OffscreenCanvas.prototype.transferToImageBitmap === 'function'

function getWorker() {
  if (worker !== undefined) return worker
  if (!supported()) return (worker = null)
  try {
    worker = new Worker(new URL('./textures.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (e: MessageEvent<{ key: TextureKey; bitmap: ImageBitmap }>) => {
      const { key, bitmap } = e.data
      done.set(key, bitmap)
      waiting.get(key)?.forEach((w) => w.ok(bitmap))
      waiting.delete(key)
    }
    worker.onerror = () => {
      // whatever is still missing gets drawn on the main thread by the callers
      worker = null
      waiting.forEach((list) => list.forEach((w) => w.fail()))
      waiting.clear()
    }
  } catch {
    worker = null
  }
  return worker
}

/** Starts drawing these textures (no-op for ones already requested). Returns false without worker support. */
export function requestTextures(keys: TextureKey[]) {
  const w = getWorker()
  if (!w) return false
  const fresh = keys.filter((k) => !requested.has(k))
  fresh.forEach((k) => requested.add(k))
  if (fresh.length) w.postMessage(fresh)
  return true
}

/** Calls `ok` with the bitmap once drawn (immediately if it already is), or `fail` if the worker cannot. */
export function whenTexture(key: TextureKey, ok: Waiter['ok'], fail: Waiter['fail']) {
  const hit = done.get(key)
  if (hit) return ok(hit)
  if (!requestTextures([key])) return fail()
  const list = waiting.get(key) ?? []
  list.push({ ok, fail })
  waiting.set(key, list)
}
