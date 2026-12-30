import { Board, HandPlayer } from "./types"

export async function postHand(sessionId: number, board: Board, players: HandPlayer[], notes: string) {
  const res = await fetch(`/api/sessions/${sessionId}/hands`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ board, players, notes })
  })
  if (!res.ok) throw new Error(res.statusText)
  return res.json()
}

export async function postSession(date: string, start_time: string | null, location: string | null, notes: string | null) {
  const res = await fetch(`/api/sessions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ date, start_time, location, notes })
  })
  if (!res.ok) throw new Error(res.statusText)
  return res.json()
}

export async function putSessionMeta(id: number, location: string | null, notes: string | null, start_time: string | null) {
  const res = await fetch(`/api/sessions/${id}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ location, notes, start_time })
  })

  if (!res.ok) {
    const data = await res.json()
    throw new Error(data.error)
  }
}

export async function putSessionTag(id: number, tags: string[]) {
  const res = await fetch(`/api/sessions/${id}/tags`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ tags })
  })

  if (!res.ok) {
    const data = await res.json()
    throw new Error(data.error)
  }
}

export async function deleteSessionTag(id: number, tags: string[]) {
  const res = await fetch(`/api/sessions/${id}/tags`, {
    method: 'DELETE',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ tags })
  })

  if (!res.ok) {
    const data = await res.json()
    throw new Error(data.error)
  }
}

export async function patchSessionLock(id: number, lock: boolean) {
  const res = await fetch(`/api/sessions/${id}/lock`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ locked: lock })
  })

  if (!res.ok) {
    const data = await res.json()
    throw new Error(data.error)
  }
}

export async function deleteSession(id: number) {
  const res = await fetch(`/api/sessions/${id}`, {
    method: 'DELETE',
    headers: {
      'Content-Type': 'application/json'
    },
  })

  if (!res.ok) {
    const data = await res.json()
    throw new Error(data.error)
  }
}

export async function postPlayer(name: string, nickname: string | null) {
  const res = await fetch(`/api/players`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ name, nickname })
  })

  const data = await res.json()
  if (!res.ok) {
    throw new Error(data.error)
  }
  return data
}

export async function postMomentType(name: string, emoji: string | null, description: string | null) {
  const res = await fetch(`/api/moments-types`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ name, emoji, description })
  })

  const data = await res.json()
  if (!res.ok) {
    throw new Error(data.error)
  }
  return data
}

export async function postMoment(sessionId: number, momentTypeId: number, note: string | null) {
  const res = await fetch(`/api/sessions/${sessionId}/moments/${momentTypeId}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ moment_type_id: momentTypeId, note })
  })

  if (!res.ok) {
    const data = await res.json()
    throw new Error(data.error)
  }
}

export async function deleteMoment(sessionId: number, momentId: number) {
  const res = await fetch(`/api/sessions/${sessionId}/moments/${momentId}`, {
    method: 'DELETE',
    headers: {
      'Content-Type': 'application/json'
    },
  })

  if (!res.ok) {
    const data = await res.json()
    throw new Error(data.error)
  }
}

export async function postBuyIn(sessionId: number, playerId: number, amount: number) {
  const res = await fetch(`/api/sessions/${sessionId}/buy-in/player/${playerId}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ amount })
  })

  if (!res.ok) {
    const data = await res.json()
    throw new Error(data.error)
  }
}

export async function putBuyIn(sessionId: number, playerId: number, amount: number) {
  const res = await fetch(`/api/sessions/${sessionId}/buy-in/${playerId}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ amount })
  })

  if (!res.ok) {
    const data = await res.json()
    throw new Error(data.error)
  }
}

export async function deleteBuyIn(sessionId: number, buyInId: number) {
  const res = await fetch(`/api/sessions/${sessionId}/buy-in/${buyInId}`, {
    method: 'DELETE',
    headers: {
      'Content-Type': 'application/json'
    },
  })

  if (!res.ok) {
    const data = await res.json()
    throw new Error(data.error)
  }
}   

export async function putSessionCashOut(id: number, playerId: number, cashOut: number) {
  const res = await fetch(`/api/sessions/${id}/cashout/${playerId}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ amount: cashOut })
  })

  if (!res.ok) {
    const data = await res.json()
    throw new Error(data.error)
  }
}

export async function postPlayerHand(sessionId: number, playerId: number, hand: string) {
  const res = await fetch(`/api/sessions/${sessionId}/player-hands`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ player_id: playerId, hand })
  })

  const data = await res.json()
  if (!res.ok) {
    throw new Error(data.error)
  }
  return data as { id: number }
}

export async function deletePlayerHand(entryId: number) {
  const res = await fetch(`/api/player-hands/${entryId}`, {
    method: 'DELETE',
    headers: {
      'Content-Type': 'application/json',
    },
  })

  if (!res.ok) {
    const data = await res.json()
    throw new Error(data.error)
  }
}
