#!/bin/bash
set -euo pipefail

export DISPLAY=:99
export XDG_RUNTIME_DIR=/tmp/recapai-runtime
mkdir -m 700 -p "$XDG_RUNTIME_DIR" "$CHROME_PROFILE_PATH"
chmod 700 "$CHROME_PROFILE_PATH"

# Chrome's own profile lock cannot reliably coordinate across container hostnames.
exec 9>"$CHROME_PROFILE_PATH/.recapai.lock"
if ! flock -n 9; then
    echo "The Recap.AI browser profile is already in use. Stop the other container before continuing." >&2
    exit 1
fi

# Chrome can leave these symlinks pointing to the previous container after it exits.
# The volume lock above guarantees neither the sign-in container nor the bot is using them.
for marker in SingletonLock SingletonSocket SingletonCookie; do
    if [[ -L "$CHROME_PROFILE_PATH/$marker" ]]; then
        unlink -- "$CHROME_PROFILE_PATH/$marker"
    fi
done

Xvfb "$DISPLAY" -screen 0 1920x1080x24 -nolisten tcp -noreset 9>&- &
for ((attempt = 0; attempt < 50; attempt++)); do
    if xdpyinfo -display "$DISPLAY" >/dev/null 2>&1; then
        break
    fi
    sleep 0.1
done
xdpyinfo -display "$DISPLAY" >/dev/null
fluxbox -display "$DISPLAY" >"$XDG_RUNTIME_DIR/fluxbox.log" 2>&1 9>&- &

if [[ ${1:-} == sign-in ]]; then
    x11vnc -display "$DISPLAY" -localhost -forever -shared -nopw -noxdamage -quiet 9>&- &
    websockify --web=/usr/share/novnc 6080 127.0.0.1:5900 9>&- &
    echo "Open http://127.0.0.1:6080/vnc.html to sign in to Google. Close Chrome from its menu when finished."
    "$CHROME_PATH" \
        --user-data-dir="$CHROME_PROFILE_PATH" \
        --password-store=basic \
        --no-sandbox \
        --no-first-run \
        --no-default-browser-check \
        --start-maximized \
        https://meet.google.com/ 9>&- &
    chrome_pid=$!
    trap 'kill -TERM "$chrome_pid" 2>/dev/null || true; wait "$chrome_pid" || true' TERM INT
    wait "$chrome_pid"
    exit 0
fi

pulseaudio --start --exit-idle-time=-1 --log-target=stderr 9>&-
pactl load-module module-null-sink sink_name=Virtual_Sink >/dev/null
pactl set-default-sink Virtual_Sink

exec node index.js
