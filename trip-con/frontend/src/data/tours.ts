export type TourTier = 'economy' | 'standard' | 'premium'

export type TourVibe =
  | 'coastal'
  | 'city'
  | 'heritage'
  | 'desert'
  | 'island'
  | 'mountain'
  | 'tropical'
  | 'scenic'

export type Tour = {
  id: string
  title: string
  subtitle: string
  location: string
  country: string
  region: string
  durationDays: number
  price: number
  rating: number
  reviews: number
  tier: TourTier
  tags: string[]
  availability: {
    start: string
    end: string
    next: string
  }
  vibe: TourVibe
}

export const tours: Tour[] = [
  {
    id: 'lisbon-sintra',
    title: 'Lisbon and Sintra Essentials',
    subtitle: 'Tile-lined streets, palaces, and coastal day trips.',
    location: 'Lisbon',
    country: 'Portugal',
    region: 'Western Europe',
    durationDays: 4,
    price: 690,
    rating: 4.7,
    reviews: 412,
    tier: 'economy',
    tags: ['culture', 'coastal', 'food'],
    availability: {
      start: '2026-03-10',
      end: '2026-10-18',
      next: '2026-04-12',
    },
    vibe: 'coastal',
  },
  {
    id: 'kyoto-lantern-trails',
    title: 'Kyoto Lantern Trails',
    subtitle: 'Temples at dusk, markets by day, tea in the hills.',
    location: 'Kyoto',
    country: 'Japan',
    region: 'East Asia',
    durationDays: 6,
    price: 1320,
    rating: 4.9,
    reviews: 318,
    tier: 'standard',
    tags: ['heritage', 'culture', 'food'],
    availability: {
      start: '2026-02-15',
      end: '2026-11-05',
      next: '2026-05-08',
    },
    vibe: 'heritage',
  },
  {
    id: 'marrakesh-atlas',
    title: 'Marrakesh Souks and Atlas Foothills',
    subtitle: 'Spice markets, artisan studios, and desert horizons.',
    location: 'Marrakesh',
    country: 'Morocco',
    region: 'North Africa',
    durationDays: 5,
    price: 820,
    rating: 4.6,
    reviews: 265,
    tier: 'economy',
    tags: ['markets', 'desert', 'adventure'],
    availability: {
      start: '2026-02-01',
      end: '2026-12-01',
      next: '2026-03-06',
    },
    vibe: 'desert',
  },
  {
    id: 'split-hvar',
    title: 'Split to Hvar Island Hop',
    subtitle: 'Seaside promenades, quiet coves, and sailing afternoons.',
    location: 'Split',
    country: 'Croatia',
    region: 'Adriatic',
    durationDays: 5,
    price: 990,
    rating: 4.8,
    reviews: 284,
    tier: 'standard',
    tags: ['island', 'beach', 'sailing'],
    availability: {
      start: '2026-04-20',
      end: '2026-09-25',
      next: '2026-05-14',
    },
    vibe: 'island',
  },
  {
    id: 'cusco-sacred-valley',
    title: 'Cusco and Sacred Valley Paths',
    subtitle: 'Highland villages, citadels, and artisan markets.',
    location: 'Cusco',
    country: 'Peru',
    region: 'South America',
    durationDays: 7,
    price: 1380,
    rating: 4.8,
    reviews: 197,
    tier: 'standard',
    tags: ['adventure', 'heritage', 'mountain'],
    availability: {
      start: '2026-03-15',
      end: '2026-11-15',
      next: '2026-04-22',
    },
    vibe: 'mountain',
  },
  {
    id: 'reykjavik-vik',
    title: 'Reykjavik to Vik Coastline',
    subtitle: 'Waterfalls, basalt beaches, and geothermal stops.',
    location: 'Reykjavik',
    country: 'Iceland',
    region: 'Nordic',
    durationDays: 4,
    price: 1680,
    rating: 4.9,
    reviews: 176,
    tier: 'premium',
    tags: ['nature', 'scenic', 'adventure'],
    availability: {
      start: '2026-01-18',
      end: '2026-10-30',
      next: '2026-06-01',
    },
    vibe: 'scenic',
  },
  {
    id: 'tbilisi-wine-weekender',
    title: 'Tbilisi Wine Weekender',
    subtitle: 'Cellars, courtyards, and mountain views.',
    location: 'Tbilisi',
    country: 'Georgia',
    region: 'Caucasus',
    durationDays: 3,
    price: 590,
    rating: 4.6,
    reviews: 140,
    tier: 'economy',
    tags: ['food', 'wine', 'culture'],
    availability: {
      start: '2026-03-01',
      end: '2026-12-10',
      next: '2026-04-05',
    },
    vibe: 'city',
  },
  {
    id: 'hoi-an-hue',
    title: 'Hoi An to Hue Heritage',
    subtitle: 'Lantern nights, river cruises, and imperial sites.',
    location: 'Hoi An',
    country: 'Vietnam',
    region: 'Southeast Asia',
    durationDays: 5,
    price: 720,
    rating: 4.7,
    reviews: 223,
    tier: 'economy',
    tags: ['heritage', 'food', 'river'],
    availability: {
      start: '2026-02-20',
      end: '2026-11-28',
      next: '2026-05-20',
    },
    vibe: 'heritage',
  },
  {
    id: 'cape-town-winelands',
    title: 'Cape Town Coast and Winelands',
    subtitle: 'Clifftop drives, tastings, and harbor sunsets.',
    location: 'Cape Town',
    country: 'South Africa',
    region: 'Southern Africa',
    durationDays: 6,
    price: 1490,
    rating: 4.8,
    reviews: 201,
    tier: 'premium',
    tags: ['coastal', 'wine', 'scenic'],
    availability: {
      start: '2026-01-20',
      end: '2026-10-20',
      next: '2026-06-18',
    },
    vibe: 'coastal',
  },
  {
    id: 'prague-cesky',
    title: 'Prague and Cesky Krumlov',
    subtitle: 'Storybook lanes, castles, and riverside cafes.',
    location: 'Prague',
    country: 'Czech Republic',
    region: 'Central Europe',
    durationDays: 4,
    price: 760,
    rating: 4.7,
    reviews: 352,
    tier: 'economy',
    tags: ['culture', 'architecture', 'food'],
    availability: {
      start: '2026-02-12',
      end: '2026-12-05',
      next: '2026-04-18',
    },
    vibe: 'heritage',
  },
  {
    id: 'vancouver-whistler',
    title: 'Vancouver to Whistler Escape',
    subtitle: 'Coastal city scenes and alpine trails.',
    location: 'Vancouver',
    country: 'Canada',
    region: 'North America',
    durationDays: 5,
    price: 1150,
    rating: 4.6,
    reviews: 188,
    tier: 'standard',
    tags: ['mountain', 'nature', 'adventure'],
    availability: {
      start: '2026-03-10',
      end: '2026-10-12',
      next: '2026-05-02',
    },
    vibe: 'mountain',
  },
  {
    id: 'bali-wellness-reset',
    title: 'Bali Wellness Reset',
    subtitle: 'Temple mornings, spa rituals, and rainforest walks.',
    location: 'Ubud',
    country: 'Indonesia',
    region: 'Southeast Asia',
    durationDays: 6,
    price: 980,
    rating: 4.8,
    reviews: 245,
    tier: 'standard',
    tags: ['wellness', 'nature', 'food'],
    availability: {
      start: '2026-01-15',
      end: '2026-11-30',
      next: '2026-05-15',
    },
    vibe: 'tropical',
  },
  {
    id: 'santorini-milos',
    title: 'Santorini and Milos Getaway',
    subtitle: 'Whitewashed villages and warm island nights.',
    location: 'Santorini',
    country: 'Greece',
    region: 'Aegean',
    durationDays: 5,
    price: 1420,
    rating: 4.9,
    reviews: 268,
    tier: 'premium',
    tags: ['island', 'coastal', 'romance'],
    availability: {
      start: '2026-04-01',
      end: '2026-10-10',
      next: '2026-06-10',
    },
    vibe: 'island',
  },
  {
    id: 'cartagena-caribbean',
    title: 'Cartagena Caribbean Nights',
    subtitle: 'Colorful plazas, music, and sea breezes.',
    location: 'Cartagena',
    country: 'Colombia',
    region: 'South America',
    durationDays: 4,
    price: 840,
    rating: 4.7,
    reviews: 214,
    tier: 'economy',
    tags: ['coastal', 'culture', 'nightlife'],
    availability: {
      start: '2026-02-05',
      end: '2026-11-18',
      next: '2026-05-25',
    },
    vibe: 'coastal',
  },
]
