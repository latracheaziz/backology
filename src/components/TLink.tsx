import type { AnchorHTMLAttributes, MouseEvent, ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { runTransition } from '@/lib/transition'
import { scrollToTarget } from '@/lib/scroll'
import { ui } from '@/lib/store'

type Props = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & { to: string; children: ReactNode }

/** Internal link that plays the curtain transition. Same-page hashes smooth-scroll instead. */
export function TLink({ to, children, onClick, ...rest }: Props) {
  const navigate = useNavigate()
  const location = useLocation()
  const [path, hash] = to.split('#')
  const targetPath = path || '/'

  const handle = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e)
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
    e.preventDefault()
    if (targetPath === location.pathname) {
      ui.set({ menuOpen: false })
      scrollToTarget(hash ? `#${hash}` : 0, { offset: hash ? -40 : 0 })
      return
    }
    void runTransition(() => {
      ui.set({ menuOpen: false })
      navigate(to)
    })
  }

  return (
    <a
      href={to}
      onClick={handle}
      aria-current={!hash && targetPath === location.pathname ? 'page' : undefined}
      {...rest}
    >
      {children}
    </a>
  )
}
