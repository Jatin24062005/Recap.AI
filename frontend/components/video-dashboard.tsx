"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { ArrowLeft, Cloud } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import axiosInstance from "@/lib/axios"
import { findActiveTranscriptCue, formatRecordingDate, formatRecordingDuration, type RecordingDetails } from "@/lib/recordings"

interface VideoDashboardProps {
  recordingId: string
  onBack: () => void
}

const playbackSpeeds = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2]

function SummaryBody({ text }: { text: string }) {
  return (
    <div className="space-y-2 text-sm leading-relaxed">
      {text.split(/\r?\n/).map((line, index) => {
        const heading = line.match(/^#{1,6}\s+(.+?)\s*#*$/)
        if (heading) return <h3 key={index} className="pt-2 font-semibold">{heading[1]}</h3>
        if (!line.trim()) return null
        return <p key={index}>{line.replace(/^\s*[-*]\s+/, "• ").replace(/\*\*(.+?)\*\*/g, "$1")}</p>
      })}
    </div>
  )
}

export function VideoDashboard({ recordingId, onBack }: VideoDashboardProps) {
  const [recording, setRecording] = useState<RecordingDetails | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notesError, setNotesError] = useState<string | null>(null)
  const [requestingNotes, setRequestingNotes] = useState(false)
  const [refresh, setRefresh] = useState(0)
  const [playbackFailed, setPlaybackFailed] = useState(false)
  const [playerVersion, setPlayerVersion] = useState(0)
  const [playbackRate, setPlaybackRate] = useState(1)
  const [activeCue, setActiveCue] = useState(-1)
  const [followPlayback, setFollowPlayback] = useState(true)
  const video = useRef<HTMLVideoElement>(null)
  const transcriptPane = useRef<HTMLDivElement>(null)
  const activeRow = useRef<HTMLButtonElement>(null)
  const lastCue = useRef(-1)
  const cues = recording?.transcriptCues
  const videoUrl = recording?.videoUrl

  useEffect(() => {
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout>
    let polling = false
    async function loadRecording() {
      try {
        const { data } = await axiosInstance.get<RecordingDetails>(`/meeting/recordings/${recordingId}`, { signal: controller.signal, timeout: 15000 })
        if (controller.signal.aborted) return
        setRecording(data)
        setError(null)
        polling = data.transcriptStatus === "processing" || data.summaryStatus === "processing"
      } catch {
        if (!controller.signal.aborted) setError("Could not refresh this recording.")
      } finally {
        if (polling && !controller.signal.aborted) timer = setTimeout(loadRecording, 3000)
      }
    }
    void loadRecording()
    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, [recordingId, refresh])

  const syncTranscript = useCallback((time: number) => {
    const index = cues?.length ? findActiveTranscriptCue(cues, time) : -1
    if (index === lastCue.current) return
    lastCue.current = index
    setActiveCue(index)
  }, [cues])

  useEffect(() => {
    const media = video.current
    syncTranscript(media?.currentTime ?? 0)
    if (!media || !cues?.length) return

    // Sampling the media clock also catches brief cues at higher playback speeds.
    let frame: number | null = null
    function sample() {
      frame = null
      if (!media) return
      syncTranscript(media.currentTime)
      if (!media.paused && !media.ended) start()
    }
    function start() {
      if (frame === null) frame = requestAnimationFrame(sample)
    }
    function stop() {
      if (frame !== null) cancelAnimationFrame(frame)
      frame = null
    }
    media.addEventListener("play", start)
    media.addEventListener("pause", stop)
    media.addEventListener("ended", stop)
    if (!media.paused) start()
    return () => {
      stop()
      media.removeEventListener("play", start)
      media.removeEventListener("pause", stop)
      media.removeEventListener("ended", stop)
    }
  }, [cues, playerVersion, syncTranscript, videoUrl])

  useEffect(() => {
    const pane = transcriptPane.current
    const row = activeRow.current
    if (!followPlayback || !pane || !row) return
    const paneRect = pane.getBoundingClientRect()
    const rowRect = row.getBoundingClientRect()
    if (rowRect.top >= paneRect.top && rowRect.bottom <= paneRect.bottom) return
    pane.scrollTop += rowRect.top - paneRect.top - 12
  }, [activeCue, followPlayback])

  function jumpTo(time: number) {
    if (!video.current) return
    video.current.currentTime = time
    syncTranscript(time)
  }

  async function generateNotes() {
    setNotesError(null)
    setRequestingNotes(true)
    try {
      await axiosInstance.post(`/meeting/recordings/${recordingId}/notes`)
      setRefresh((value) => value + 1)
    } catch {
      setNotesError("Could not start processing the recording. Try again.")
    } finally {
      setRequestingNotes(false)
    }
  }

  const processing = recording?.transcriptStatus === "processing" || recording?.summaryStatus === "processing"
  const canTranscribe = recording?.status === "ready" && recording.transcriptStatus !== "ready" && !processing

  return (
    <main className="mx-auto max-w-7xl space-y-5 px-4 py-8 sm:px-6 sm:py-10">
      <Button variant="ghost" className="-ml-3" onClick={onBack}>
        <ArrowLeft className="mr-2 size-4" /> Back to recordings
      </Button>
      {error && (
        <div role="alert" className="flex items-center gap-3 text-sm text-destructive">
          <p>{error}</p>
          <Button size="sm" variant="outline" onClick={() => setRefresh((value) => value + 1)}>Refresh</Button>
        </div>
      )}
      {!recording && !error && <p role="status" className="text-sm text-muted-foreground">Loading recording…</p>}
      {recording && (
        <>
          <header>
            <h1 className="text-2xl font-semibold tracking-tight">{recording.title}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {[formatRecordingDate(recording.createdAt), formatRecordingDuration(recording.duration)].filter(Boolean).join(" · ")}
            </p>
            {recording.storedInCloudinary && <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-muted-foreground"><Cloud aria-hidden="true" className="size-4" /> Saved to Cloudinary</p>}
          </header>
          {notesError && <p role="alert" className="text-sm text-destructive">{notesError}</p>}
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,0.54fr)]">
            <div className="min-w-0 space-y-4">
              {recording.videoUrl ? (
                <>
                  <div className="overflow-hidden rounded-xl bg-black">
                    <video
                      ref={video}
                      key={playerVersion}
                      src={recording.videoUrl}
                      controls
                      playsInline
                      preload="metadata"
                      aria-label={recording.title}
                      onLoadedMetadata={(event) => {
                        event.currentTarget.playbackRate = playbackRate
                        syncTranscript(event.currentTarget.currentTime)
                      }}
                      onTimeUpdate={(event) => syncTranscript(event.currentTarget.currentTime)}
                      onSeeking={(event) => syncTranscript(event.currentTarget.currentTime)}
                      onSeeked={(event) => syncTranscript(event.currentTarget.currentTime)}
                      onRateChange={(event) => setPlaybackRate(event.currentTarget.playbackRate)}
                      onError={() => setPlaybackFailed(true)}
                      className="mx-auto aspect-video w-full object-contain"
                    />
                  </div>
                  <label className="flex w-fit items-center gap-2 text-sm text-muted-foreground">
                    Playback speed
                    <select
                      value={playbackRate}
                      className="rounded-md border bg-background px-2 py-1 text-foreground"
                      onChange={(event) => {
                        const rate = Number(event.target.value)
                        if (video.current) video.current.playbackRate = rate
                        setPlaybackRate(rate)
                      }}
                    >
                      {playbackSpeeds.map((speed) => <option key={speed} value={speed}>{speed}×</option>)}
                    </select>
                  </label>
                </>
              ) : <p className="text-sm text-muted-foreground">This recording is unavailable for playback.</p>}
              {playbackFailed && (
                <div role="alert" className="flex flex-wrap items-center gap-3 text-sm">
                  <p className="text-destructive">The video could not be loaded.</p>
                  <Button variant="outline" size="sm" onClick={() => {
                    setPlaybackFailed(false)
                    setPlayerVersion((version) => version + 1)
                  }}>Reload player</Button>
                </div>
              )}

              <Card>
                <CardHeader className="pb-3"><CardTitle className="text-lg">Summary</CardTitle></CardHeader>
                <CardContent>
                  {recording.summary ? <SummaryBody text={recording.summary} /> : (
                    <div className="space-y-3 text-sm text-muted-foreground">
                      {recording.transcriptStatus === "processing" ? <p role="status">Waiting for the transcript…</p>
                        : recording.summaryStatus === "processing" ? <p role="status">Generating the meeting summary…</p>
                        : recording.transcriptStatus === "ready" && !recording.transcript ? <p>No speech was detected to summarize.</p>
                        : recording.summaryError === "invalid_key" ? <p>OpenAI rejected the API key. Update the key and retry.</p>
                        : recording.summaryError === "credits_exhausted" ? <p>The OpenAI API credit balance is exhausted.</p>
                        : recording.summaryError === "rate_limit" ? <p>OpenAI is rate-limited. Try again shortly.</p>
                        : recording.summaryStatus === "failed" ? <p>Could not generate the summary.</p>
                        : !recording.summaryConfigured ? <p>Set up OpenAI or the local summary model to generate summaries.</p>
                        : <p>The summary will appear here after transcription.</p>}
                      {recording.transcriptStatus === "ready" && recording.transcript && recording.summaryConfigured && !processing && (
                        <Button variant="outline" size="sm" disabled={requestingNotes} onClick={() => void generateNotes()}>
                          {recording.summaryStatus === "failed" ? "Retry summary" : "Generate summary"}
                        </Button>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 border-b p-4">
                <CardTitle className="text-lg">Transcript</CardTitle>
                {Boolean(cues?.length) && (
                  <Button size="sm" variant={followPlayback ? "secondary" : "outline"} aria-pressed={followPlayback} onClick={() => setFollowPlayback(!followPlayback)}>
                    Follow playback
                  </Button>
                )}
              </CardHeader>
              <CardContent className="p-0">
                {cues?.length ? (
                  <div ref={transcriptPane} className="max-h-[28rem] overflow-y-auto overscroll-contain p-2 sm:p-3">
                    <ol aria-label="Timestamped transcript">
                      {cues.map((cue, index) => (
                        <li key={`${cue.start}-${index}`}>
                          <button
                            type="button"
                            aria-current={index === activeCue ? "true" : undefined}
                            ref={index === activeCue ? activeRow : undefined}
                            onClick={() => jumpTo(cue.start)}
                            className={`grid w-full grid-cols-[auto_minmax(0,1fr)] items-start gap-3 rounded-md border px-2.5 py-2 text-left text-sm leading-relaxed hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${index === activeCue ? "border-primary/40 bg-primary/10 font-medium text-foreground" : "border-transparent text-muted-foreground"}`}
                          >
                            <span className="min-w-12 font-mono text-xs leading-[1.625rem] tabular-nums text-primary">{formatRecordingDuration(cue.start)}</span>
                            <span className="break-words">{cue.text}</span>
                          </button>
                        </li>
                      ))}
                    </ol>
                  </div>
                ) : (
                  <div className="space-y-3 p-4 text-sm text-muted-foreground">
                    {recording.transcriptStatus === "processing" ? <p role="status">Transcribing the recording…</p>
                      : recording.transcriptStatus === "ready" ? <p>No speech was detected.</p>
                      : recording.transcriptStatus === "failed" ? <p>The transcript could not be generated.</p>
                      : <p>Generate a timestamped transcript for this recording.</p>}
                    {recording.transcript && <p className="max-h-80 overflow-y-auto whitespace-pre-wrap">{recording.transcript}</p>}
                    {canTranscribe && (
                      <Button size="sm" variant="outline" disabled={requestingNotes} onClick={() => void generateNotes()}>
                        {recording.transcriptStatus === "failed" ? "Retry transcription" : "Generate transcript"}
                      </Button>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </main>
  )
}
