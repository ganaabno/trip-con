type TourImageInput = {
  slug?: string
  title?: string
  destination?: string
  country?: string
  imageUrl?: string | null
}

const sanitizeSeed = (value: string) => {
  const normalized = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

  return normalized || 'tripcon-tour'
}

export const getTourImageUrl = ({
  slug,
  title,
  destination,
  country,
  imageUrl,
}: TourImageInput) => {
  const providedImageUrl = imageUrl?.trim()
  if (providedImageUrl) {
    return providedImageUrl
  }

  const fallbackSeed =
    slug || [destination, country, title].filter(Boolean).join('-') || 'tripcon-tour'

  return `https://picsum.photos/seed/${sanitizeSeed(fallbackSeed)}/1600/1000`
}
