import { categories } from '../../data/categories'
import { getCategoryCopy, useI18n } from '../../lib/i18'
import { SectionHeading } from '../SectionHeading'
import { categoryAccent } from './config'

export const TravelStylesSection = () => {
  const { language, t } = useI18n()

  return (
    <section className="mx-auto max-w-6xl px-6 pb-8">
      <div className="rounded-3xl border border-white/80 bg-white/80 px-6 py-10 shadow-soft backdrop-blur">
        <div className="grid gap-6 lg:grid-cols-[1.3fr_0.7fr] lg:items-center">
          <div>
            <SectionHeading
              eyebrow={t('travelStylesEyebrow')}
              title={t('travelStylesTitle')}
              subtitle={t('travelStylesSubtitle')}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {categories.map((category) => (
              (() => {
                const key = category.key as
                  | 'culture'
                  | 'coastal'
                  | 'adventure'
                  | 'food'
                  | 'wellness'
                  | 'family'
                const localized = getCategoryCopy(language, key)

                return (
                  <div
                    key={category.key}
                    className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white/80 p-4"
                  >
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-2xl text-xs font-semibold ${categoryAccent[category.accent]}`}
                    >
                      {localized.label
                        .split(' ')
                        .map((word) => word[0])
                        .slice(0, 2)
                        .join('')}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {localized.label}
                      </p>
                      <p className="text-xs text-slate-500">
                        {localized.description}
                      </p>
                    </div>
                  </div>
                )
              })()
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
