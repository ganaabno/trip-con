export type Category = {
  key: string
  label: string
  description: string
  accent: 'sun' | 'sea' | 'leaf' | 'coral'
}

export const categories: Category[] = [
  {
    key: 'culture',
    label: 'Culture and Heritage',
    description: 'Museums, old towns, and local stories.',
    accent: 'sun',
  },
  {
    key: 'coastal',
    label: 'Coastal Escapes',
    description: 'Islands, harbors, and slow sunsets.',
    accent: 'sea',
  },
  {
    key: 'adventure',
    label: 'Adventure Trails',
    description: 'Hikes, climbs, and wild landscapes.',
    accent: 'leaf',
  },
  {
    key: 'food',
    label: 'Food and Wine',
    description: 'Markets, tastings, and chef tables.',
    accent: 'coral',
  },
  {
    key: 'wellness',
    label: 'Wellness Retreats',
    description: 'Spa rituals and mindful mornings.',
    accent: 'leaf',
  },
  {
    key: 'family',
    label: 'Family Friendly',
    description: 'Flexible pace and easy logistics.',
    accent: 'sun',
  },
]
