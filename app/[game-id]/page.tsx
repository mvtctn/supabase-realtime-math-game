'use client'

import { useParams, useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { emojisplosion } from 'emojisplosion'
import { classNames } from '@/lib/classNames'
import { generateCards } from '@/lib/generateCards'
import { GameState, LocalGameBoardState, Player } from '@/lib/types'
import {
  getRoom,
  getRoomResults,
  updateRoomStatus,
  upsertPlayerResult,
} from '@/lib/vibedb'

const defaultGameBoardState: LocalGameBoardState = {
  cards: Array.from({ length: 16 }, (_, i) => ({
    id: i,
  })),
  numOfInputs: 3,
  selectedCardIds: [],
  expectedResult: 0,
}

const defaultGameState: GameState = {
  status: 'idle',
}

export default function Game() {
  const routerParams = useParams()
  const router = useRouter()
  const roomName = routerParams['game-id'] as string

  const [showResults, setShowResults] = useState(false)
  const [copied, setCopied] = useState(false)

  const [users, setUsers] = useState<Player[]>([])
  const [currentUser, setCurrentUser] = useState('')
  const [ready, setReady] = useState(false)

  const [gameState, setGameState] = useState<GameState>(defaultGameState)
  const [gameBoardState, setGameBoardState] = useState<LocalGameBoardState>(
    defaultGameBoardState
  )

  const [startGameCounter, setStartGameCounter] = useState<number | null>(null)
  const [counter, setCounter] = useState(10 * 60)
  const [isResetting, setIsResetting] = useState(false)

  const gameStateRef = useRef(gameState)
  gameStateRef.current = gameState
  const countdownStartedRef = useRef(false)

  useEffect(() => {
    if (typeof window === 'undefined') return
    const saved = sessionStorage.getItem('name') || ''
    if (!saved) {
      router.push(`/join-game?game-id=${roomName}`)
      return
    }
    setCurrentUser(saved)
  }, [roomName, router])

  const syncRoom = useCallback(async () => {
    if (!roomName || !currentUser) return
    try {
      const [room, rows] = await Promise.all([
        getRoom(roomName),
        getRoomResults(roomName),
      ])
      if (!room) {
        router.push('/?error=game-not-found')
        return
      }

      const mappedUsers: Player[] = rows.map((r) => ({
        name: r.name,
        score: Number(r.result || 0),
        ready: r.ready === true || r.ready === 'true',
      }))

      setUsers(mappedUsers)

      const me = mappedUsers.find((u) => u.name === currentUser)
      if (me?.ready) {
        setReady(true)
      }

      if (
        mappedUsers.length > 0 &&
        mappedUsers.every((u) => u.ready) &&
        gameStateRef.current.status === 'idle' &&
        !countdownStartedRef.current
      ) {
        countdownStartedRef.current = true
        setStartGameCounter(5)
      }
    } catch (err) {
      console.error('Failed to sync room:', err)
    }
  }, [roomName, currentUser, router])

  useEffect(() => {
    if (!currentUser) return
    void syncRoom()
    const timer = setInterval(() => {
      void syncRoom()
    }, 1500)
    return () => clearInterval(timer)
  }, [currentUser, syncRoom])

  useEffect(() => {
    if (startGameCounter === null) return
    if (startGameCounter === 0) {
      setStartGameCounter(null)
      setGameState((state) => ({
        ...state,
        status: 'started',
      }))
      setGameBoardState({
        ...generateCards(),
        selectedCardIds: [],
      })
      void updateRoomStatus(roomName, 'started')
      return
    }
    if (startGameCounter > 0) {
      const t = setTimeout(() => {
        setStartGameCounter((state) => (state || 0) - 1)
      }, 1000)
      return () => clearTimeout(t)
    }
  }, [startGameCounter, roomName])

  useEffect(() => {
    if (gameState.status !== 'started') return
    if (counter === 0) {
      setCounter(10 * 60)
      setGameState({
        status: 'finished',
      })
      setGameBoardState(defaultGameBoardState)
      void updateRoomStatus(roomName, 'finished')
      return
    }
    if (counter > 0) {
      const t = setTimeout(() => {
        setCounter((state) => (state || 0) - 1)
      }, 1000)
      return () => clearTimeout(t)
    }
  }, [gameState.status, counter, roomName])

  useEffect(() => {
    if (gameState.status !== 'started') return
    if (gameBoardState.selectedCardIds.length !== gameBoardState.numOfInputs)
      return

    const result = gameBoardState.selectedCardIds.reduce(
      (acc, curr) => acc + (gameBoardState.cards?.[curr]?.value || 0),
      0
    )

    if (result === gameBoardState.expectedResult) {
      emojisplosion()
      setGameBoardState({
        ...generateCards(),
        selectedCardIds: [],
      })
      const nextScore =
        (users.find((u) => u.name === currentUser)?.score || 0) + 100
      setUsers((prev) =>
        prev.map((u) =>
          u.name === currentUser ? { ...u, score: nextScore } : u
        )
      )
      void upsertPlayerResult({
        roomName,
        name: currentUser,
        result: nextScore,
        ready: true,
      })
    } else {
      setIsResetting(true)
      const t = setTimeout(() => {
        setGameBoardState((state) => ({
          ...state,
          selectedCardIds: [],
        }))
        setIsResetting(false)
      }, 500)
      return () => clearTimeout(t)
    }
  }, [
    gameState.status,
    gameBoardState.selectedCardIds,
    gameBoardState.numOfInputs,
    gameBoardState.cards,
    gameBoardState.expectedResult,
    roomName,
    currentUser,
    users,
  ])

  const formattedSeconds = String(counter % 60).padStart(2, '0')

  return (
    <>
      <div className="flex flex-col items-center justify-center">
        <div className="py-2 text-white rounded-lg shadow-lg flex items-center">
          Group code: {roomName}
          <button
            className="p-2 text-white rounded-lg shadow-lg group-hover"
            title="Copy room code"
            onClick={() => {
              void navigator.clipboard.writeText(roomName)
              setCopied(true)
              setTimeout(() => setCopied(false), 1500)
            }}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth="1.5"
              stroke="currentColor"
              className="w-5 h-5 hover:text-gray-200 hover:scale-110 transition duration-100"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 0 0 2.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 0 0-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 0 0 .75-.75 2.25 2.25 0 0 0-.1-.664m-5.8 0A2.251 2.251 0 0 1 13.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25ZM6.75 12h.008v.008H6.75V12Zm0 3h.008v.008H6.75V15Zm0 3h.008v.008H6.75V18Z"
              />
            </svg>
          </button>
          {copied && <span className="text-xs text-green-400 ml-1">Copied!</span>}
        </div>
      </div>

      <div className="sm:hidden flex justify-center">
        <button
          className="px-6 py-2 bg-blue-500 text-white rounded-lg shadow-lg my-2"
          onClick={() => setShowResults((state) => !state)}
        >
          {showResults ? 'Hide Results' : 'Show Results'}
        </button>
      </div>

      <div className="flex flex-col items-center justify-center w-full mt-2 h-8 text-center">
        {gameState.status === 'finished' && (
          <div className="text-xl font-bold text-white mt-4">
            Game Over! 🎉🎉🎉
          </div>
        )}
        {!(users.length > 0 && users.every((user) => user.ready)) ? (
          ready ? (
            <div>Waiting for others to be ready...</div>
          ) : (
            <button
              className="px-6 py-2 bg-blue-500 text-white rounded-lg shadow-lg hover:bg-blue-600"
              onClick={async () => {
                setReady(true)
                setUsers((prev) =>
                  prev.map((u) =>
                    u.name === currentUser ? { ...u, ready: true } : u
                  )
                )
                await upsertPlayerResult({
                  roomName,
                  name: currentUser,
                  ready: true,
                })
                await syncRoom()
              }}
            >
              Ready
            </button>
          )
        ) : null}
        {startGameCounter && startGameCounter > 0 ? (
          <span>Game starting in {startGameCounter}...</span>
        ) : null}
        {gameState.status === 'started' && (
          <span>
            Time remaining: {Math.floor(counter / 60)}:{formattedSeconds}
          </span>
        )}
      </div>

      {showResults && (
        <Results usersState={users} currentUser={currentUser} />
      )}
      <div className="flex flex-col justify-center sm:grid sm:grid-cols-4 p-4 sm:p-10 w-full h-full">
        <div className="hidden sm:block sm:col-span-1">
          <Results usersState={users} currentUser={currentUser} />
        </div>
        <div className="col-span-3 py-2 flex flex-col items-center px-4">
          <div className="grid grid-cols-4 gap-4 w-full">
            {gameBoardState.cards.map((card, i) => (
              <div
                key={i}
                className={classNames(
                  'bg-gray-200 h-12 w-12 sm:h-16 sm:w-20 rounded-lg shadow-lg shadow-slate-600 flex items-center justify-center text-black ',
                  gameBoardState.selectedCardIds.find((id) => id === card.id)
                    ? 'bg-gray-600 shadow-slate-700 scale-105 cursor-not-allowed hover:none'
                    : 'hover:bg-gray-300 hover:shadow-slate-700 transition duration-200 hover:scale-105 transform cursor-pointer',
                  gameBoardState.selectedCardIds.length ===
                    gameBoardState.numOfInputs &&
                    !gameBoardState.selectedCardIds.find(
                      (id) => id === card.id
                    ) &&
                    'opacity-50 cursor-not-allowed'
                )}
                onClick={() => {
                  if (gameState.status !== 'started') return
                  if (
                    gameBoardState.selectedCardIds.length ===
                    gameBoardState.numOfInputs
                  )
                    return
                  if (
                    gameBoardState.selectedCardIds.find((id) => id === card.id)
                  )
                    return
                  setGameBoardState((state) => ({
                    ...state,
                    selectedCardIds: [...state.selectedCardIds, card.id],
                  }))
                }}
              >
                {card.value ?? '?'}
              </div>
            ))}
          </div>
          <div className="flex flex-row justify-center items-center mt-10 flex-wrap gap-y-2">
            {Array.from({ length: gameBoardState.numOfInputs }).map(
              (_, index) => (
                <div key={index} className="flex items-center">
                  {index > 0 && <span className="mx-2">+</span>}
                  <div
                    className={classNames(
                      'text-black bg-white rounded-lg h-12 w-12 sm:h-14 sm:w-16 flex items-center justify-center text-center',
                      gameBoardState.selectedCardIds[index] !== undefined
                        ? 'bg-gray-200 shadow-slate-600 cursor-pointer hover:bg-gray-300'
                        : 'bg-gray-600 shadow-slate-700',
                      isResetting && 'animate-wiggle'
                    )}
                    onClick={() => {
                      if (gameBoardState.selectedCardIds[index] === undefined)
                        return
                      setGameBoardState((state) => ({
                        ...state,
                        selectedCardIds: state.selectedCardIds.filter(
                          (_, i) => i !== index
                        ),
                      }))
                    }}
                  >
                    {
                      gameBoardState.cards[
                        gameBoardState.selectedCardIds[index]
                      ]?.value
                    }
                  </div>
                </div>
              )
            )}
            <div className="ml-2">= {gameBoardState.expectedResult || '?'}</div>
          </div>
        </div>
      </div>
    </>
  )
}

function Results({
  usersState,
  currentUser,
}: {
  usersState: Player[]
  currentUser: string
}) {
  return (
    <div className="flex flex-col">
      <h2 className="text-2xl font-bold">Results</h2>
      <div className="flex flex-col">
        {[...usersState]
          .sort((a, b) => b.score - a.score)
          .map((user) => (
            <div
              key={user.name}
              className={'py-2 flex items-center justify-between relative'}
            >
              {user.name === currentUser && (
                <div className="text-sm absolute -left-6 font-medium text-gray-100">
                  👉
                </div>
              )}
              <div className="flex items-center">
                <div>
                  <div className="text-sm font-medium text-gray-100">
                    {user.name}
                    {user.ready && (
                      <span className="ml-2 text-green-500">●</span>
                    )}
                  </div>
                  <div className="text-sm text-gray-200">{user.score}</div>
                </div>
              </div>
            </div>
          ))}
      </div>
    </div>
  )
}
