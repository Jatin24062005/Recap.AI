export interface Recording {
  id: string
  meetingId: string | null
  title: string
  createdAt?: string
  duration: number | null
  status: "recording" | "uploading" | "ready" | "upload_failed" | "failed"
  storedInCloudinary?: boolean
  stopReason?: "manual" | "meeting_ended" | "meeting_failed" | "browser_closed" | "time_limit" | "capture_ended" | "shutdown" | null
}

export interface RecordingDetails extends Recording {
  videoUrl: string | null
  transcript: string | null
  transcriptCues: TranscriptCue[]
  transcriptStatus: "processing" | "ready" | "failed" | null
  summary: string | null
  summaryStatus: "processing" | "ready" | "failed" | null
  summaryError: "invalid_key" | "credits_exhausted" | "rate_limit" | "provider_error" | null
  summaryConfigured: boolean
}

export interface TranscriptCue {
  start: number
  end: number
  text: string
}

export function findActiveTranscriptCue(cues: TranscriptCue[], time: number) {
  let low = 0
  let high = cues.length
  while (low < high) {
    const middle = Math.floor((low + high) / 2)
    if (cues[middle].start <= time) low = middle + 1
    else high = middle
  }
  const index = low - 1
  return index >= 0 && time < cues[index].end ? index : -1
}

export function formatRecordingDate(date?: string) {
  if (!date) return null
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(date))
}

export function formatRecordingDuration(duration: number | null) {
  if (duration === null) return null
  const seconds = Math.floor(duration)
  const minutes = Math.floor(seconds / 60)
  return minutes >= 60
    ? `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`
    : `${minutes}:${String(seconds % 60).padStart(2, "0")}`
}

export function getRecordingAnalytics(recordings: Recording[], now = new Date()) {
  const dayKey = (date: Date) => `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`
  const shortDate = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" })
  const days = new Map<string, { date: string; count: number }>(Array.from({ length: 7 }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6 + index)
    return [dayKey(date), { date: shortDate.format(date), count: 0 }] as const
  }))

  const storage = [
    { label: "Saved to Cloudinary", color: "var(--chart-2)", count: 0 },
    { label: "In progress", color: "var(--chart-4)", count: 0 },
    { label: "Needs attention", color: "var(--destructive)", count: 0 },
    { label: "Ready to watch", color: "var(--muted-foreground)", count: 0 },
  ]
  let duration = 0

  for (const recording of recordings) {
    if (recording.createdAt) {
      const day = days.get(dayKey(new Date(recording.createdAt)))
      if (day) day.count++
    }
    duration += recording.duration ?? 0
    const bucket = recording.storedInCloudinary ? 0
      : recording.status === "recording" || recording.status === "uploading" ? 1
      : recording.status === "ready" ? 3 : 2
    storage[bucket].count++
  }

  return { days: Array.from(days.values()), storage, saved: storage[0].count, duration }
}
