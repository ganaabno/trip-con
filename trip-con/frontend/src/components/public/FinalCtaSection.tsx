import { ArrowRightIcon } from '../icons'
import { useI18n } from '../../lib/i18'

export const FinalCtaSection = () => {
  const { t } = useI18n()

  return (
    <section className="mx-auto max-w-6xl px-6 pb-20">
      <div className="grid gap-6 rounded-3xl border border-white/80 bg-[linear-gradient(135deg,rgb(var(--brand-500)/0.18),rgb(var(--sun-500)/0.18))] p-8 shadow-soft backdrop-blur md:grid-cols-[1.2fr_0.8fr] md:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-slate-500">
            {t('finalCtaEyebrow')}
          </p>
          <h2 className="mt-3 text-3xl font-semibold text-slate-900 md:text-4xl">
            {t('finalCtaTitle')}
          </h2>
          <p className="mt-3 text-base text-slate-600">
            {t('finalCtaSubtitle')}
          </p>
        </div>
        <div className="flex flex-col gap-3">
          <a
            href="/chat"
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[rgb(var(--ink-900))] px-6 py-3 text-sm font-semibold text-white shadow-soft transition hover:-translate-y-px"
          >
            {t('finalCtaStartPlan')}
            <ArrowRightIcon size={16} />
          </a>
          <a
            href="#concierge"
            className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white/80 px-6 py-3 text-sm font-semibold text-slate-700"
          >
            {t('finalCtaTalkAgent')}
          </a>
        </div>
      </div>
    </section>
  )
}
