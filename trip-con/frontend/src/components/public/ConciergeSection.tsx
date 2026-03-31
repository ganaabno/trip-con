import { ChatAssistant } from '../ChatAssistant'
import { useI18n } from '../../lib/i18'
import { SectionHeading } from '../SectionHeading'
import { PopularPreferencesCard } from './PopularPreferencesCard'
import { TravelerProfileCard } from './TravelerProfileCard'
import type { BudgetTier } from './types'

type ConciergeSectionProps = {
  budget: number
  destination: string
  startDate: string
  endDate: string
  travelers: number
  tier: BudgetTier
  selectedTags: string[]
  prefilledMessage?: string
  prefilledMessageKey?: number
  onBudgetChange: (value: number) => void
  onDestinationChange: (value: string) => void
  onStartDateChange: (value: string) => void
  onEndDateChange: (value: string) => void
  onTravelersChange: (value: number) => void
  onTierChange: (value: BudgetTier) => void
  onToggleTag: (tag: string) => void
}

export const ConciergeSection = ({
  budget,
  destination,
  startDate,
  endDate,
  travelers,
  tier,
  selectedTags,
  prefilledMessage,
  prefilledMessageKey,
  onBudgetChange,
  onDestinationChange,
  onStartDateChange,
  onEndDateChange,
  onTravelersChange,
  onTierChange,
  onToggleTag,
}: ConciergeSectionProps) => {
  const { t } = useI18n()

  return (
    <section id="concierge" className="mx-auto max-w-6xl px-6 pb-16 pt-6">
      <div className="grid gap-10 lg:grid-cols-[1fr_0.9fr]">
        <div className="space-y-6">
          <SectionHeading
            eyebrow={t('conciergeEyebrow')}
            title={t('conciergeTitle')}
            subtitle={t('conciergeSubtitle')}
          />
          <TravelerProfileCard
            budget={budget}
            destination={destination}
            startDate={startDate}
            endDate={endDate}
            travelers={travelers}
            tier={tier}
            selectedTags={selectedTags}
            onBudgetChange={onBudgetChange}
            onDestinationChange={onDestinationChange}
            onStartDateChange={onStartDateChange}
            onEndDateChange={onEndDateChange}
            onTravelersChange={onTravelersChange}
            onTierChange={onTierChange}
            onToggleTag={onToggleTag}
          />
        </div>
        <div className="space-y-6">
          <ChatAssistant
            context={{
              budgetMnt: budget,
              destination,
              startDate,
              endDate,
              travelerCount: travelers,
              tierPreference: tier === 'any' ? undefined : tier,
              interests: selectedTags,
            }}
            prefilledMessage={prefilledMessage}
            prefilledMessageKey={prefilledMessageKey}
          />
          <PopularPreferencesCard
            selectedTags={selectedTags}
            budget={budget}
            destination={destination}
            startDate={startDate}
            endDate={endDate}
            travelers={travelers}
            tier={tier}
          />
        </div>
      </div>
    </section>
  )
}
