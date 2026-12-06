/**
 * Composer orders: pickup times, validation, totals and sending. Pure functions apart from `sendOrder`, so the
 * same rules can be reused by a backend later (it must validate again: anything from a browser can be forged).
 */
import { allFillings, site, type FillingId, type FillingStyle, type Lang } from '@/content/site'

type Hours = { days: string; opens: string; closes: string }
const DAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']
const WEEKDAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

/** Weekdays (0 = Sunday) covered by a schema.org day spec: 'Su-Th', 'Fr-Sa', 'Mo', 'Mo,We'. */
export function daysOf(spec: string) {
  const out = new Set<number>()
  for (const part of spec.split(',')) {
    const [a, b] = part.trim().split('-')
    const i = DAYS.indexOf(a)
    const j = b ? DAYS.indexOf(b) : i
    if (i < 0 || j < 0) continue
    for (let d = i; ; d = (d + 1) % 7) {
      out.add(d)
      if (d === j) break
    }
  }
  return out
}

const minutesOf = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + (m || 0)
}

/** Wall-clock date and time of an instant in a time zone. */
export function zoned(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    weekday: 'short',
  }).formatToParts(date)
  const p = Object.fromEntries(parts.map((x) => [x.type, x.value]))
  return {
    y: +p.year,
    mo: +p.month,
    d: +p.day,
    h: +p.hour % 24,
    mi: +p.minute,
    wd: WEEKDAY.indexOf(p.weekday),
  }
}

export type Slot = {
  /** Stable id for the form value: day offset and minutes after that day's midnight. */
  id: string
  /** 0 = today, 1 = tomorrow… (in the bakery's time zone) */
  day: number
  /** Epoch milliseconds. */
  at: number
}

/**
 * Pickup times: every `slotMinutes` within opening hours, no earlier than now + `minPrepMinutes`, for today and
 * the following `daysAhead` days. Hours closing at or before they open run past midnight. Assumes the zone keeps
 * one UTC offset over those days (true for Asia/Riyadh, which has no daylight saving).
 */
export function pickupSlots(
  now: Date,
  hours: readonly Hours[] = site.contact.hours ?? site.ordering.fallbackHours,
  o: { timeZone: string; minPrepMinutes: number; slotMinutes: number; daysAhead: number } = site.ordering,
): Slot[] {
  const z = zoned(now, o.timeZone)
  const minute = Math.floor(now.getTime() / 60000) * 60000
  const offset = Date.UTC(z.y, z.mo - 1, z.d, z.h, z.mi) - minute
  const midnight = Date.UTC(z.y, z.mo - 1, z.d) - offset
  const earliest = now.getTime() + o.minPrepMinutes * 60000
  const seen = new Set<number>()
  const slots: Slot[] = []
  for (let day = 0; day <= o.daysAhead; day++) {
    const wd = (z.wd + day) % 7
    for (const h of hours) {
      if (!daysOf(h.days).has(wd)) continue
      const open = minutesOf(h.opens)
      let close = minutesOf(h.closes)
      if (close <= open) close += 1440
      for (let m = Math.ceil(open / o.slotMinutes) * o.slotMinutes; m < close; m += o.slotMinutes) {
        const at = midnight + (day * 1440 + m) * 60000
        if (at < earliest || seen.has(at)) continue
        seen.add(at)
        slots.push({ id: `${day}-${m}`, day, at })
      }
    }
  }
  return slots.sort((a, b) => a.at - b.at)
}

/** "10:15" in the bakery's time zone (Latin digits in both languages, like the rest of the site's figures). */
export const formatTime = (at: number, lang: Lang) =>
  new Intl.DateTimeFormat(site.currency.locale[lang], {
    timeZone: site.ordering.timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(at)

// ---------------------------------------------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------------------------------------------

export type Draft = {
  style: FillingStyle
  fillings: FillingId[]
  quantity: number
  note: string
  name: string
  phone: string
  slot: string | null
}

export type Field = 'fillings' | 'quantity' | 'note' | 'name' | 'phone' | 'slot'
/** Error codes per field; the UI reads its message from locales → composer.errors.<code>. */
export type Errors = Partial<Record<Field, string>>

const ARABIC_DIGITS = /[٠-٩۰-۹]/g
const toLatinDigits = (s: string) => s.replace(ARABIC_DIGITS, (c) => String((c.charCodeAt(0) & 0xf) % 10))

/**
 * Plain text, safe to store and to show anywhere: no control characters, no angle brackets, single spaces.
 * (React escapes on display as well; this protects whatever receives the order next.)
 */
export const cleanText = (s: string, max: number) =>
  s
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)

/** A Saudi mobile number in international form (+9665XXXXXXXX), or null if it is not one. */
export function normalizePhone(input: string) {
  const s = toLatinDigits(input).replace(/[\s\-().]/g, '')
  const m = s.match(/^(?:(?:\+|00)966|0)?(5\d{8})$/)
  return m ? `+966${m[1]}` : null
}

export function validate(d: Draft, slots: Slot[]): Errors {
  const e: Errors = {}
  const menu = site.composer.fillings[d.style] as readonly { id: string }[]
  if (d.fillings.length === 0) e.fillings = 'fillingsNone'
  else if (d.fillings.length > site.ordering.maxFillings) e.fillings = 'fillingsMax'
  else if (d.fillings.some((f) => !menu.some((x) => x.id === f))) e.fillings = 'fillingsNone'
  if (!Number.isInteger(d.quantity) || d.quantity < 1 || d.quantity > site.ordering.maxQuantity)
    e.quantity = 'quantity'
  if (d.note.length > site.ordering.noteMaxLength) e.note = 'note'
  const name = cleanText(d.name, 80)
  if (name.length < 2) e.name = 'name'
  else if (d.name.trim().length > 60) e.name = 'nameLong'
  if (d.phone.trim() && !normalizePhone(d.phone)) e.phone = 'phone'
  if (!d.slot) e.slot = 'slot'
  else if (!slots.some((s) => s.id === d.slot)) e.slot = 'slotGone'
  return e
}

// ---------------------------------------------------------------------------------------------------------------
// The order
// ---------------------------------------------------------------------------------------------------------------

export const unitPrice = (fillings: readonly FillingId[]) =>
  site.composer.basePrice +
  fillings.reduce((sum, id) => sum + (allFillings.find((f) => f.id === id)?.price ?? 0), 0)

export type Order = {
  number: string
  createdAt: string
  pickupAt: string
  name: string
  phone: string | null
  style: FillingStyle
  fillings: { id: FillingId; price: number }[]
  quantity: number
  note: string
  unitPrice: number
  total: number
  currency: string
  lang: Lang
}

/** Short, readable order number (no 0/O or 1/I to misread over the counter). */
export function orderNumber() {
  const abc = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
  const bytes = new Uint8Array(5)
  crypto.getRandomValues(bytes)
  return `BK-${Array.from(bytes, (b) => abc[b % abc.length]).join('')}`
}

/** Builds the order from a draft that passed `validate`. */
export function makeOrder(d: Draft, slot: Slot, lang: Lang, now = new Date()): Order {
  const unit = unitPrice(d.fillings)
  return {
    number: orderNumber(),
    createdAt: now.toISOString(),
    pickupAt: new Date(slot.at).toISOString(),
    name: cleanText(d.name, 60),
    phone: d.phone.trim() ? normalizePhone(d.phone) : null,
    style: d.style,
    fillings: d.fillings.map((id) => ({ id, price: allFillings.find((f) => f.id === id)!.price })),
    quantity: d.quantity,
    note: cleanText(d.note, site.ordering.noteMaxLength),
    unitPrice: unit,
    total: unit * d.quantity,
    currency: site.currency.code,
    lang,
  }
}

type T = (key: string, opts?: Record<string, unknown>) => string

/** The order as a WhatsApp message for the kitchen, in the visitor's language. */
export function orderMessage(o: Order, t: T, price: (v: number) => string, pickup: string) {
  const lines = [
    t('composer.message.title', { number: o.number }),
    `${t('composer.message.name')}: ${o.name}`,
    o.phone ? `${t('composer.message.phone')}: ${o.phone}` : null,
    `${t('composer.message.pickup')}: ${pickup}`,
    `${o.quantity} × ${t('composer.message.item', { style: t(`composer.style.${o.style}`) })}`,
    `${t('composer.message.fillings')}: ${o.fillings.map((f) => t(`composer.fillings.${f.id}.name`)).join(o.lang === 'ar' ? '، ' : ', ')}`,
    o.note ? `${t('composer.message.note')}: ${o.note}` : null,
    `${t('composer.message.total')}: ${price(o.total)}`,
  ]
  return lines.filter(Boolean).join('\n')
}

const STORE = 'bakeology.orders'

/** The visitor's recent orders, kept on this device only. */
export function savedOrders(): Order[] {
  try {
    return JSON.parse(localStorage.getItem(STORE) ?? '[]') as Order[]
  } catch {
    return []
  }
}

export type Delivery = 'whatsapp' | 'endpoint' | 'local'

/**
 * Sends the order. WhatsApp opens first, in the same click (later, browsers block the new tab); the endpoint, if
 * set, receives the JSON as well. Without either, the order is only kept on this device and the caller says so.
 * Throws if the endpoint is the only channel and it fails.
 */
export async function sendOrder(
  o: Order,
  message: string,
): Promise<{ via: Delivery; whatsappUrl: string | null }> {
  try {
    localStorage.setItem(STORE, JSON.stringify([o, ...savedOrders()].slice(0, 10)))
  } catch {
    // private mode or storage full: the order still goes out
  }
  const wa = site.contact.whatsapp
  const whatsappUrl = wa ? `https://wa.me/${wa}?text=${encodeURIComponent(message)}` : null
  if (whatsappUrl) window.open(whatsappUrl, '_blank', 'noopener')
  if (site.orderEndpoint) {
    const post = fetch(site.orderEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(o),
      keepalive: true,
    })
    if (!whatsappUrl) {
      const res = await post
      if (!res.ok) throw new Error(`Order endpoint answered ${res.status}`)
      return { via: 'endpoint', whatsappUrl }
    }
    post.catch(() => undefined)
  }
  return { via: whatsappUrl ? 'whatsapp' : 'local', whatsappUrl }
}
