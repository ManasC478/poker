'use client'

import { useEffect, useMemo, useRef, useState } from "react"
import { Pause, Play, RotateCcw } from "lucide-react"
import type { NetRace } from "@/lib/types"
import { colorForPlayer } from "@/lib/player-colors"
import { formatSigned, parseDateKey } from "@/lib/format"
import { cn } from "@/lib/utils"

const ROW_H = 34
const STEP_MS = 867 // ~0.75x the original 650ms pace

function shortDate(key: string): string {
  return parseDateKey(key).toLocaleDateString("en-US", { month: "short", day: "numeric" })
}

/**
 * Bar chart race of cumulative Squad net over a year: one frame per
 * session, interpolated so bars grow/shrink and swap ranks smoothly.
 * Negative nets extend left from the zero line.
 */
export function NetRaceChart({ race, year }: { race: NetRace; year: number }) {
  const { players, steps } = race
  // progress is in step units: 2.5 = halfway between session 3 and 4.
  const [progress, setProgress] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(1)
  const rafRef = useRef<number | null>(null)
  const lastRef = useRef<number | null>(null)

  const maxAbs = useMemo(() => {
    let m = 1
    for (const step of steps) {
      for (const net of Object.values(step.nets)) m = Math.max(m, Math.abs(net))
    }
    return m
  }, [steps])

  useEffect(() => {
    if (!playing) return
    const tick = (now: number) => {
      if (lastRef.current != null) {
        const dt = now - lastRef.current
        setProgress((p) => {
          const next = p + (dt / STEP_MS) * speed
          if (next >= steps.length - 1) {
            setPlaying(false)
            return steps.length - 1
          }
          return next
        })
      }
      lastRef.current = now
      rafRef.current = requestAnimationFrame(tick)
    }
    rafRef.current = requestAnimationFrame(tick)
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
      lastRef.current = null
    }
  }, [playing, speed, steps.length])

  if (steps.length === 0) {
    return <p className="text-sm text-muted-foreground">No Squad sessions in {year} yet.</p>
  }

  const lo = Math.min(Math.floor(progress), steps.length - 1)
  const hi = Math.min(lo + 1, steps.length - 1)
  const frac = progress - lo

  const valueAt = (playerId: number) => {
    const a = steps[lo].nets[playerId]
    const b = steps[hi].nets[playerId]
    if (a === undefined && b === undefined) return null
    // A player entering mid-race grows in from 0.
    return (a ?? 0) + ((b ?? a ?? 0) - (a ?? 0)) * frac
  }

  const rows = players
    .map((p) => ({ ...p, value: valueAt(p.player_id) }))
    .filter((r): r is typeof r & { value: number } => r.value !== null)
    .sort((a, b) => b.value - a.value)

  const zeroPct = 50
  const pctFor = (v: number) => (Math.abs(v) / maxAbs) * 50
  const currentStep = steps[Math.round(progress)]
  const atEnd = progress >= steps.length - 1

  const togglePlay = () => {
    if (atEnd && !playing) setProgress(0)
    setPlaying((p) => !p)
  }

  return (
    <div>
      <div className="mb-4 flex items-end justify-between">
        <div>
          <p className="text-3xl font-bold tabular-nums text-foreground">{shortDate(currentStep.date)}</p>
          <p className="text-xs text-muted-foreground">
            Session {Math.round(progress) + 1} of {steps.length} · {year}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {[1, 2, 4].map((s) => (
            <button
              key={s}
              onClick={() => setSpeed(s)}
              className={cn(
                "rounded-full px-2.5 py-1 text-xs font-medium transition-colors",
                speed === s ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {s}×
            </button>
          ))}
        </div>
      </div>

      <div className="relative" style={{ height: rows.length * ROW_H }}>
        {/* zero line */}
        <div className="absolute inset-y-0 w-px bg-border" style={{ left: `${zeroPct}%` }} />
        {rows.map((row, rank) => {
          const w = pctFor(row.value)
          const positive = row.value >= 0
          return (
            <div
              key={row.player_id}
              className="absolute inset-x-0 flex items-center transition-transform duration-300 ease-linear"
              style={{ height: ROW_H, transform: `translateY(${rank * ROW_H}px)` }}
            >
              <div
                className="absolute flex h-6 items-center rounded-md px-1.5"
                style={{
                  backgroundColor: colorForPlayer(row.player_id),
                  width: `max(${w}%, 3px)`,
                  left: positive ? `${zeroPct}%` : undefined,
                  right: positive ? undefined : `${100 - zeroPct}%`,
                  justifyContent: positive ? "flex-end" : "flex-start",
                }}
              />
              <span
                className="absolute text-xs font-semibold whitespace-nowrap text-foreground"
                style={
                  positive
                    ? { left: `calc(${zeroPct + w}% + 6px)` }
                    : { right: `calc(${100 - zeroPct + w}% + 6px)` }
                }
              >
                {row.name.split(" ")[0]}{row.nickname ? ` (${row.nickname})` : ""} {formatSigned(Math.round(row.value))}
              </span>
            </div>
          )
        })}
      </div>

      <div className="mt-4 flex items-center gap-3">
        <button
          onClick={togglePlay}
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"
          aria-label={playing ? "Pause" : atEnd ? "Replay" : "Play"}
        >
          {playing ? <Pause className="size-5" /> : atEnd ? <RotateCcw className="size-5" /> : <Play className="size-5" />}
        </button>
        <input
          type="range"
          min={0}
          max={steps.length - 1}
          step={0.01}
          value={progress}
          onChange={(e) => {
            setPlaying(false)
            setProgress(Number(e.target.value))
          }}
          className="w-full accent-primary"
          aria-label="Scrub through the year"
        />
      </div>
    </div>
  )
}
