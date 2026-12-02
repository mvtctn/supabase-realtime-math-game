'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Suspense } from 'react'

function HomeContent() {
  const searchParams = useSearchParams()

  return (
    <div className="flex flex-col items-center justify-center mt-8">
      {searchParams.has('error') &&
        searchParams.get('error') === 'game-not-found' && (
          <div className="px-8 pb-8 text-red-500 rounded-lg shadow-lg">
            Game not found. Create a new game or join an existing game.
          </div>
        )}
      <Link href="/new-game">
        <div className="px-8 py-4 bg-blue-500 text-white rounded-lg shadow-lg hover:bg-blue-600 transition">
          Start New Game
        </div>
      </Link>
      <Link href="/join-game">
        <div className="mt-4 px-8 py-4 bg-blue-500 text-white rounded-lg shadow-lg hover:bg-blue-600 transition">
          Join Existing Game
        </div>
      </Link>
    </div>
  )
}

export default function Home() {
  return (
    <Suspense fallback={<div className="mt-8 text-gray-300">Loading...</div>}>
      <HomeContent />
    </Suspense>
  )
}
