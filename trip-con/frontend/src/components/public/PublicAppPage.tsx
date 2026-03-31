import { useState } from 'react'
import { CompareBar } from '../CompareBar'
import { ConciergeSection } from './ConciergeSection'
import { FeaturedToursSection } from './FeaturedToursSection'
import { FinalCtaSection } from './FinalCtaSection'
import { HeroSection } from './HeroSection'
import { HowItWorksSection } from './HowItWorksSection'
import { PublicFooter } from './PublicFooter'
import { PublicHeader } from './PublicHeader'
import { TravelStylesSection } from './TravelStylesSection'
import type { BudgetTier } from './types'

export const PublicAppPage = () => {
  const [budget, setBudget] = useState(3_000_000)
  const [destination, setDestination] = useState('')
  const [startDate, setStartDate] = useState('2026-06-12')
  const [endDate, setEndDate] = useState('2026-06-18')
  const [travelers, setTravelers] = useState(2)
  const [tier, setTier] = useState<BudgetTier>('any')
  const [selectedTags, setSelectedTags] = useState<string[]>(['coastal', 'food'])
  const [prefilledMessage, setPrefilledMessage] = useState<string>()
  const [prefilledMessageKey, setPrefilledMessageKey] = useState(0)

  const toggleTag = (tag: string) => {
    setSelectedTags((current) =>
      current.includes(tag)
        ? current.filter((item) => item !== tag)
        : [...current, tag],
    )
  }

  const triggerPlannerSearch = () => {
    const normalizedDestination = destination.trim()
    const destinationText = normalizedDestination
      ? `to ${normalizedDestination}`
      : 'to a value destination'
    const tierText = tier === 'any' ? 'any tier' : `${tier} tier`
    const tagsText = selectedTags.length
      ? selectedTags.slice(0, 3).join(', ')
      : 'balanced'

    const message = `Find ${tierText} tours ${destinationText} for ${travelers} traveler${travelers > 1 ? 's' : ''}. Budget is around ${budget.toLocaleString()} MNT, dates are ${startDate} to ${endDate}, and interests are ${tagsText}.`

    setPrefilledMessage(message)
    setPrefilledMessageKey((current) => current + 1)

    if (typeof document !== 'undefined') {
      document
        .getElementById('concierge')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  return (
    <div className="relative overflow-hidden">
      <div className="pointer-events-none absolute -top-40 right-[-10%] h-72 w-72 rounded-full bg-[radial-gradient(circle,rgb(var(--sun-500)/0.4),transparent_70%)] blur-3xl" />
      <div className="pointer-events-none absolute top-32 left-[-20%] h-80 w-80 rounded-full bg-[radial-gradient(circle,rgb(var(--brand-500)/0.35),transparent_70%)] blur-3xl" />

      <PublicHeader />

      <main className="relative z-10">
        <HeroSection
          destination={destination}
          startDate={startDate}
          endDate={endDate}
          travelers={travelers}
          tier={tier}
          onDestinationChange={setDestination}
          onStartDateChange={setStartDate}
          onEndDateChange={setEndDate}
          onTravelersChange={setTravelers}
          onTierChange={setTier}
          onSearch={triggerPlannerSearch}
        />
        <TravelStylesSection />
        <FeaturedToursSection />
        <ConciergeSection
          budget={budget}
          destination={destination}
          startDate={startDate}
          endDate={endDate}
          travelers={travelers}
          tier={tier}
          selectedTags={selectedTags}
          prefilledMessage={prefilledMessage}
          prefilledMessageKey={prefilledMessageKey}
          onBudgetChange={setBudget}
          onDestinationChange={setDestination}
          onStartDateChange={setStartDate}
          onEndDateChange={setEndDate}
          onTravelersChange={setTravelers}
          onTierChange={setTier}
          onToggleTag={toggleTag}
        />
        <HowItWorksSection />
        <FinalCtaSection />
      </main>

      <PublicFooter />
      <CompareBar />
    </div>
  )
}
