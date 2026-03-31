import { useEffect, useState } from 'react'

const compareStorageKey = 'tripcon-compare-tour-ids-v1'
const compareUpdatedEvent = 'tripcon-compare-updated'
const maxCompareTours = 4

const parseStoredIds = (raw: string | null) => {
  if (!raw) {
    return []
  }

  try {
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) {
      return []
    }

    return [...new Set(parsed.filter((value): value is string => typeof value === 'string'))]
      .slice(0, maxCompareTours)
  } catch {
    return []
  }
}

const readCompareTourIds = () => {
  if (typeof window === 'undefined') {
    return []
  }

  return parseStoredIds(window.localStorage.getItem(compareStorageKey))
}

const writeCompareTourIds = (tourIds: string[]) => {
  if (typeof window === 'undefined') {
    return
  }

  const normalized = [...new Set(tourIds.filter(Boolean))].slice(0, maxCompareTours)
  window.localStorage.setItem(compareStorageKey, JSON.stringify(normalized))
  window.dispatchEvent(
    new CustomEvent(compareUpdatedEvent, {
      detail: normalized,
    }),
  )
}

export const addTourToCompare = (tourId: string) => {
  const current = readCompareTourIds()
  if (!tourId.trim()) {
    return { tourIds: current, added: false, full: current.length >= maxCompareTours }
  }

  if (current.includes(tourId)) {
    return { tourIds: current, added: false, full: false }
  }

  if (current.length >= maxCompareTours) {
    return { tourIds: current, added: false, full: true }
  }

  const next = [...current, tourId]
  writeCompareTourIds(next)
  return { tourIds: next, added: true, full: false }
}

export const removeTourFromCompare = (tourId: string) => {
  const current = readCompareTourIds()
  const next = current.filter((item) => item !== tourId)
  writeCompareTourIds(next)
  return next
}

export const toggleTourInCompare = (tourId: string) => {
  const current = readCompareTourIds()
  if (current.includes(tourId)) {
    const next = current.filter((item) => item !== tourId)
    writeCompareTourIds(next)
    return { tourIds: next, compared: false, full: false }
  }

  const result = addTourToCompare(tourId)
  return {
    tourIds: result.tourIds,
    compared: result.added,
    full: result.full,
  }
}

export const clearComparedTours = () => {
  writeCompareTourIds([])
}

export const getComparedTourIds = () => readCompareTourIds()

export const useCompareTours = () => {
  const [tourIds, setTourIds] = useState<string[]>(readCompareTourIds)

  useEffect(() => {
    if (typeof window === 'undefined') {
      return
    }

    const sync = () => {
      setTourIds(readCompareTourIds())
    }

    const handleStorage = (event: StorageEvent) => {
      if (event.storageArea !== window.localStorage) {
        return
      }

      if (event.key !== null && event.key !== compareStorageKey) {
        return
      }

      sync()
    }

    const handleCompareUpdated = () => {
      sync()
    }

    sync()
    window.addEventListener('storage', handleStorage)
    window.addEventListener(compareUpdatedEvent, handleCompareUpdated)

    return () => {
      window.removeEventListener('storage', handleStorage)
      window.removeEventListener(compareUpdatedEvent, handleCompareUpdated)
    }
  }, [])

  return {
    tourIds,
    toggleTourInCompare,
    removeTourFromCompare,
    clearComparedTours,
  }
}
