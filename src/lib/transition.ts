/** Imperative bridge to the page-transition curtain, so links and the language switcher can await it. */
type Curtain = { cover: () => Promise<void>; reveal: () => Promise<void> }

let curtain: Curtain | null = null
let busy = false

export const registerCurtain = (c: Curtain | null) => {
  curtain = c
}

const frames = (n: number) =>
  new Promise<void>((resolve) => {
    const step = (i: number) => (i <= 0 ? resolve() : requestAnimationFrame(() => step(i - 1)))
    step(n)
  })

/** Cover the screen, run `swap` (navigate, change language…), then reveal the new state. */
export async function runTransition(swap: () => void | Promise<void>) {
  if (busy) return
  busy = true
  try {
    if (curtain) await curtain.cover()
    await swap()
    await frames(3)
    if (curtain) await curtain.reveal()
  } finally {
    busy = false
  }
}
