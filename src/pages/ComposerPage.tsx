import { lazy, useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { AnimatePresence, m } from 'framer-motion'
import { useLang } from '@/hooks/useLang'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { useIsTouch } from '@/hooks/useMediaQuery'
import { hasWebGL, qualityTier } from '@/lib/device'
import { EASE } from '@/lib/motion'
import { scrollToTarget } from '@/lib/scroll'
import { site, formatPrice, type FillingId, type FillingStyle } from '@/content/site'
import {
  formatTime,
  makeOrder,
  orderMessage,
  pickupSlots,
  sendOrder,
  unitPrice,
  validate,
  type Delivery,
  type Draft,
  type Errors,
  type Field as FieldName,
  type Order,
  type Slot,
} from '@/lib/order'
import { Seo } from '@/components/Seo'
import { Img } from '@/components/Img'
import { Field, FieldError } from '@/components/Field'
import { TLink } from '@/components/TLink'
import { LazyCanvas } from '@/three/LazyCanvas'

const ComposerScene = lazy(() => import('@/three/scenes/ComposerScene'))

const STYLES: FillingStyle[] = ['savoury', 'sweet']
const ORDER_OF_FIELDS: FieldName[] = ['fillings', 'quantity', 'note', 'name', 'phone', 'slot']
const { maxFillings, maxQuantity, noteMaxLength } = site.ordering

const blank = (): Draft => ({
  style: 'savoury',
  fillings: [],
  quantity: 1,
  note: '',
  name: '',
  phone: '',
  slot: null,
})

type Done = { order: Order; via: Delivery; whatsappUrl: string | null; day: number; time: string }

/**
 * The croissant composer: savoury or sweet, up to four fillings that drop into a live 3D croissant, quantity,
 * a note, the visitor's name (and optionally a phone number), and a pickup time inside opening hours. The order
 * goes to WhatsApp and/or the order endpoint (lib/order.ts); a confirmation gives the number and the time.
 */
export default function ComposerPage() {
  const { t, lang } = useLang()
  const reduced = useReducedMotion()
  const touch = useIsTouch()
  const uid = useId()
  const id = (k: string) => `${uid}-${k}`
  const [gl] = useState(() => hasWebGL())
  const [quality] = useState(() => qualityTier())
  const [d, setD] = useState<Draft>(blank)
  const [slots, setSlots] = useState<Slot[]>(() => pickupSlots(new Date()))
  const [tried, setTried] = useState(false)
  const [sending, setSending] = useState(false)
  const [failed, setFailed] = useState(false)
  const [done, setDone] = useState<Done | null>(null)
  const doneRef = useRef<HTMLDivElement>(null)

  // pickup times move with the clock
  useEffect(() => {
    const timer = window.setInterval(() => setSlots(pickupSlots(new Date())), 60_000)
    return () => window.clearInterval(timer)
  }, [])
  // the earliest time is chosen until the visitor picks another
  useEffect(() => {
    setD((x) => (x.slot && slots.some((s) => s.id === x.slot) ? x : { ...x, slot: slots[0]?.id ?? null }))
  }, [slots])

  useEffect(() => {
    if (done) {
      scrollToTarget(0, { immediate: true })
      doneRef.current?.focus()
    }
  }, [done])

  // errors show after the first attempt to send, then update as the visitor fixes them
  const errors: Errors = tried ? validate(d, slots) : {}
  const err = (k: FieldName) =>
    errors[k]
      ? t(`composer.errors.${errors[k]}`, {
          max: k === 'quantity' ? maxQuantity : k === 'note' ? noteMaxLength : maxFillings,
        })
      : undefined

  const menu = site.composer.fillings[d.style]
  const unit = unitPrice(d.fillings)
  const total = unit * d.quantity
  const price = (v: number) => formatPrice(v, lang)
  const day = (n: number) =>
    n === 0
      ? t('composer.today')
      : n === 1
        ? t('composer.tomorrow')
        : new Intl.DateTimeFormat(site.currency.locale[lang], {
            weekday: 'long',
            timeZone: site.ordering.timeZone,
          }).format(slots.find((s) => s.day === n)?.at ?? Date.now())

  const setStyle = (style: FillingStyle) =>
    setD((x) => (x.style === style ? x : { ...x, style, fillings: [] }))
  const toggle = (f: FillingId) =>
    setD((x) =>
      x.fillings.includes(f)
        ? { ...x, fillings: x.fillings.filter((y) => y !== f) }
        : x.fillings.length >= maxFillings
          ? x
          : { ...x, fillings: [...x.fillings, f] },
    )
  const setQty = (q: number) => setD((x) => ({ ...x, quantity: Math.min(maxQuantity, Math.max(1, q)) }))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const fresh = pickupSlots(new Date())
    setSlots(fresh)
    setTried(true)
    setFailed(false)
    const found = validate(d, fresh)
    const first = ORDER_OF_FIELDS.find((k) => found[k])
    if (first) {
      const el = document.getElementById(id(first))
      el?.focus({ preventScroll: true })
      // below the sticky preview on phones, a third of the way down on wider screens
      if (el) scrollToTarget(el, { offset: -window.innerHeight * (window.innerWidth < 1024 ? 0.5 : 0.3) })
      return
    }
    const slot = fresh.find((s) => s.id === d.slot)!
    const order = makeOrder(d, slot, lang)
    const time = formatTime(slot.at, lang)
    const message = orderMessage(order, t, price, `${day(slot.day)} ${time}`)
    setSending(true)
    try {
      const sent = await sendOrder(order, message)
      setDone({ order, ...sent, day: slot.day, time })
    } catch {
      setFailed(true)
    } finally {
      setSending(false)
    }
  }

  const again = () => {
    setD(blank())
    setTried(false)
    setDone(null)
    setSlots(pickupSlots(new Date()))
  }

  const byDay = slots.reduce<Record<number, Slot[]>>((acc, s) => {
    ;(acc[s.day] ??= []).push(s)
    return acc
  }, {})

  const preview = (
    <div className="relative h-full w-full overflow-hidden bg-espresso">
      <div
        aria-hidden
        className="absolute inset-0"
        style={{ background: 'radial-gradient(55% 55% at 50% 58%, rgba(217,149,47,.22), transparent 72%)' }}
      />
      {gl ? (
        <LazyCanvas
          className="absolute inset-0"
          mountMargin="100% 0px"
          camera={{ position: [0, 1.2, 3], fov: 30 }}
          shadows={quality === 'high'}
          mode={reduced ? 'demand' : 'always'}
          maxDpr={quality === 'high' ? 1.75 : 1.4}
          data-cursor={touch ? undefined : 'drag'}
          label={t('composer.preview')}
        >
          {/* no Suspense here: the canvas's own boundary waits for the scan, so its shaders compile before the first frame */}
          <ComposerScene
            fillings={done ? done.order.fillings.map((f) => f.id) : d.fillings}
            quality={quality}
            reduced={reduced}
            interactive={!touch}
            closed={!!done}
          />
        </LazyCanvas>
      ) : (
        <Img
          slot="collection-01"
          alt={t('composer.preview')}
          sizes="(max-width: 1024px) 90vw, 55vw"
          className="absolute inset-0"
          imgClassName="h-full w-full object-contain p-[10%]"
        />
      )}
      {gl && !touch && (
        <p className="absolute bottom-5 start-[var(--gutter)] text-[13px] text-muted lg:bottom-8">
          {t('composer.previewHint')}
        </p>
      )}
    </div>
  )

  return (
    <main id="main" className="pt-[var(--nav-h)]">
      <Seo titleKey="meta.composer" />
      <div className="lg:grid lg:grid-cols-12">
        <div className="sticky top-[var(--nav-h)] z-20 h-[38svh] lg:col-span-7 lg:h-[calc(100svh-var(--nav-h))] lg:self-start">
          {preview}
        </div>

        <div className="lg:col-span-5">
          <AnimatePresence mode="wait" initial={false}>
            {done ? (
              <m.div
                key="done"
                ref={doneRef}
                tabIndex={-1}
                role="status"
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.7, ease: EASE.expo }}
                className="wrap py-12 outline-none lg:py-16"
              >
                <p className="text-[15px] text-gold-light" dir="auto">
                  {t('composer.done.number', { number: done.order.number })}
                </p>
                <h1 className="display mt-5 text-[clamp(40px,4.4vw,72px)] text-ivory">
                  {t('composer.done.ready', {
                    day: t(`composer.dayInline.${Math.min(done.day, 1)}`),
                    time: done.time,
                  })}
                </h1>
                <p className="mt-6 max-w-[46ch] text-paper/75">{t(`composer.done.${done.via}`)}</p>
                {done.whatsappUrl && (
                  <a
                    href={done.whatsappUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-6 inline-flex h-12 items-center rounded-full bg-beurre px-6 text-[15px] text-fournil hover:bg-mie"
                  >
                    {t('composer.done.whatsappAgain')}
                  </a>
                )}

                <h2 className="mt-12 text-[15px] text-gold-light">{t('composer.done.recap')}</h2>
                <dl className="mt-4 divide-y divide-white/10 border-y border-white/10 text-[15px]">
                  {[
                    [t('composer.steps.style'), t(`composer.style.${done.order.style}`)],
                    [
                      t('composer.steps.fillings'),
                      done.order.fillings
                        .map((f) => t(`composer.fillings.${f.id}.name`))
                        .join(lang === 'ar' ? '، ' : ', '),
                    ],
                    [t('composer.quantity'), String(done.order.quantity)],
                    ...(done.order.note ? [[t('composer.steps.note'), done.order.note]] : []),
                    [t('composer.name'), done.order.name],
                    ...(done.order.phone ? [[t('composer.message.phone'), done.order.phone]] : []),
                    [t('composer.total'), price(done.order.total)],
                  ].map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-6 py-3">
                      <dt className="text-muted">{k}</dt>
                      <dd className="text-end text-paper" dir="auto">
                        {v}
                      </dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-4 text-[14px] text-muted">{t('composer.payAtPickup')}</p>
                <div className="mt-10 flex flex-wrap items-center gap-6">
                  <button
                    type="button"
                    onClick={again}
                    className="inline-flex h-12 items-center rounded-full border border-champagne px-6 text-[15px] text-gold-light hover:bg-champagne hover:text-fournil"
                  >
                    {t('composer.done.again')}
                  </button>
                  <TLink to="/" className="u-link text-[15px] text-paper/80">
                    {t('composer.done.home')}
                  </TLink>
                </div>
              </m.div>
            ) : (
              <m.form
                key="form"
                id="composer-form"
                noValidate
                onSubmit={submit}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.4 }}
                className="wrap py-10 lg:py-14"
                aria-labelledby={id('title')}
              >
                <p className="text-[15px] text-gold-light">{t('composer.kicker')}</p>
                <h1 id={id('title')} className="display mt-4 text-[clamp(44px,4.6vw,80px)] text-ivory">
                  {t('composer.title')}
                </h1>
                <p className="mt-5 max-w-[42ch] text-paper/70">{t('composer.intro')}</p>

                {/* 1. savoury or sweet */}
                <Step n={1} title={t('composer.steps.style')}>
                  <div
                    role="radiogroup"
                    aria-label={t('composer.steps.style')}
                    className="grid grid-cols-2 gap-2"
                  >
                    {STYLES.map((s) => (
                      <label
                        key={s}
                        className={`relative flex cursor-pointer flex-col gap-1 rounded-2xl border p-4 transition-colors duration-300 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-champagne ${d.style === s ? 'border-beurre bg-beurre text-fournil' : 'border-white/15 text-paper hover:border-white/35'}`}
                      >
                        <input
                          type="radio"
                          name="style"
                          value={s}
                          checked={d.style === s}
                          onChange={() => setStyle(s)}
                          className="sr-only"
                        />
                        <span className="serif text-[24px] leading-none">{t(`composer.style.${s}`)}</span>
                        <span className={`text-[13px] ${d.style === s ? 'text-fournil/70' : 'text-muted'}`}>
                          {t(`composer.styleHint.${s}`)}
                        </span>
                      </label>
                    ))}
                  </div>
                </Step>

                {/* 2. fillings */}
                <Step
                  n={2}
                  title={t('composer.steps.fillings')}
                  aside={t('composer.fillingsCount', { count: d.fillings.length, max: maxFillings })}
                >
                  <fieldset
                    id={id('fillings')}
                    tabIndex={-1}
                    aria-describedby={errors.fillings ? id('fillings-err') : id('fillings-hint')}
                    className="outline-none"
                  >
                    <legend className="sr-only">{t('composer.steps.fillings')}</legend>
                    <p id={id('fillings-hint')} className="mb-4 text-[14px] text-muted">
                      {t('composer.fillingsHint', { max: maxFillings })}
                    </p>
                    <div className="grid grid-cols-1 gap-2 xs:grid-cols-2">
                      {menu.map((f) => {
                        const on = d.fillings.includes(f.id)
                        const full = !on && d.fillings.length >= maxFillings
                        return (
                          <label
                            key={f.id}
                            className={`flex items-center gap-3 rounded-xl border px-3.5 py-3 transition-colors duration-300 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-champagne ${on ? 'border-dorure bg-dorure/15' : 'border-white/15 hover:border-white/30'} ${full ? 'cursor-not-allowed opacity-45' : 'cursor-pointer'}`}
                          >
                            <input
                              type="checkbox"
                              checked={on}
                              disabled={full}
                              onChange={() => toggle(f.id)}
                              className="sr-only"
                            />
                            <span
                              aria-hidden
                              className="relative grid h-5 w-5 shrink-0 place-items-center rounded-full ring-1 ring-white/25"
                              style={{ background: f.color }}
                            >
                              {on && (
                                <svg viewBox="0 0 12 12" className="h-3 w-3" aria-hidden>
                                  <path
                                    d="M2.5 6.2 5 8.5l4.5-5"
                                    fill="none"
                                    stroke={['caviar', 'chocolate'].includes(f.id) ? '#fbf3dc' : '#2b1a10'}
                                    strokeWidth="1.6"
                                  />
                                </svg>
                              )}
                            </span>
                            <span className="min-w-0 flex-1 text-[15px] text-paper">
                              {t(`composer.fillings.${f.id}.name`)}
                            </span>
                            <span className="shrink-0 text-[13px] tabular-nums text-muted">
                              +{price(f.price)}
                            </span>
                          </label>
                        )
                      })}
                    </div>
                    <FieldError id={id('fillings-err')} error={err('fillings')} />
                  </fieldset>
                </Step>

                {/* 3. quantity */}
                <Step n={3} title={t('composer.steps.quantity')}>
                  <div className="flex items-center gap-4">
                    <button
                      type="button"
                      onClick={() => setQty(d.quantity - 1)}
                      disabled={d.quantity <= 1}
                      aria-label={t('composer.fewer')}
                      className="grid h-12 w-12 place-items-center rounded-full border border-white/20 text-[22px] text-paper transition-colors hover:border-champagne disabled:opacity-35"
                    >
                      <span aria-hidden>−</span>
                    </button>
                    <output
                      id={id('quantity')}
                      aria-live="polite"
                      className="serif w-12 text-center text-[34px] tabular-nums text-ivory"
                    >
                      {d.quantity}
                    </output>
                    <button
                      type="button"
                      onClick={() => setQty(d.quantity + 1)}
                      disabled={d.quantity >= maxQuantity}
                      aria-label={t('composer.more')}
                      className="grid h-12 w-12 place-items-center rounded-full border border-white/20 text-[22px] text-paper transition-colors hover:border-champagne disabled:opacity-35"
                    >
                      <span aria-hidden>+</span>
                    </button>
                    <span className="ms-2 text-[14px] text-muted">
                      {price(unit)} {t('composer.each')}
                    </span>
                  </div>
                  <FieldError id={id('quantity-err')} error={err('quantity')} />
                </Step>

                {/* 4. note */}
                <Step n={4} title={t('composer.steps.note')}>
                  <Field id={id('note')} label={t('composer.steps.note')} error={err('note')} filled>
                    <textarea
                      id={id('note')}
                      rows={2}
                      maxLength={noteMaxLength}
                      value={d.note}
                      placeholder={t('composer.notePlaceholder')}
                      onChange={(e) => setD((x) => ({ ...x, note: e.target.value }))}
                      aria-invalid={!!errors.note}
                      aria-describedby={errors.note ? id('note-err') : undefined}
                    />
                  </Field>
                  <p className="mt-2 text-end text-[12px] tabular-nums text-muted" aria-hidden>
                    {d.note.length}/{noteMaxLength}
                  </p>
                </Step>

                {/* 5. details */}
                <Step n={5} title={t('composer.steps.details')}>
                  <div className="grid gap-7">
                    <Field id={id('name')} label={t('composer.name')} error={err('name')} filled={!!d.name}>
                      <input
                        id={id('name')}
                        autoComplete="name"
                        maxLength={80}
                        value={d.name}
                        onChange={(e) => setD((x) => ({ ...x, name: e.target.value }))}
                        aria-invalid={!!errors.name}
                        aria-describedby={errors.name ? id('name-err') : undefined}
                        required
                      />
                    </Field>
                    <Field
                      id={id('phone')}
                      label={t('composer.phone')}
                      error={err('phone')}
                      filled
                      hint={t('composer.phoneHint')}
                    >
                      <input
                        id={id('phone')}
                        type="tel"
                        inputMode="tel"
                        autoComplete="tel"
                        dir="ltr"
                        maxLength={20}
                        placeholder={t('composer.phonePlaceholder')}
                        value={d.phone}
                        onChange={(e) => setD((x) => ({ ...x, phone: e.target.value }))}
                        aria-invalid={!!errors.phone}
                        aria-describedby={errors.phone ? id('phone-err') : id('phone-hint')}
                      />
                    </Field>
                  </div>
                </Step>

                {/* 6. pickup */}
                <Step n={6} title={t('composer.steps.pickup')}>
                  {slots.length ? (
                    <Field id={id('slot')} label={t('composer.pickup')} error={err('slot')} filled>
                      <select
                        id={id('slot')}
                        value={d.slot ?? ''}
                        onChange={(e) => setD((x) => ({ ...x, slot: e.target.value || null }))}
                        aria-invalid={!!errors.slot}
                        aria-describedby={errors.slot ? id('slot-err') : undefined}
                        required
                      >
                        {Object.entries(byDay).map(([n, list]) => (
                          <optgroup key={n} label={day(+n)}>
                            {list.map((s) => (
                              <option key={s.id} value={s.id}>
                                {day(s.day)} {formatTime(s.at, lang)}
                              </option>
                            ))}
                          </optgroup>
                        ))}
                      </select>
                    </Field>
                  ) : (
                    <p id={id('slot')} tabIndex={-1} className="text-paper/75">
                      {t('composer.noSlots')}
                    </p>
                  )}
                </Step>

                {/* summary: the breakdown, then the total and the send button */}
                <section aria-labelledby={id('summary')} className="mt-12 border-t border-white/10 pt-7">
                  <h2 id={id('summary')} className="mb-4 text-[17px] text-ivory">
                    {t('composer.summary')}
                  </h2>
                  <dl className="space-y-1.5 text-[14px]">
                    <div className="flex justify-between gap-4">
                      <dt className="text-paper/80">{t('composer.base')}</dt>
                      <dd className="tabular-nums text-muted">{price(site.composer.basePrice)}</dd>
                    </div>
                    {d.fillings.map((f) => (
                      <div key={f} className="flex justify-between gap-4">
                        <dt className="text-paper/80">{t(`composer.fillings.${f}.name`)}</dt>
                        <dd className="tabular-nums text-muted">
                          +{price(site.composer.fillings[d.style].find((x) => x.id === f)?.price ?? 0)}
                        </dd>
                      </div>
                    ))}
                    {d.quantity > 1 && (
                      <div className="flex justify-between gap-4">
                        <dt className="text-paper/80">{t('composer.quantity')}</dt>
                        <dd className="tabular-nums text-muted">× {d.quantity}</dd>
                      </div>
                    )}
                  </dl>
                  <p className="mt-4 text-[13px] text-muted">{t('composer.payAtPickup')}</p>
                  <FieldError
                    id={id('submit-err')}
                    error={failed ? t('composer.errors.submit') : undefined}
                  />
                </section>

                {/* desktop: the total and the send button stay in view at the foot of the column */}
                <div className="sticky bottom-4 mt-6 hidden items-center justify-between gap-4 rounded-full border border-white/15 bg-noir/85 py-2.5 pe-2.5 ps-6 backdrop-blur-md lg:flex">
                  <p className="flex items-baseline gap-3">
                    <span className="text-[13px] text-muted">{t('composer.total')}</span>
                    <span
                      className="serif text-[26px] leading-none tabular-nums text-ivory"
                      aria-live="polite"
                    >
                      {price(total)}
                    </span>
                  </p>
                  <SubmitButton sending={sending} label={t('composer.submit')} busy={t('composer.sending')} />
                </div>
              </m.form>
            )}
          </AnimatePresence>
        </div>
      </div>
      {/* phones: total and send stay in reach while the form is on screen (sticky, so it stops above the footer) */}
      {!done && (
        <div className="sticky bottom-0 z-30 flex items-center justify-between gap-4 border-t border-white/10 bg-noir/90 px-[var(--gutter)] pb-[max(12px,env(safe-area-inset-bottom))] pt-3 backdrop-blur-md lg:hidden">
          <div>
            <p className="text-[12px] text-muted">{t('composer.total')}</p>
            <p className="serif text-[24px] leading-tight tabular-nums text-ivory">{price(total)}</p>
          </div>
          <SubmitButton sending={sending} label={t('composer.submit')} busy={t('composer.sending')} />
        </div>
      )}
    </main>
  )
}

function Step({
  n,
  title,
  aside,
  children,
}: {
  n: number
  title: string
  aside?: string
  children: ReactNode
}) {
  return (
    <section className="mt-12 border-t border-white/10 pt-7">
      <div className="mb-5 flex items-baseline justify-between gap-4">
        <h2 className="flex items-baseline gap-3 text-[17px] text-ivory">
          <span className="serif text-[20px] text-champagne tabular-nums" aria-hidden>
            {n}
          </span>
          {title}
        </h2>
        {aside && <p className="text-[13px] tabular-nums text-muted">{aside}</p>}
      </div>
      {children}
    </section>
  )
}

function SubmitButton({
  sending,
  label,
  busy,
  className = '',
}: {
  sending: boolean
  label: string
  busy: string
  className?: string
}) {
  return (
    <button
      type="submit"
      form="composer-form"
      disabled={sending}
      className={`inline-flex h-12 shrink-0 items-center rounded-full bg-beurre px-7 text-[15px] text-fournil transition-colors hover:bg-mie disabled:opacity-60 ${className}`}
    >
      {sending ? busy : label}
    </button>
  )
}
