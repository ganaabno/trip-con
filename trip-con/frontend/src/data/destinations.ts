export type Destination = {
  name: string
  country: string
  region: string
  fromPrice: number
  season: string
  summary: string
  vibe: 'coastal' | 'heritage' | 'desert' | 'island' | 'mountain' | 'tropical' | 'scenic'
}

export const destinations: Destination[] = [
  {
    name: 'Lisbon',
    country: 'Portugal',
    region: 'Western Europe',
    fromPrice: 690,
    season: 'Apr to Oct',
    summary: 'Azulejo lanes, ocean sunsets, and tram rides.',
    vibe: 'coastal',
  },
  {
    name: 'Kyoto',
    country: 'Japan',
    region: 'East Asia',
    fromPrice: 1320,
    season: 'Mar to Nov',
    summary: 'Lantern alleys, tea houses, and quiet gardens.',
    vibe: 'heritage',
  },
  {
    name: 'Marrakesh',
    country: 'Morocco',
    region: 'North Africa',
    fromPrice: 820,
    season: 'Feb to Dec',
    summary: 'Souks, terraces, and desert day trips.',
    vibe: 'desert',
  },
  {
    name: 'Hvar',
    country: 'Croatia',
    region: 'Adriatic',
    fromPrice: 990,
    season: 'May to Sep',
    summary: 'Island coves, sailing, and waterfront dinners.',
    vibe: 'island',
  },
  {
    name: 'Cusco',
    country: 'Peru',
    region: 'South America',
    fromPrice: 1380,
    season: 'Apr to Nov',
    summary: 'Highland villages and ancient ruins.',
    vibe: 'mountain',
  },
  {
    name: 'Bali',
    country: 'Indonesia',
    region: 'Southeast Asia',
    fromPrice: 980,
    season: 'Jan to Nov',
    summary: 'Wellness rituals and rainforest mornings.',
    vibe: 'tropical',
  },
  {
    name: 'Reykjavik',
    country: 'Iceland',
    region: 'Nordic',
    fromPrice: 1680,
    season: 'Feb to Oct',
    summary: 'Waterfalls, volcanic beaches, and quiet roads.',
    vibe: 'scenic',
  },
  {
    name: 'Cape Town',
    country: 'South Africa',
    region: 'Southern Africa',
    fromPrice: 1490,
    season: 'Jan to Oct',
    summary: 'Coastal drives and winelands tastings.',
    vibe: 'coastal',
  },
]
