#!/bin/sh
# Starts all four modules and the index page.
#   index           http://localhost:8080/index.html   (served by Vite, root = this folder)
#   Module 1        http://localhost:8081/             (Java server)
#   Module 2        http://localhost:8080/module2/index.html
#   Module 3        http://localhost:8080/Budget%20Quarterly%20Management%20v2.dc.html
#   Module 4        http://localhost:3000/             (Vite dev server in module4/)
# Logs go to .run-logs/. Ctrl-C stops only the servers this script started.

ROOT="$(cd "$(dirname "$0")" && pwd)"
LOG_DIR="$ROOT/.run-logs"
VITE="$ROOT/module4/node_modules/vite/bin/vite.js"
mkdir -p "$LOG_DIR"

PIDS=""

is_listening() {
  lsof -nP -iTCP:"$1" -sTCP:LISTEN >/dev/null 2>&1
}

start() {
  # start <name> <port> <command...>
  name="$1"; port="$2"; shift 2
  if is_listening "$port"; then
    echo "[skip] $name: port $port already in use"
    return
  fi
  "$@" >"$LOG_DIR/$name.log" 2>&1 &
  PIDS="$PIDS $!"
  echo "[start] $name on port $port (log: .run-logs/$name.log)"
}

cleanup() {
  echo ""
  echo "Stopping servers started by this script..."
  for pid in $PIDS; do
    kill "$pid" 2>/dev/null
  done
  exit 0
}
trap cleanup INT TERM

if [ ! -f "$VITE" ]; then
  echo "Vite not found. Run: cd module4 && npm ci" >&2
  exit 1
fi

# Module 1: Java server
start module1 8081 sh -c "cd '$ROOT/module1' && exec java -Dfile.encoding=UTF-8 src/BudgetServer.java 8081"

# Index, Module 2 and Module 3: Vite serving the repo root
start root-vite 8080 node "$VITE" --root "$ROOT" --port 8080 --host 127.0.0.1 --strictPort

# Module 4: its own Vite dev server
start module4 3000 sh -c "cd '$ROOT/module4' && exec npm run dev"

echo ""
echo "Open http://localhost:8080/index.html (press Ctrl-C to stop)"

if [ -z "$PIDS" ]; then
  echo "Nothing was started; all ports are already in use."
  exit 0
fi

# Keep running until Ctrl-C
wait
