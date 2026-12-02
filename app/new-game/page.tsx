'use client'

import { createRoom, upsertPlayerResult } from '@/lib/vibedb'
import { useRouter } from 'next/navigation'
import { FormEvent, useState } from 'react'
import {
  uniqueNamesGenerator,
  adjectives,
  colors,
  animals,
} from 'unique-names-generator'

export default function NewGamePage() {
  const router = useRouter()
  const [name, setName] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmedName = name.trim()
    if (!trimmedName) {
      setError('Please enter your name.')
      return
    }

    setSubmitting(true)
    setError('')
    try {
      sessionStorage.setItem('name', trimmedName)

      const randomName: string = uniqueNamesGenerator({
        dictionaries: [adjectives, colors, animals],
        separator: '-',
        length: 3,
      })

      await createRoom(randomName)
      await upsertPlayerResult({
        roomName: randomName,
        name: trimmedName,
        result: 0,
        ready: false,
      })

      router.push(`/${randomName}`)
    } catch (err) {
      console.error(err)
      setError('Could not create room. Please try again.')
      setSubmitting(false)
    }
  }

  return (
    <form
      className="flex flex-col items-center justify-center mt-8"
      onSubmit={handleSubmit}
    >
      {error && <p className="mb-3 text-sm text-red-400">{error}</p>}
      <input
        className="px-8 py-4 bg-white text-black rounded-lg shadow-lg"
        placeholder="Your name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        disabled={submitting}
      />
      <button
        className="mt-4 w-full px-8 py-4 bg-blue-500 text-white rounded-lg shadow-lg hover:bg-blue-600 disabled:opacity-60 transition"
        type="submit"
        disabled={submitting}
      >
        {submitting ? 'Creating...' : 'Start New Game'}
      </button>
    </form>
  )
}
