/**
 * Real loading progress registry for the preloader.
 * Tasks: fonts, the hero poster, the 3D stage (chunk download → renderer created → shaders compiled) and the
 * procedural textures drawn in a worker.
 */
type Listener = () => void
const tasks = new Map<string, number>()
const listeners = new Set<Listener>()
const emit = () => listeners.forEach((l) => l())

export const loader = {
  add(id: string) {
    if (!tasks.has(id)) tasks.set(id, 0)
    emit()
  },
  progress(id: string, p: number) {
    tasks.set(id, Math.min(1, Math.max(tasks.get(id) ?? 0, p)))
    emit()
  },
  done(id: string) {
    if (tasks.get(id) !== 1) performance.mark(`loader:${id}`) // visible in DevTools → Performance → Timings
    tasks.set(id, 1)
    emit()
  },
  /** Marks every task done (the preloader's safety release). */
  releaseAll() {
    tasks.forEach((_, id) => tasks.set(id, 1))
    emit()
  },
  value() {
    if (!tasks.size) return 1
    let sum = 0
    tasks.forEach((v) => (sum += v))
    return sum / tasks.size
  },
  subscribe(l: Listener) {
    listeners.add(l)
    return () => {
      listeners.delete(l)
    }
  },
}
