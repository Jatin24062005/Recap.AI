"""Read FFmpeg's segment list and emit caption cues in playback time."""

import csv
import json
import os
import sys
from pathlib import Path

from faster_whisper import WhisperModel


def subtitle_cues(segment):
    if not segment.words:
        yield segment.start, segment.end, segment.text.strip()
        return

    words = []
    for word in segment.words:
        words.append(word)
        text = "".join(item.word for item in words).strip()
        if len(text) >= 80 or word.end - words[0].start >= 5 or text.endswith((".", "?", "!", "।", "。", "？", "！")):
            yield words[0].start, word.end, text
            words = []
    if words:
        yield words[0].start, words[-1].end, "".join(item.word for item in words).strip()


def transcribe(segment_list):
    model = WhisperModel(
        os.getenv("WHISPER_MODEL", "base"),
        device="cpu",
        compute_type="int8",
        cpu_threads=int(os.getenv("WHISPER_THREADS", "2")),
    )
    cues = []
    with segment_list.open(encoding="utf-8", newline="") as handle:
        for filename, chunk_start, chunk_end in csv.reader(handle):
            offset, end_time = float(chunk_start), float(chunk_end)
            segments, _ = model.transcribe(
                str(segment_list.parent / filename),
                vad_filter=True,
                word_timestamps=True,
                condition_on_previous_text=False,
            )
            for segment in segments:
                for start, end, text in subtitle_cues(segment):
                    start = round(max(offset, offset + start), 3)
                    end = round(min(end_time, offset + end), 3)
                    if text and end > start:
                        cues.append({"start": start, "end": end, "text": text})
    return sorted(cues, key=lambda cue: cue["start"])


if __name__ == "__main__":
    print(json.dumps(transcribe(Path(sys.argv[1])), ensure_ascii=False))
