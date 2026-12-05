import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { AnimatePresence, m } from 'framer-motion'
import { gsap } from '@/lib/gsap'
import { EASE } from '@/lib/motion'
import { useLang, useT } from '@/hooks/useLang'
import { prefersReducedMotion } from '@/lib/device'
import { site } from '@/content/site'
import { collection } from '@/content/data'
import { Seal } from './Logo'
import { Magnetic } from './Magnetic'

type Values = {
  name: string
  phone: string
  date: string
  occasion: string
  dessert: string
  message: string
}
type Errors = Partial<Record<keyof Values | 'submit', string>>

const empty: Values = { name: '', phone: '', date: '', occasion: '', dessert: '', message: '' }

const tomorrow = () => {
  const d = new Date()
  d.setDate(d.getDate() + 1)
  return d.toISOString().slice(0, 10)
}

function validate(v: Values, t: (k: string) => string): Errors {
  const e: Errors = {}
  if (v.name.trim().length < 2) e.name = t('order.errors.name')
  if (!/^\+?[\d\s().-]{8,}$/.test(v.phone.trim()) || v.phone.replace(/\D/g, '').length < 8)
    e.phone = t('order.errors.phone')
  if (!v.date || v.date < tomorrow()) e.date = t('order.errors.date')
  if (!v.occasion) e.occasion = t('order.errors.occasion')
  if (!v.dessert) e.dessert = t('order.errors.dessert')
  return e
}

function Field({
  id,
  label,
  error,
  filled,
  hint,
  children,
}: {
  id: string
  label: string
  error?: string
  filled: boolean
  hint?: string
  children: ReactNode
}) {
  return (
    <div className={`field ${filled ? 'is-filled' : ''} ${error ? 'has-error' : ''}`}>
      {children}
      <label htmlFor={id}>{label}</label>
      <span className="focus-line" aria-hidden />
      {hint && !error && (
        <p id={`${id}-hint`} className="lab lab-sm mt-2 text-muted">
          {hint}
        </p>
      )}
      <AnimatePresence initial={false}>
        {error && (
          <m.p
            key="err"
            id={`${id}-err`}
            initial={{ opacity: 0, height: 0, y: -4 }}
            animate={{ opacity: 1, height: 'auto', y: 0 }}
            exit={{ opacity: 0, height: 0, y: -4 }}
            transition={{ duration: 0.35, ease: EASE.out }}
            className="overflow-hidden pt-2 text-[13px] text-[#e0907c]"
          >
            {error}
          </m.p>
        )}
      </AnimatePresence>
    </div>
  )
}

/**
 * Order request form: floating labels, inline validation on blur and submit, and a wax-seal stamp on success.
 * Posts JSON to `site.orderEndpoint` when set (VITE_ORDER_ENDPOINT); otherwise simulates success.
 */
export function OrderForm({ idPrefix = 'order' }: { idPrefix?: string }) {
  const { t, lang } = useLang()
  const tt = useT()
  const uid = useId().replace(/:/g, '')
  const id = (k: string) => `${idPrefix}-${uid}-${k}`
  const [v, setV] = useState<Values>(empty)
  const [errors, setErrors] = useState<Errors>({})
  const [touched, setTouched] = useState<Partial<Record<keyof Values, boolean>>>({})
  const [status, setStatus] = useState<'idle' | 'sending' | 'done'>('idle')
  const [sentName, setSentName] = useState('')
  const formRef = useRef<HTMLFormElement>(null)
  const doneRef = useRef<HTMLDivElement>(null)
  const occasions = tt<string[]>('order.occasions')
  const extras = tt<string[]>('order.extras')

  const set = (k: keyof Values) => (e: { target: { value: string } }) => {
    const next = { ...v, [k]: e.target.value }
    setV(next)
    if (touched[k]) setErrors((prev) => ({ ...prev, [k]: validate(next, t)[k] }))
  }
  const blur = (k: keyof Values) => () => {
    setTouched((p) => ({ ...p, [k]: true }))
    setErrors((prev) => ({ ...prev, [k]: validate(v, t)[k] }))
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const errs = validate(v, t)
    setErrors(errs)
    setTouched({ name: true, phone: true, date: true, occasion: true, dessert: true })
    const first = Object.keys(errs)[0]
    if (first) {
      formRef.current?.querySelector<HTMLElement>(`#${CSS.escape(id(first))}`)?.focus()
      return
    }
    setStatus('sending')
    try {
      if (site.orderEndpoint) {
        const res = await fetch(site.orderEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ ...v, lang }),
        })
        if (!res.ok) throw new Error(String(res.status))
      } else {
        await new Promise((r) => setTimeout(r, 900))
      }
      setSentName(v.name.trim().split(/\s+/)[0])
      setStatus('done')
    } catch {
      setStatus('idle')
      setErrors({ submit: t('order.errors.submit') })
    }
  }

  // seal stamp
  useEffect(() => {
    if (status !== 'done' || !doneRef.current) return
    const q = gsap.utils.selector(doneRef.current)
    doneRef.current.focus()
    if (prefersReducedMotion()) return
    const tl = gsap.timeline()
    tl.fromTo(
      q('[data-stamp]'),
      { scale: 2.6, rotate: -28, opacity: 0 },
      { scale: 1, rotate: -8, opacity: 1, duration: 0.55, ease: 'power4.in' },
    )
      .fromTo(
        q('[data-ring]'),
        { scale: 0.8, opacity: 0.7 },
        { scale: 1.9, opacity: 0, duration: 0.9, ease: 'power2.out' },
        '>-0.05',
      )
      .fromTo(doneRef.current, { x: -3 }, { x: 0, duration: 0.4, ease: 'elastic.out(1, 0.3)' }, '<')
      .from(
        q('[data-after]'),
        { opacity: 0, y: 16, stagger: 0.08, duration: 0.7, ease: 'power3.out' },
        '<0.1',
      )
  }, [status])

  if (status === 'done') {
    return (
      <div
        ref={doneRef}
        tabIndex={-1}
        role="status"
        className="flex flex-col items-start gap-8 py-6 outline-none"
      >
        <div className="relative">
          <span data-ring className="absolute inset-0 rounded-full border border-champagne" aria-hidden />
          <Seal data-stamp decorative className="h-32 w-32" />
        </div>
        <h3 data-after className="display text-[clamp(40px,4vw,68px)] text-ivory">
          {t('order.success.title')}
        </h3>
        <p data-after className="max-w-[44ch] text-paper/75">
          {t('order.success.body', { name: sentName })}
        </p>
        <button
          data-after
          type="button"
          className="lab u-link text-champagne"
          onClick={() => {
            setV(empty)
            setTouched({})
            setErrors({})
            setStatus('idle')
          }}
        >
          {t('order.success.again')}
        </button>
      </div>
    )
  }

  const described = (k: keyof Values, hint = false) =>
    errors[k] ? `${id(k)}-err` : hint ? `${id(k)}-hint` : undefined

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={submit}
      aria-label={t('order.formTitle')}
      className="grid gap-x-10 gap-y-7 sm:grid-cols-2"
    >
      <Field id={id('name')} label={t('order.fields.name')} error={errors.name} filled={!!v.name}>
        <input
          id={id('name')}
          name="name"
          autoComplete="name"
          value={v.name}
          onChange={set('name')}
          onBlur={blur('name')}
          aria-invalid={!!errors.name}
          aria-describedby={described('name')}
          required
        />
      </Field>
      <Field id={id('phone')} label={t('order.fields.phone')} error={errors.phone} filled={!!v.phone}>
        <input
          id={id('phone')}
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          dir="ltr"
          value={v.phone}
          onChange={set('phone')}
          onBlur={blur('phone')}
          aria-invalid={!!errors.phone}
          aria-describedby={described('phone')}
          required
        />
      </Field>
      <Field id={id('date')} label={t('order.fields.date')} error={errors.date} filled>
        <input
          id={id('date')}
          name="date"
          type="date"
          min={tomorrow()}
          value={v.date}
          onChange={set('date')}
          onBlur={blur('date')}
          aria-invalid={!!errors.date}
          aria-describedby={described('date')}
          required
        />
      </Field>
      <Field
        id={id('occasion')}
        label={t('order.fields.occasion')}
        error={errors.occasion}
        filled={!!v.occasion}
      >
        <select
          id={id('occasion')}
          name="occasion"
          value={v.occasion}
          onChange={set('occasion')}
          onBlur={blur('occasion')}
          aria-invalid={!!errors.occasion}
          aria-describedby={described('occasion')}
          required
        >
          <option value="" disabled hidden />
          {occasions.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      </Field>
      <div className="sm:col-span-2">
        <Field
          id={id('dessert')}
          label={t('order.fields.dessert')}
          error={errors.dessert}
          filled={!!v.dessert}
        >
          <select
            id={id('dessert')}
            name="dessert"
            value={v.dessert}
            onChange={set('dessert')}
            onBlur={blur('dessert')}
            aria-invalid={!!errors.dessert}
            aria-describedby={described('dessert')}
            required
          >
            <option value="" disabled hidden />
            <optgroup label={t('collection.kicker')}>
              {collection.map((c) => (
                <option key={c.id} value={t(`collection.items.${c.id}.name`)}>
                  {t(`collection.items.${c.id}.name`)}
                </option>
              ))}
            </optgroup>
            <optgroup label={t('pages.atelier.conceptsTitle')}>
              {extras.map((x) => (
                <option key={x} value={x}>
                  {x}
                </option>
              ))}
            </optgroup>
          </select>
        </Field>
      </div>
      <div className="sm:col-span-2">
        <Field
          id={id('message')}
          label={t('order.fields.message')}
          filled={!!v.message}
          hint={t('order.fields.messageHint')}
        >
          <textarea
            id={id('message')}
            name="message"
            rows={4}
            value={v.message}
            onChange={set('message')}
            aria-describedby={described('message', true)}
          />
        </Field>
      </div>
      <div className="flex flex-wrap items-center gap-6 pt-4 sm:col-span-2">
        <Magnetic>
          <button
            type="submit"
            className="btn-gold px-10 py-5"
            disabled={status === 'sending'}
            data-cursor="order"
          >
            <span data-magnetic-text>{status === 'sending' ? t('order.sending') : t('order.submit')}</span>
          </button>
        </Magnetic>
        {errors.submit && (
          <p role="alert" className="text-[14px] text-[#e0907c]">
            {errors.submit}
          </p>
        )}
      </div>
    </form>
  )
}
