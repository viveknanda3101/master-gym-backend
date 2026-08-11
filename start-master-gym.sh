#!/data/data/com.termux/files/usr/bin/bash

LOGDIR="$HOME/.master-gym-logs"
mkdir -p "$LOGDIR"

echo "=== MASTER GYM STARTUP ==="

# MariaDB
if ! (echo >/dev/tcp/127.0.0.1/3306) >/dev/null 2>&1; then
    echo "Starting MariaDB..."
    mariadbd-safe --datadir="$PREFIX/var/lib/mysql" >"$LOGDIR/mariadb.log" 2>&1 &
    sleep 5
else
    echo "MariaDB already running."
fi

# API
if ! (echo >/dev/tcp/127.0.0.1/3000) >/dev/null 2>&1; then
    echo "Starting MASTER GYM API..."
    cd "$HOME/master-gym-backend"
    npm start >"$LOGDIR/api.log" 2>&1 &
    sleep 3
else
    echo "MASTER GYM API already running."
fi

# Website
if ! (echo >/dev/tcp/127.0.0.1/8080) >/dev/null 2>&1; then
    echo "Starting MASTER GYM website..."
    cd "$HOME/master-gym-frontend"
    python -m http.server 8080 >"$LOGDIR/frontend.log" 2>&1 &
else
    echo "MASTER GYM website already running."
fi

echo ""
echo "=== MASTER GYM READY ==="
echo "Website: http://127.0.0.1:8080"
echo "API:     http://127.0.0.1:3000"
