import { useEffect, useState } from 'react'

type DbTestResponse = {
  time?: string
}

export const useBackendHealth = () => {
  const [message, setMessage] = useState('Loading...')
  const [dbTime, setDbTime] = useState('')

  useEffect(() => {
    let cancelled = false

    fetch('http://localhost:5000/')
      .then((res) => res.text())
      .then((data) => {
        if (!cancelled) {
          setMessage(data)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setMessage('Backend not reachable')
        }
      })

    fetch('http://localhost:5000/db-test')
      .then((res) => res.json())
      .then((data: DbTestResponse) => {
        if (!cancelled) {
          setDbTime(data.time ?? '')
        }
      })
      .catch(() => {
        if (!cancelled) {
          setDbTime('DB not reachable')
        }
      })

    return () => {
      cancelled = true
    }
  }, [])

  return { message, dbTime }
}
