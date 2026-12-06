import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { gsap } from '@/lib/gsap'
import { lockScroll } from '@/lib/scroll'
import { useLenis } from '@/hooks/useLenis'
import { ui, useStore } from '@/lib/store'
import { prefersReducedMotion } from '@/lib/device'
import { TLink } from './TLink'
import { Mark, Wordmark } from './Logo'
import { Magnetic } from './Magnetic'
import { LangSwitcher, SoundToggle } from './Chrome'

const LINKS = [
  { to: '/collection', key: 'nav.collection' },
  { to: '/atelier', key: 'nav.atelier' },
  { to: '/contact', key: 'nav.contact' },
  { to: '/composer', key: 'nav.order' },
]

/** Minimal sticky navbar: hides on scroll down, returns on scroll up, glass once scrolled. */
export function Nav() {
  const { t } = useTranslation()
  const [hidden, setHidden] = useState(false)
  const [solid, setSolid] = useState(false)
  const open = useStore(ui, (s) => s.menuOpen)

  useLenis((s) => {
    setSolid(s.y > 40)
    if (s.y < 140) setHidden(false)
    else if (s.direction === 1 && Math.abs(s.velocity) > 0.4) setHidden(true)
    else if (s.direction === -1) setHidden(false)
  })

  // The menu is a sibling, not a child: the header's translate transform would otherwise become the containing
  // block of the fixed menu and clip it to the header's height.
  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-[70] transition-transform duration-700 ease-out-expo ${hidden && !open ? '-translate-y-full' : 'translate-y-0'}`}
      >
        <div
          aria-hidden
          className={`absolute inset-0 border-b border-white/[0.06] bg-noir/60 backdrop-blur-xl transition-opacity duration-500 ${solid && !open ? 'opacity-100' : 'opacity-0'}`}
        />
        <nav
          aria-label={t('nav.primary')}
          className="wrap relative flex h-[var(--nav-h)] items-center justify-between gap-6"
        >
          <TLink to="/" className="flex items-center gap-3.5" aria-label={`Bakeology — ${t('nav.home')}`}>
            <Mark className="h-9 w-auto" />
            <Wordmark variant="cream" className="hidden h-[11px] w-auto sm:block" aria-hidden />
          </TLink>

          <ul className="hidden items-center gap-10 md:flex">
            {LINKS.slice(0, 2).map((l) => (
              <li key={l.to}>
                <TLink to={l.to} className="u-link lab text-paper/80 transition-colors hover:text-paper">
                  {t(l.key)}
                </TLink>
              </li>
            ))}
          </ul>

          <div className="flex items-center gap-2 sm:gap-3">
            <LangSwitcher className="hidden md:flex" />
            <SoundToggle />
            <Magnetic className="hidden md:inline-block">
              <TLink to="/composer" className="btn-gold h-11 rounded-full px-6" data-cursor="order">
                <span data-magnetic-text>{t('nav.order')}</span>
              </TLink>
            </Magnetic>
            <button
              type="button"
              className="grid h-11 w-11 place-items-center rounded-full border border-white/10 md:hidden"
              aria-expanded={open}
              aria-controls="mobile-menu"
              aria-label={open ? t('nav.close') : t('nav.menu')}
              onClick={() => ui.set({ menuOpen: !open })}
            >
              <span className="relative block h-3 w-5" aria-hidden>
                <span
                  className={`absolute inset-x-0 top-0 h-px bg-paper transition-transform duration-500 ${open ? 'translate-y-1.5 rotate-45' : ''}`}
                />
                <span
                  className={`absolute inset-x-0 bottom-0 h-px bg-paper transition-transform duration-500 ${open ? '-translate-y-1.5 -rotate-45' : ''}`}
                />
              </span>
            </button>
          </div>
        </nav>
      </header>
      <MobileMenu open={open} />
    </>
  )
}

function MobileMenu({ open }: { open: boolean }) {
  const { t } = useTranslation()
  const ref = useRef<HTMLDivElement>(null)
  const wasOpen = useRef(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (!open && !wasOpen.current) return
    wasOpen.current = open
    lockScroll(open)
    const items = el.querySelectorAll('[data-item]')
    if (open) {
      gsap.set(el, { display: 'flex' })
      if (prefersReducedMotion()) gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.3 })
      else {
        gsap.fromTo(
          el,
          { clipPath: 'inset(0 0 100% 0)' },
          { clipPath: 'inset(0 0 0% 0)', duration: 0.8, ease: 'power4.inOut' },
        )
        gsap.fromTo(
          items,
          { yPercent: 120 },
          { yPercent: 0, duration: 0.9, stagger: 0.07, ease: 'power4.out', delay: 0.25 },
        )
      }
      el.querySelector<HTMLElement>('a')?.focus({ preventScroll: true })
      const esc = (e: KeyboardEvent) => e.key === 'Escape' && ui.set({ menuOpen: false })
      window.addEventListener('keydown', esc)
      return () => window.removeEventListener('keydown', esc)
    }
    gsap.to(el, {
      clipPath: 'inset(0 0 100% 0)',
      opacity: 1,
      duration: 0.6,
      ease: 'power3.inOut',
      onComplete: () => void gsap.set(el, { display: 'none' }),
    })
  }, [open])

  return (
    <div
      ref={ref}
      id="mobile-menu"
      className="fixed inset-0 z-[65] hidden flex-col justify-between bg-noir px-[var(--gutter)] pb-10 pt-[calc(var(--nav-h)+4vh)] md:!hidden"
      aria-hidden={!open}
    >
      <ul className="flex flex-col gap-2">
        {[{ to: '/', key: 'nav.home' }, ...LINKS].map((l) => (
          <li key={l.to} className="overflow-hidden">
            <TLink
              to={l.to}
              data-item
              className="display block py-1 text-[15vw] text-paper"
              tabIndex={open ? 0 : -1}
            >
              {t(l.key)}
            </TLink>
          </li>
        ))}
      </ul>
      <div className="flex items-center justify-between border-t border-white/10 pt-6">
        <LangSwitcher />
        <span className="lab text-muted">{t('footer.baked')}</span>
      </div>
    </div>
  )
}
