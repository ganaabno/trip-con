type SectionHeadingProps = {
  eyebrow?: string
  title: string
  subtitle?: string
  align?: 'left' | 'center'
}

export const SectionHeading = ({
  eyebrow,
  title,
  subtitle,
  align = 'left',
}: SectionHeadingProps) => {
  const alignment = align === 'center' ? 'text-center items-center' : 'items-start'

  return (
    <div className={`flex flex-col gap-3 ${alignment}`}>
      {eyebrow ? (
        <span className="text-xs font-semibold uppercase tracking-[0.28em] text-slate-500">
          {eyebrow}
        </span>
      ) : null}
      <h2 className="text-3xl font-semibold text-slate-900 md:text-4xl">
        {title}
      </h2>
      {subtitle ? (
        <p className="max-w-2xl text-base text-slate-600 md:text-lg">{subtitle}</p>
      ) : null}
    </div>
  )
}
