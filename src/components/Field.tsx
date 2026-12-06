import type { ReactNode } from 'react'
import { AnimatePresence, m } from 'framer-motion'
import { EASE } from '@/lib/motion'

/**
 * A form field with a floating label, a focus line and an animated error (styles: `.field` in globals.css).
 * The control passed as children should set `aria-describedby` to `${id}-err` when there is an error, or to
 * `${id}-hint` when there is a hint.
 */
export function Field({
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
        <p id={`${id}-hint`} className="mt-2 text-[13px] text-muted">
          {hint}
        </p>
      )}
      <FieldError id={`${id}-err`} error={error} />
    </div>
  )
}

export function FieldError({ id, error }: { id: string; error?: string }) {
  return (
    <AnimatePresence initial={false}>
      {error && (
        <m.p
          key="err"
          id={id}
          initial={{ opacity: 0, height: 0, y: -4 }}
          animate={{ opacity: 1, height: 'auto', y: 0 }}
          exit={{ opacity: 0, height: 0, y: -4 }}
          transition={{ duration: 0.35, ease: EASE.out }}
          className="overflow-hidden pt-2 text-[14px] text-[#e8a08c]"
        >
          {error}
        </m.p>
      )}
    </AnimatePresence>
  )
}
