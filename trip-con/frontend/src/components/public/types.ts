export type BudgetTier = 'any' | 'economy' | 'standard' | 'premium'

export type PlannerState = {
  budget: number
  startDate: string
  endDate: string
  destination: string
  travelers: number
  tier: BudgetTier
  selectedTags: string[]
}

export type PlannerControls = {
  setBudget: (value: number) => void
  setStartDate: (value: string) => void
  setEndDate: (value: string) => void
  setDestination: (value: string) => void
  setTravelers: (value: number) => void
  setTier: (value: BudgetTier) => void
  toggleTag: (tag: string) => void
}
