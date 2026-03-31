import { howItWorksSteps } from './config'
import { getHowItWorksCopy, useI18n } from '../../lib/i18'

export const HowItWorksSection = () => {
  const { language } = useI18n()
  const localizedSteps = getHowItWorksCopy(language)

  return (
    <section className="mx-auto max-w-6xl px-6 py-16">
      <div className="grid gap-8 lg:grid-cols-3">
        {howItWorksSteps.map((step, index) => {
          const Icon = step.icon
          const localized = localizedSteps[index]

          return (
            <div
              key={step.title}
              className="rounded-3xl border border-white/80 bg-white/80 p-6 shadow-soft backdrop-blur"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[rgb(var(--brand-500))] text-white">
                <Icon size={20} />
              </div>
              <h3 className="mt-4 text-lg font-semibold text-slate-900">
                {localized?.title ?? step.title}
              </h3>
              <p className="mt-2 text-sm text-slate-600">
                {localized?.description ?? step.description}
              </p>
            </div>
          )
        })}
      </div>
    </section>
  )
}
