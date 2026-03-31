import { useI18n } from '../lib/i18'
import { useCompareTours } from '../lib/compare'

export const CompareBar = () => {
  const { t } = useI18n()
  const { tourIds, clearComparedTours } = useCompareTours()

  if (tourIds.length === 0) {
    return null
  }

  return (
    <div className="fixed inset-x-0 bottom-4 z-40 flex justify-center px-4">
      <div className="flex w-full max-w-3xl items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white/95 px-4 py-3 shadow-soft backdrop-blur">
        <p className="text-sm font-medium text-slate-700">
          {tourIds.length} {t('compareBarSelected')}
        </p>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={clearComparedTours}
            className="rounded-full border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-600 transition hover:border-slate-300"
          >
            {t('compareBarClear')}
          </button>

          <a
            href="/compare"
            className="rounded-full bg-[rgb(var(--ink-900))] px-4 py-1.5 text-xs font-semibold text-white transition hover:-translate-y-px"
          >
            {t('compareBarOpen')}
          </a>
        </div>
      </div>
    </div>
  )
}
