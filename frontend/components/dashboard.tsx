"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { isAxiosError } from "axios"
import { Bot, Cloud, LogOut, Moon, Play, Search, Square, Sun, Video } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import axiosInstance from "@/lib/axios"
import { formatRecordingDate, formatRecordingDuration, type Recording } from "@/lib/recordings"
import { DashboardAnalytics } from "./dashboard-analytics"
import { VideoDashboard } from "./video-dashboard"

interface DashboardProps {
  onLogout: () => void
  isDarkMode: boolean
  toggleTheme: () => void
  initialMeetUrl?: string
}

const recordingStatus: Record<Recording["status"], string> = {
  recording: "Recording",
  uploading: "Uploading to Cloudinary",
  ready: "Ready to watch",
  upload_failed: "Cloudinary upload failed",
  failed: "Recording failed",
}

const automaticStopLabel: Partial<Record<NonNullable<Recording["stopReason"]>, string>> = {
  meeting_ended: "Stopped when the meeting ended",
  meeting_failed: "Stopped after a Meet connection failure",
  browser_closed: "Stopped when the browser closed",
  time_limit: "Stopped at the recording time limit",
  capture_ended: "Stopped when capture ended",
  shutdown: "Stopped during shutdown",
}

function updatePointerPosition(event: React.PointerEvent<HTMLDivElement>) {
  if (event.pointerType !== "mouse") return
  const bounds = event.currentTarget.getBoundingClientRect()
  event.currentTarget.style.setProperty("--pointer-x", `${event.clientX - bounds.left}px`)
  event.currentTarget.style.setProperty("--pointer-y", `${event.clientY - bounds.top}px`)
}

export function Dashboard({ onLogout, isDarkMode, toggleTheme, initialMeetUrl = "" }: DashboardProps) {
  const [recordings, setRecordings] = useState<Recording[] | null>(null)
  const [listError, setListError] = useState<string | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [retryingId, setRetryingId] = useState<string | null>(null)
  const [meetUrl, setMeetUrl] = useState(initialMeetUrl)
  const [search, setSearch] = useState("")
  const [botAction, setBotAction] = useState<"joining" | "stopping" | null>(null)
  const [botError, setBotError] = useState<string | null>(null)
  const requestVersion = useRef(0)
  const activeMeeting = recordings?.find((item) => item.status === "recording")

  const refreshRecordings = useCallback(async (signal?: AbortSignal) => {
    const version = ++requestVersion.current
    try {
      const { data } = await axiosInstance.get<Recording[]>("/meeting/recordings", { signal, timeout: 15000 })
      if (signal?.aborted || version !== requestVersion.current) return
      setRecordings(data)
      setListError(null)
    } catch {
      if (!signal?.aborted && version === requestVersion.current) {
        setListError("Could not load recordings. Try refreshing the list.")
      }
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout>
    async function checkRecordings() {
      await refreshRecordings(controller.signal)
      if (!controller.signal.aborted) timer = setTimeout(checkRecordings, 5000)
    }
    void checkRecordings()
    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, [refreshRecordings])

  async function startBot(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!meetUrl.trim() || botAction || activeMeeting) return
    setBotError(null)
    setBotAction("joining")
    try {
      const { data } = await axiosInstance.post<{ recording: Recording }>("/meeting/joinmeet", { url: meetUrl.trim() })
      const saved = data.recording
      setRecordings((items) => [saved, ...(items ?? []).filter((item) => item.id !== saved.id)])
      await refreshRecordings()
    } catch (error) {
      setBotError(isAxiosError(error) ? error.response?.data?.error ?? "Could not start the bot." : "Could not start the bot.")
    } finally {
      setBotAction(null)
    }
  }

  async function stopBot() {
    if (!activeMeeting?.meetingId || botAction) return
    setBotError(null)
    setBotAction("stopping")
    try {
      await axiosInstance.post(`/meeting/${activeMeeting.meetingId}/stop`)
    } catch (error) {
      if (!isAxiosError(error) || error.response?.status !== 404) {
        setBotError("Could not confirm that the recording stopped.")
      }
    } finally {
      await refreshRecordings()
      setBotAction(null)
    }
  }

  async function retryUpload(id: string) {
    setRetryingId(id)
    setListError(null)
    try {
      await axiosInstance.post(`/meeting/recordings/${id}/retry`)
      await refreshRecordings()
    } catch (error) {
      setListError(isAxiosError(error) ? error.response?.data?.error ?? "Could not retry the upload." : "Could not retry the upload.")
    } finally {
      setRetryingId(null)
    }
  }

  if (selectedId) return <VideoDashboard recordingId={selectedId} onBack={() => setSelectedId(null)} />

  const filtered = (recordings ?? []).filter((record) => record.title.toLowerCase().includes(search.trim().toLowerCase()))
  const botStatus = botAction === "joining" ? "Waiting to join Google Meet…"
    : botAction === "stopping" ? "Saving the recording…"
    : activeMeeting ? "Recording in progress"
    : null

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-background">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5 text-sm font-semibold">
            <div className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground">
              <Bot className="size-4" aria-hidden="true" />
            </div>
            Recap.AI
          </div>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label="Toggle color theme">
              {isDarkMode ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </Button>
            <Button variant="ghost" size="icon" onClick={onLogout} aria-label="Sign out">
              <LogOut className="size-4" />
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6 sm:py-12">
        <Card className="group relative isolate overflow-hidden" onPointerMove={updatePointerPosition}>
          <div
            aria-hidden="true"
            data-spotlight="recording-tracker"
            className="pointer-events-none absolute inset-0 -z-10 opacity-0 transition-opacity duration-300 group-hover:opacity-100 motion-reduce:hidden"
            style={{ background: "radial-gradient(260px circle at var(--pointer-x, 50%) var(--pointer-y, 50%), color-mix(in oklab, var(--primary) 9%, transparent), transparent 75%)" }}
          />
          <CardHeader className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1.5">
              <CardTitle className="text-lg">Record a meeting</CardTitle>
              <CardDescription>Add a Google Meet link and admit the bot if prompted. Recording stops when the call ends.</CardDescription>
            </div>
            <Badge variant="outline" className="bg-background"><Cloud className="size-3.5" aria-hidden="true" /> Uploads to Cloudinary</Badge>
          </CardHeader>
          <CardContent>
            <form className="flex flex-col gap-2 sm:flex-row" onSubmit={startBot}>
              <Input
                aria-label="Google Meet link"
                type="url"
                placeholder="https://meet.google.com/xxx-xxxx-xxx"
                value={meetUrl}
                onChange={(event) => setMeetUrl(event.target.value)}
                disabled={Boolean(botAction || activeMeeting)}
                required
              />
              {activeMeeting ? (
                <Button type="button" variant="destructive" onClick={stopBot} disabled={Boolean(botAction)}>
                  <Square className="mr-2 size-4" /> Stop recording
                </Button>
              ) : (
                <Button type="submit" disabled={!meetUrl.trim() || Boolean(botAction) || !recordings}>
                  <Play className="mr-2 size-4 motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5" /> Start recording
                </Button>
              )}
            </form>
            {botStatus && <p role="status" className="mt-3 text-sm text-muted-foreground">{botStatus}</p>}
            {botError && <p role="alert" className="mt-3 text-sm text-destructive">{botError}</p>}
          </CardContent>
        </Card>

        {recordings && <DashboardAnalytics recordings={recordings} />}

        <section aria-labelledby="recordings-heading" className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h1 id="recordings-heading" className="text-2xl font-semibold tracking-tight">Recordings</h1>
            <div className="relative sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-3 size-4 text-muted-foreground" aria-hidden="true" />
              <Input aria-label="Search recordings" placeholder="Search recordings" className="pl-9" value={search} onChange={(event) => setSearch(event.target.value)} />
            </div>
          </div>

          {listError && (
            <div role="alert" className="flex items-center justify-between gap-3 rounded-lg border border-destructive/40 px-4 py-2 text-sm">
              <p className="text-destructive">{listError}</p>
              <Button variant="outline" size="sm" onClick={() => void refreshRecordings()}>Refresh</Button>
            </div>
          )}

          {!recordings && !listError && <p role="status" className="text-sm text-muted-foreground">Loading recordings…</p>}
          {recordings && filtered.length === 0 && (
            <p className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
              {recordings.length ? "No recordings match your search." : "Your recordings will appear here after you record a meeting."}
            </p>
          )}
          {filtered.length > 0 && (
            <ul className="divide-y overflow-hidden rounded-xl border bg-card">
              {filtered.map((record) => {
                const description = [formatRecordingDate(record.createdAt), formatRecordingDuration(record.duration)].filter(Boolean).join(" · ")
                return (
                  <li key={record.id} className="group flex flex-wrap items-center gap-3 px-4 py-4 hover:bg-muted/35 motion-safe:transition-colors sm:flex-nowrap">
                    <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground motion-safe:transition-transform motion-safe:group-hover:scale-105">
                      <Video className="size-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1">
                      {record.status === "ready" ? (
                        <button type="button" className="block max-w-full truncate text-left text-sm font-semibold hover:underline" onClick={() => setSelectedId(record.id)}>
                          {record.title}
                        </button>
                      ) : <p className="truncate text-sm font-semibold">{record.title}</p>}
                      {description && <p className="mt-1 text-xs text-muted-foreground">{description}</p>}
                      {record.stopReason && automaticStopLabel[record.stopReason] && <p className="mt-1 text-xs text-muted-foreground">{automaticStopLabel[record.stopReason]}</p>}
                    </div>
                    <Badge variant={record.status.endsWith("failed") ? "destructive" : "secondary"}>
                      {record.storedInCloudinary ? <><Cloud className="size-3.5" aria-hidden="true" /> Saved to Cloudinary</> : recordingStatus[record.status]}
                    </Badge>
                    {record.status === "ready" && <Button size="sm" variant="outline" onClick={() => setSelectedId(record.id)}>Watch</Button>}
                    {record.status === "upload_failed" && (
                      <Button size="sm" variant="outline" disabled={retryingId === record.id} onClick={() => void retryUpload(record.id)}>
                        Retry upload
                      </Button>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </main>
    </div>
  )
}
