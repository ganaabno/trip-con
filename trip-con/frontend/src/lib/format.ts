export const formatCurrency = (value: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(value)

const parseDate = (value: string) => new Date(`${value}T00:00:00`)

export const formatDate = (value: string) =>
  new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
  }).format(parseDate(value))

export const formatDateRange = (start: string, end: string) =>
  `${formatDate(start)} to ${formatDate(end)}`
