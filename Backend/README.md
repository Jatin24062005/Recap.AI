# Run the Meet bot in Docker

The container runs Linux Chrome and keeps its Google session in the `chrome-profile` Docker volume. Use the same Compose project on each redeploy so Docker reuses that volume. The image uses Linux AMD64 because it installs Google Chrome's AMD64 package.

## First sign-in on a deployment

Create `Backend/.env` with `MONGODB_URL` and `Jwt_Secret` for the Recap.AI API. Configure Cloudinary with `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`, or with `CLOUDINARY_URL`. Add `OPENAI_API_KEY` to enable transcription and summarization. Google credentials can be entered in the browser during setup. Remove any legacy `GOOGLE_EMAIL` and `GOOGLE_PASSWORD` entries from `.env` when switching to this flow.

Run the setup commands from `Backend`.

```console
docker compose stop recapai-bot
docker compose run --rm --build --publish 127.0.0.1:6080:6080 recapai-bot /start.sh sign-in
```

Open [the setup browser](http://127.0.0.1:6080/vnc.html), connect, and sign in with the dedicated Google account the bot should use. Complete any verification Google requests. Confirm the account appears in Meet, then choose **Exit** from the Chrome menu to save the session and end the setup container.

On a remote Docker host, forward the setup port before opening the browser. Keep the port bound to loopback.

```console
ssh -L 6080:127.0.0.1:6080 user@docker-host
```

Start the bot on port `5000`.

```console
docker compose up -d recapai-bot
```

Set `RECAP_API_PORT=8080` in `.env` if your deployment expects port `8080`. Point the frontend's `NEXT_PUBLIC_API_URL` at the backend's address and port.

Regular restarts and rebuilds reuse the session. A new Docker host or a `GOOGLE_SIGN_IN_REQUIRED` response calls for running setup again. Preserve the volume during redeploys and avoid `docker compose down -v`, which deletes it. Treat the volume as a credential because it contains the signed-in browser state.

## Record and summarize a meeting

Paste the meeting link into the dashboard and select **Start recording**. If the host needs to admit the bot, admit the Google account you signed in with. The bot starts after admission. It saves the captured video when the call ends for everyone, Meet reports a failure, the tab closes, or you select **Stop recording**. A deployment runs one recording at a time.

The bot uploads the finished MP4 to Cloudinary and shows it in the recording owner's dashboard. Select **Watch** when the upload is ready. The player streams the MP4 from Cloudinary and supports seeking. The local copy in `Backend/recordings-output` is available for upload retries. If an upload fails, use **Retry upload** on the recording row.

Whisper transcribes the audio inside Docker. The first transcription downloads the multilingual `base` model into the `whisper-models` volume. You can set `WHISPER_MODEL` or `WHISPER_THREADS` in `.env` to change the model or CPU thread count.

The transcript follows playback beside the video. Select a timestamp to seek to that line. **Follow playback** controls whether the transcript scrolls automatically. Open an older recording and select **Generate transcript** to add timestamps.

When `OPENAI_API_KEY` is set, Recap.AI sends the transcript text to OpenAI and displays the summary below the video. `OPENAI_SUMMARY_MODEL` can override the default. **Retry summary** uses the existing transcript. Transcripts and summaries are also saved to `Backend/recordings-output` for recordings created by this deployment.

Set `LOCAL_SUMMARY_BASE_URL=http://recapai-summary:8080/v1` in `.env` to enable the optional local summary model. Recap.AI uses it when OpenAI is unavailable or when an API key is absent. The first run downloads Qwen into the `summary-model` volume.

```console
docker compose --profile local-summary up -d --build recapai-bot recapai-summary
```
