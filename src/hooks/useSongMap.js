import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  createBlock,
  getDynamics,
  MIN_BLOCK_LENGTH,
  neighbourBounds,
  sortBlocks,
} from '../lib/songMap.js'

function clampBlock(blocks, block, duration) {
  let start = Math.max(0, block.start)
  let end = Math.max(start + MIN_BLOCK_LENGTH, block.end)
  const { previousEnd, nextStart } = neighbourBounds(blocks, block, start, end)

  if (start < previousEnd) {
    start = previousEnd
    end = Math.max(start + MIN_BLOCK_LENGTH, end)
  }
  if (end > nextStart) {
    end = nextStart
    start = Math.max(previousEnd, Math.min(start, end - MIN_BLOCK_LENGTH))
  }
  if (duration > 0 && end > duration) {
    end = duration
    start = Math.max(previousEnd, Math.min(start, end - MIN_BLOCK_LENGTH))
  }
  return { ...block, start, end }
}

/** Song-map state: add, edit and remove time blocks without overlaps. */
export function useSongMap({ duration, storageKey = '' }) {
  const readSaved = useCallback(() => {
    if (!storageKey || typeof window === 'undefined') return []
    try {
      const saved = JSON.parse(window.localStorage.getItem(`drummap-map:${storageKey}`) || '[]')
      return Array.isArray(saved) ? saved : []
    } catch {
      return []
    }
  }, [storageKey])
  const [blocks, setBlocks] = useState(readSaved)
  const [selectedId, setSelectedId] = useState(null)
  const hydratedKeyRef = useRef(storageKey)
  const hydratingRef = useRef(false)

  useEffect(() => {
    hydratingRef.current = true
    hydratedKeyRef.current = storageKey
    const saved = readSaved()
    setBlocks(saved)
    setSelectedId(saved[0]?.id ?? null)
  }, [readSaved, storageKey])

  useEffect(() => {
    if (hydratingRef.current) {
      hydratingRef.current = false
      return
    }
    if (!storageKey || hydratedKeyRef.current !== storageKey || typeof window === 'undefined') return
    try {
      window.localStorage.setItem(`drummap-map:${storageKey}`, JSON.stringify(blocks))
    } catch {
      // Storage may be unavailable or full; the editor remains usable in memory.
    }
  }, [blocks, storageKey])

  const selected = useMemo(
    () => blocks.find((block) => block.id === selectedId) ?? null,
    [blocks, selectedId],
  )

  const selectBlock = useCallback((id) => setSelectedId(id), [])

  const addBlock = useCallback(
    (start, end, defaults = {}) => {
      const limit = duration > 0 ? duration : end
      let nextStart = Infinity
      let previousEnd = 0
      blocks.forEach((block) => {
        if (block.start >= start - 1e-6) nextStart = Math.min(nextStart, block.start)
        if (block.end <= start + 1e-6) previousEnd = Math.max(previousEnd, block.end)
      })

      let safeStart = Math.max(previousEnd, Math.min(start, limit - MIN_BLOCK_LENGTH))
      let safeEnd = Math.min(limit, Math.max(end, safeStart + MIN_BLOCK_LENGTH), nextStart)
      if (safeEnd - safeStart < MIN_BLOCK_LENGTH) {
        safeEnd = Math.min(limit, safeStart + MIN_BLOCK_LENGTH)
      }
      if (safeEnd - safeStart < MIN_BLOCK_LENGTH) return null

      const block = createBlock({ start: safeStart, end: safeEnd, ...defaults })
      setBlocks((previous) => sortBlocks([...previous, block]))
      setSelectedId(block.id)
      return block
    },
    [blocks, duration],
  )

  const updateBlock = useCallback(
    (id, patch) => {
      setBlocks((previous) =>
        sortBlocks(
          previous.map((block) => {
            if (block.id !== id) return block
            const next = { ...block, ...patch }
            if (patch.dynamics && patch.level === undefined) {
              next.level = getDynamics(patch.dynamics).level
            }
            return clampBlock(previous, next, duration)
          }),
        ),
      )
    },
    [duration],
  )

  const removeBlock = useCallback((id) => {
    setBlocks((previous) => previous.filter((block) => block.id !== id))
    setSelectedId((current) => (current === id ? null : current))
  }, [])

  const clearMap = useCallback(() => {
    setBlocks([])
    setSelectedId(null)
  }, [])

  const replaceBlocks = useCallback(
    (nextBlocks = []) => {
      const safe = nextBlocks
        .map((block) => createBlock(block))
        .reduce((result, block) => {
          const previousEnd = result.at(-1)?.end ?? 0
          const start = Math.max(previousEnd, block.start)
          const end = Math.min(duration || block.end, Math.max(start + MIN_BLOCK_LENGTH, block.end))
          if (end - start >= MIN_BLOCK_LENGTH) result.push({ ...block, start, end })
          return result
        }, [])
      setBlocks(sortBlocks(safe))
      setSelectedId(safe[0]?.id ?? null)
    },
    [duration],
  )

  return {
    blocks,
    selected,
    selectedId,
    selectBlock,
    addBlock,
    updateBlock,
    removeBlock,
    clearMap,
    replaceBlocks,
  }
}
