import type { Category } from '../../data/categories'
import type { Destination } from '../../data/destinations'
import { CompassIcon, ShieldIcon, SparkIcon } from '../icons'
import type { BudgetTier } from './types'

export const stats = [
  { label: 'Curated tours', value: '120+' },
  { label: 'Partner cities', value: '52' },
  { label: 'Local trip agents', value: '38' },
]

export const preferenceOptions = [
  { label: 'Culture', value: 'culture' },
  { label: 'Coastal', value: 'coastal' },
  { label: 'Adventure', value: 'adventure' },
  { label: 'Food', value: 'food' },
  { label: 'Wellness', value: 'wellness' },
  { label: 'Nature', value: 'nature' },
  { label: 'Family', value: 'family' },
]

export const tierOptions: BudgetTier[] = ['any', 'economy', 'standard', 'premium']

export const travelerOptions = [1, 2, 3, 4, 5, 6]

const mntFormatter = new Intl.NumberFormat('en-US')
export const formatMnt = (value: number) => `${mntFormatter.format(value)} MNT`

export const destinationStyles: Record<Destination['vibe'], string> = {
  coastal: 'from-sky-200 via-cyan-100 to-amber-100',
  heritage: 'from-amber-200 via-orange-100 to-rose-100',
  desert: 'from-orange-200 via-amber-100 to-yellow-100',
  island: 'from-cyan-200 via-sky-100 to-amber-100',
  mountain: 'from-emerald-200 via-lime-100 to-stone-100',
  tropical: 'from-teal-200 via-emerald-100 to-amber-100',
  scenic: 'from-slate-200 via-sky-100 to-blue-100',
}

export const categoryAccent: Record<Category['accent'], string> = {
  sun: 'bg-[rgb(var(--sun-500)/0.16)] text-[rgb(var(--coral-500))]',
  sea: 'bg-[rgb(var(--brand-500)/0.16)] text-[rgb(var(--brand-600))]',
  leaf: 'bg-[rgb(var(--leaf-500)/0.16)] text-[rgb(var(--leaf-500))]',
  coral: 'bg-[rgb(var(--coral-500)/0.16)] text-[rgb(var(--coral-500))]',
}

type HowItWorksStep = {
  title: string
  description: string
  icon: typeof CompassIcon
}

export const howItWorksSteps: HowItWorksStep[] = [
  {
    title: 'Share your budget and dates',
    description: 'Tell the concierge your travel window, budget, and pace.',
    icon: CompassIcon,
  },
  {
    title: 'We match tours instantly',
    description: 'A smart ranking combines price, availability, and vibe.',
    icon: SparkIcon,
  },
  {
    title: 'Book with a local agent',
    description: 'Lock in plans and chat with real partners on the ground.',
    icon: ShieldIcon,
  },
]
