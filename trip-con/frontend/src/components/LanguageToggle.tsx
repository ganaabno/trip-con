import { useI18n } from '../lib/i18'

type LanguageToggleProps = {
  className?: string
}

export const LanguageToggle = ({ className = '' }: LanguageToggleProps) => {
  const { language, setLanguage } = useI18n()

  return (
    <div
      className={`inline-flex items-center rounded-full border border-slate-200 bg-white/90 p-1 shadow-soft ${className}`}
      aria-label="Language toggle"
    >
      <button
        type="button"
        onClick={() => setLanguage('en')}
        className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
          language === 'en'
            ? 'bg-[rgb(var(--brand-500))] text-white'
            : 'text-slate-600 hover:text-slate-900'
        }`}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => setLanguage('mn')}
        className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
          language === 'mn'
            ? 'bg-[rgb(var(--brand-500))] text-white'
            : 'text-slate-600 hover:text-slate-900'
        }`}
      >
        MN
      </button>
    </div>
  )
}
