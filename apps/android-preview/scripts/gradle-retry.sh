#!/usr/bin/env bash
# Keep the original dependencies and signature; retry only transient network failures.
set -euo pipefail
export PB_MAVEN_CENTRAL_ALTERNATE="${PB_MAVEN_CENTRAL_ALTERNATE:-false}"
for attempt in 1 2 3 4; do
  echo "Gradle attempt $attempt/4 (alternate Maven Central: $PB_MAVEN_CENTRAL_ALTERNATE)"
  if gradle --no-daemon --max-workers=2 "$@" > build-android.log 2>&1; then
    cat build-android.log
    if [[ -n "${GITHUB_ENV:-}" ]]; then
      printf 'PB_MAVEN_CENTRAL_ALTERNATE=%s\n' "$PB_MAVEN_CENTRAL_ALTERNATE" >> "$GITHUB_ENV"
    fi
    exit 0
  else
    status=$?
  fi
  cat build-android.log
  if [[ "$attempt" == 4 ]] || ! grep -Eiq 'status code (429|50[0234])|Too Many Requests|Read timed out|Connection reset|Connect timed out|Connection timed out' build-android.log; then
    exit "$status"
  fi
  # The alternate URL is another official Maven Central endpoint, not a third-party mirror.
  if [[ "$PB_MAVEN_CENTRAL_ALTERNATE" == true ]]; then
    export PB_MAVEN_CENTRAL_ALTERNATE=false
  else
    export PB_MAVEN_CENTRAL_ALTERNATE=true
  fi
  sleep "$((60 * attempt))"
done
