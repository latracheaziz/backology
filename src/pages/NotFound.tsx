import { useLang } from '@/hooks/useLang'
import { Seo } from '@/components/Seo'
import { Seal } from '@/components/Logo'
import { TLink } from '@/components/TLink'
import { Magnetic } from '@/components/Magnetic'

export default function NotFound() {
  const { t } = useLang()
  return (
    <main
      id="main"
      className="wrap grid min-h-[100svh] place-items-center pb-[10vh] pt-[calc(var(--nav-h)+10vh)]"
    >
      <Seo titleKey="meta.notFound" />
      <div className="flex max-w-[760px] flex-col items-center text-center">
        <Seal decorative className="h-24 w-24 opacity-90" />
        <p className="lab mt-10 text-muted">404</p>
        <h1 className="display mt-6 text-[clamp(44px,6vw,104px)] text-ivory">{t('pages.notFound.title')}</h1>
        <p className="mt-6 max-w-[40ch] text-paper/70">{t('pages.notFound.body')}</p>
        <div className="mt-12">
          <Magnetic>
            <TLink to="/" className="btn-gold px-10 py-5">
              <span data-magnetic-text>{t('pages.notFound.cta')}</span>
            </TLink>
          </Magnetic>
        </div>
      </div>
    </main>
  )
}
