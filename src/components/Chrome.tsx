import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { scrollMemory } from '@/lib/scroll'
import { useLenis } from '@/hooks/useLenis'
import { ambience } from '@/lib/audio'
import { ui, useStore } from '@/lib/store'
import { runTransition } from '@/lib/transition'
import { preloadLanguage } from '@/i18n'
import { site, type Lang } from '@/content/site'

/** Thin gold scroll-progress line along the top edge. */
export function ScrollProgress() {
  const bar = useRef<HTMLDivElement>(null)
  useLenis((s) => {
    if (bar.current) bar.current.style.transform = `scaleX(${s.progress})`
  })
  return (
    <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-[75] h-px">
      <div
        ref={bar}
        className="h-full origin-left bg-gradient-to-r from-gold-light via-champagne to-gold-deep rtl:origin-right"
        style={{ transform: 'scaleX(0)' }}
      />
    </div>
  )
}

/** Very light animated film grain. */
export function Grain() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[90] overflow-hidden">
      <div className="grain" />
    </div>
  )
}

/** Ambient sound toggle with an equalizer icon. Off by default. */
export function SoundToggle({ className = '' }: { className?: string }) {
  const { t } = useTranslation()
  const on = useStore(ui, (s) => s.sound)
  const toggle = () => {
    const next = !on
    ui.set({ sound: next })
    if (next) void ambience.start()
    else ambience.stop()
  }
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={on}
      aria-label={on ? t('sound.on') : t('sound.off')}
      title={on ? t('sound.on') : t('sound.off')}
      className={`group grid h-11 w-11 place-items-center rounded-full border border-white/10 transition-colors hover:border-champagne ${on ? 'eq-on' : ''} ${className}`}
    >
      <span className="flex h-3.5 items-end gap-[3px]" aria-hidden>
        {[0, 0.25, 0.1, 0.4].map((d, i) => (
          <span
            key={i}
            className="eq-bar block h-full w-[2px] bg-champagne"
            style={{ animationDelay: `${-d}s`, animationDuration: `${0.7 + i * 0.13}s` }}
          />
        ))}
      </span>
    </button>
  )
}

const LABELS: Record<Lang, string> = { en: 'EN', ar: 'ع' }
const NAMES: Record<Lang, string> = { en: 'English', ar: 'العربية' }

/** EN / AR — switches behind the curtain, flips dir="rtl" for Arabic. */
export function LangSwitcher({ className = '' }: { className?: string }) {
  const { i18n, t } = useTranslation()
  const current = i18n.resolvedLanguage as Lang
  const change = (lng: Lang) => {
    if (lng === current) return
    void runTransition(async () => {
      scrollMemory.y = window.scrollY
      ui.set({ menuOpen: false })
      await i18n.changeLanguage(lng)
    })
  }
  return (
    <div role="group" aria-label={t('footer.language')} className={`flex items-center gap-1 ${className}`}>
      {site.languages.map((l) => (
        <button
          key={l}
          type="button"
          lang={l}
          onClick={() => change(l)}
          onPointerEnter={() => preloadLanguage(l)}
          onFocus={() => preloadLanguage(l)}
          aria-pressed={l === current}
          aria-label={NAMES[l]}
          className={`lab grid h-9 min-w-9 place-items-center px-2 transition-colors ${l === current ? 'text-champagne' : 'text-muted hover:text-paper'} ${l === 'ar' ? '!text-[15px] !tracking-normal' : ''}`}
        >
          {LABELS[l]}
        </button>
      ))}
    </div>
  )
}
