/// <reference lib="webworker" />
/** Draws the procedural textures on OffscreenCanvas, off the main thread, and sends them back as ImageBitmaps. */
import { drawTexture, TEXTURE_SIZE, type TextureKey } from './textureDraw'

const scope = self as unknown as DedicatedWorkerGlobalScope

scope.onmessage = (e: MessageEvent<TextureKey[]>) => {
  for (const key of e.data) {
    const size = TEXTURE_SIZE[key]
    const canvas = new OffscreenCanvas(size, size)
    drawTexture(key, canvas.getContext('2d')!)
    const bitmap = canvas.transferToImageBitmap()
    scope.postMessage({ key, bitmap }, [bitmap])
  }
}
