export type RoomRow = {
  id: string
  room_name: string
  status: string
  start_time?: string | null
  end_time?: string | null
  created_at: string
}

export type ResultRow = {
  id: string
  room_name: string
  name: string
  ready: boolean | string
  result: number | string
  last_seen?: string
  created_at: string
}

type VibeTableClient<T> = {
  select: () => Promise<T[]>
  insert: (row: T) => Promise<{ ok?: boolean; error?: string }>
  delete: (id: string) => Promise<{ ok?: boolean; error?: string }>
}

type VibeDBSdk = {
  from: <T extends Record<string, unknown>>(table: string) => VibeTableClient<T>
}

declare global {
  interface Window {
    VibeDB?: VibeDBSdk
  }
}

const OWNER_HANDLE = 'mvtctn'
const PROJECT_SLUG = 'supabase-realtime-math-game'
const API_BASE = 'https://api.vibegit.net'
const LOCAL_STORAGE_PREFIX = 'vibedb_local_'

function isLocalhost(): boolean {
  if (typeof window === 'undefined') return false
  const h = window.location.hostname
  return h === 'localhost' || h === '127.0.0.1'
}

function readLocalTable<T>(table: string): T[] {
  try {
    const raw = localStorage.getItem(`${LOCAL_STORAGE_PREFIX}${table}`)
    return raw ? (JSON.parse(raw) as T[]) : []
  } catch {
    return []
  }
}

function writeLocalTable<T>(table: string, rows: T[]): void {
  try {
    localStorage.setItem(`${LOCAL_STORAGE_PREFIX}${table}`, JSON.stringify(rows))
  } catch {
    // ignore storage quota errors
  }
}

function directRestClient<T extends Record<string, unknown>>(
  table: string
): VibeTableClient<T> {
  const base = `${API_BASE}/api/vdb/${encodeURIComponent(OWNER_HANDLE)}/${encodeURIComponent(PROJECT_SLUG)}/${encodeURIComponent(table)}`
  return {
    select: async () => {
      const res = await fetch(base, { cache: 'no-store' })
      const data = (await res.json()) as { rows?: T[] }
      return data.rows ?? []
    },
    insert: async (row: T) => {
      const res = await fetch(base, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(row),
      })
      return (await res.json()) as { ok?: boolean; error?: string }
    },
    delete: async (id: string) => {
      const res = await fetch(`${base}?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      })
      return (await res.json()) as { ok?: boolean; error?: string }
    },
  }
}

function getTable<T extends Record<string, unknown>>(
  table: string
): VibeTableClient<T> {
  if (typeof window !== 'undefined' && window.VibeDB) {
    return window.VibeDB.from(table) as unknown as VibeTableClient<T>
  }
  if (isLocalhost()) {
    return {
      select: async () => readLocalTable<T>(table),
      insert: async (row: T) => {
        const rows = readLocalTable<T>(table)
        rows.unshift(row)
        writeLocalTable(table, rows)
        return { ok: true }
      },
      delete: async (id: string) => {
        const rows = readLocalTable<T>(table).filter(
          (r) => String((r as Record<string, unknown>).id ?? '') !== id
        )
        writeLocalTable(table, rows)
        return { ok: true }
      },
    }
  }
  return directRestClient<T>(table)
}

export async function getRoom(roomName: string): Promise<RoomRow | null> {
  const rows = await getTable<RoomRow>('rooms').select()
  return rows.find((r) => r.room_name === roomName) ?? null
}

export async function createRoom(roomName: string): Promise<RoomRow> {
  const row: RoomRow = {
    id: roomName,
    room_name: roomName,
    status: 'idle',
    created_at: new Date().toISOString(),
  }
  const existing = await getRoom(roomName)
  if (existing) {
    await getTable<RoomRow>('rooms').delete(existing.id)
  }
  const res = await getTable<RoomRow>('rooms').insert(row)
  if (res && res.ok === false) {
    throw new Error(res.error || 'Failed to create room')
  }
  return row
}

export async function updateRoomStatus(
  roomName: string,
  status: string
): Promise<void> {
  const existing = await getRoom(roomName)
  if (!existing) return
  await getTable<RoomRow>('rooms').delete(existing.id)
  await getTable<RoomRow>('rooms').insert({
    ...existing,
    status,
  })
}

export async function getRoomResults(roomName: string): Promise<ResultRow[]> {
  const rows = await getTable<ResultRow>('results').select()
  return rows.filter((r) => r.room_name === roomName)
}

export async function upsertPlayerResult(params: {
  roomName: string
  name: string
  result?: number
  ready?: boolean
}): Promise<void> {
  const id = `${params.roomName}::${params.name}`
  const rows = await getRoomResults(params.roomName)
  const existing = rows.find((r) => r.id === id || r.name === params.name)
  if (existing) {
    await getTable<ResultRow>('results').delete(existing.id)
  }
  const prevReady =
    existing !== undefined
      ? existing.ready === true || existing.ready === 'true'
      : false
  const prevScore = existing !== undefined ? Number(existing.result || 0) : 0

  const res = await getTable<ResultRow>('results').insert({
    id,
    room_name: params.roomName,
    name: params.name,
    ready: params.ready !== undefined ? params.ready : prevReady,
    result: params.result !== undefined ? params.result : prevScore,
    last_seen: new Date().toISOString(),
    created_at: existing?.created_at ?? new Date().toISOString(),
  })
  if (res && res.ok === false) {
    throw new Error(res.error || 'Failed to save player result')
  }
}
