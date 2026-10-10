"""Run the two local projects and stop only their owned process groups."""
from __future__ import annotations

import argparse
import os
import shutil
import signal
import socket
import subprocess
import sys
import time
from datetime import datetime
from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]


def require_free_ports():
    for port in (3000, 8000):
        for host in ("127.0.0.1", "::1"):
            family = socket.AF_INET6 if ":" in host else socket.AF_INET
            with socket.socket(family, socket.SOCK_STREAM) as connection:
                connection.settimeout(.25)
                if connection.connect_ex((host, port)) == 0:
                    raise RuntimeError(f"Port {port} is occupied. Stop the earlier application before starting this one.")


def stop_backend(process):
    if process is None or process.poll() is not None:
        return
    try:
        if os.name == "nt":
            process.send_signal(signal.CTRL_BREAK_EVENT)
        else:
            os.killpg(process.pid, signal.SIGINT)
        process.wait(timeout=10)
    except (OSError, subprocess.TimeoutExpired):
        if process.poll() is None:
            process.terminate()
        try:
            process.wait(timeout=5)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait()


def stop_frontend(process):
    if process is None or process.poll() is not None:
        return
    if os.name == "nt":
        # The still-running Popen object proves ownership of this exact PID.
        # /T includes only its descendants, including the Next.js executable.
        subprocess.run(["taskkill", "/PID", str(process.pid), "/T", "/F"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=False)
    else:
        os.killpg(process.pid, signal.SIGTERM)
    try:
        process.wait(timeout=5)
    except subprocess.TimeoutExpired:
        process.kill()
        process.wait()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--development", action="store_true")
    args = parser.parse_args()
    require_free_ports()
    bun = shutil.which("bun")
    if bun is None:
        raise RuntimeError("Install Bun and the dashboard dependencies first.")
    logs = ROOT / ".local"
    logs.mkdir(exist_ok=True)
    stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
    stdout = logs / f"next-{stamp}.stdout.log"
    stderr = logs / f"next-{stamp}.stderr.log"
    frontend = backend = None
    frontend_options = {"creationflags": subprocess.CREATE_NO_WINDOW} if os.name == "nt" else {"start_new_session": True}
    backend_options = {"creationflags": subprocess.CREATE_NEW_PROCESS_GROUP} if os.name == "nt" else {"start_new_session": True}
    try:
        with stdout.open("w", encoding="utf-8") as output, stderr.open("w", encoding="utf-8") as errors:
            frontend = subprocess.Popen([bun, "run", "--cwd", "frontend", "dev" if args.development else "start"], cwd=ROOT, stdout=output, stderr=errors, **frontend_options)
            print("Dashboard: http://127.0.0.1:3000", flush=True)
            print("FastAPI:   http://127.0.0.1:8000/docs", flush=True)
            print(f"Next.js logs: {stdout}", flush=True)
            print("Backend logs appear below. Ctrl+C stops both projects.", flush=True)
            backend = subprocess.Popen([sys.executable, "-m", "uvicorn", "backend.app.main:app", "--host", "127.0.0.1", "--port", "8000"], cwd=ROOT, **backend_options)
            while backend.poll() is None:
                if frontend.poll() is not None:
                    raise RuntimeError(f"Next.js exited. Check {stderr} before restarting.")
                time.sleep(.2)
            return backend.returncode
    except KeyboardInterrupt:
        return 0
    finally:
        stop_backend(backend)
        stop_frontend(frontend)


if __name__ == "__main__":
    try:
        sys.exit(main())
    except RuntimeError as error:
        print(error, file=sys.stderr)
        sys.exit(1)
