'use client'

import { getRoom, upsertPlayerResult } from '@/lib/vibedb'
import { useRouter, useSearchParams } from 'next/navigation'
import { FormEvent, Suspense, useEffect, useState } from 'react'

function JoinGameForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [name, setName] = useState('')
  const [roomCode, setRoomCode] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const savedName = sessionStorage.getItem('name')
    if (savedName) {
      setName(savedName)
    }

    if (searchParams.has('game-id')) {
      setRoomCode(searchParams.get('game-id') || '')
    }
  }, [searchParams])

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmedName = name.trim()
    const trimmedRoom = roomCode.trim()
    if (!trimmedName || !trimmedRoom) {
      setError('Please enter both your name and the room code.')
      return
    }

    setSubmitting(true)
    setError('')
    try {
      const room = await getRoom(trimmedRoom)
      if (!room) {
        setError('Game room not found. Check the room code and try again.')
        setSubmitting(false)
        return
      }

      sessionStorage.setItem('name', trimmedName)
      await upsertPlayerResult({
        roomName: trimmedRoom,
        name: trimmedName,
        result: 0,
        ready: false,
      })

      router.push(`/${trimmedRoom}`)
    } catch (err) {
      console.error(err)
      setError('Could not join room. Please try again.')
      setSubmitting(false)
    }
  }

  return (
    <form
      className="flex flex-col items-center justify-center mt-8 space-y-4"
      onSubmit={handleSubmit}
    >
      {error && <p className="text-sm text-red-400">{error}</p>}
      <input
        className="px-8 py-4 bg-white text-black rounded-lg shadow-lg"
        placeholder="Your Name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        disabled={submitting}
      />
      <input
        className="px-8 py-4 bg-white text-black rounded-lg shadow-lg"
        placeholder="Room code"
        value={roomCode}
        onChange={(e) => setRoomCode(e.target.value)}
        disabled={submitting}
      />
      <button
        className="mt-4 w-full px-8 py-4 bg-blue-500 text-white rounded-lg shadow-lg hover:bg-blue-600 disabled:opacity-60 transition"
        type="submit"
        disabled={submitting}
      >
        {submitting ? 'Joining...' : 'Join Game'}
      </button>
    </form>
  )
}

export default function JoinGamePage() {
  return (
    <Suspense fallback={<div className="mt-8 text-gray-300">Loading...</div>}>
      <JoinGameForm />
    </Suspense>
  )
}
