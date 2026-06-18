"""
EduAI platform launcher.
Starts backend and frontend together and streams their logs into one console.
"""
import os
import signal
import subprocess
import sys
import threading
import time
import webbrowser
from pathlib import Path
from shutil import which
from subprocess import DEVNULL, TimeoutExpired


if sys.stdout.encoding and sys.stdout.encoding.lower() not in ("utf-8", "utf8"):
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass


class Colors:
    GREEN = "\033[92m"
    BLUE = "\033[94m"
    YELLOW = "\033[93m"
    RED = "\033[91m"
    END = "\033[0m"
    BOLD = "\033[1m"


FRONTEND_URL = "http://localhost:3000"
BACKEND_URL = "http://localhost:8000"
DOCS_URL = "http://localhost:8000/api/docs"


def print_banner():
    print(f"{Colors.BLUE}{Colors.BOLD}=== EduAI Platform ==={Colors.END}")
    print("Запуск backend и frontend в одном окне.")
    print("Логи будут идти с префиксами [backend] и [frontend].")


def should_open_browser():
    return os.getenv("EDUAI_SKIP_BROWSER", "").lower() not in {"1", "true", "yes"}


def npm_executable():
    candidates = ["npm.cmd", "npm"] if os.name == "nt" else ["npm"]
    for candidate in candidates:
        executable = which(candidate)
        if executable:
            return executable
    return None


def check_requirements():
    print(f"{Colors.YELLOW}Проверка окружения...{Colors.END}")

    python_version = sys.version_info
    if python_version < (3, 10):
        print(f"{Colors.RED}Требуется Python 3.10+{Colors.END}")
        return False
    print(f"{Colors.GREEN}Python {python_version.major}.{python_version.minor}{Colors.END}")

    try:
        result = subprocess.run(["node", "--version"], capture_output=True, text=True, check=False)
    except FileNotFoundError:
        print(f"{Colors.RED}Node.js не установлен{Colors.END}")
        return False

    if result.returncode != 0:
        print(f"{Colors.RED}Node.js не найден{Colors.END}")
        return False
    print(f"{Colors.GREEN}Node.js {result.stdout.strip()}{Colors.END}")

    if not npm_executable():
        print(f"{Colors.RED}npm не найден{Colors.END}")
        return False
    print(f"{Colors.GREEN}npm найден{Colors.END}")
    return True


def install_dependencies():
    base_dir = Path(__file__).parent

    print(f"\n{Colors.YELLOW}Проверка backend зависимостей...{Colors.END}")
    backend_dir = base_dir / "backend"
    try:
        result = subprocess.run(
            [sys.executable, "-m", "pip", "install", "-r", "requirements.txt", "-q", "--user"],
            cwd=backend_dir,
            capture_output=True,
            text=True,
            check=False,
        )
        if result.returncode != 0 and result.stderr.strip():
            print(f"{Colors.YELLOW}Backend install пропущен или уже настроен.{Colors.END}")
    except Exception as exc:
        print(f"{Colors.YELLOW}Не удалось перепроверить backend зависимости: {exc}{Colors.END}")
    print(f"{Colors.GREEN}Backend готов{Colors.END}")

    print(f"\n{Colors.YELLOW}Проверка frontend зависимостей...{Colors.END}")
    frontend_dir = base_dir / "frontend"
    if not (frontend_dir / "node_modules").exists():
        npm_cmd = npm_executable()
        if not npm_cmd:
            raise RuntimeError("npm command not found")
        subprocess.run([npm_cmd, "install"], cwd=frontend_dir, check=True)
    print(f"{Colors.GREEN}Frontend готов{Colors.END}")


def stream_output(name, stream, color):
    try:
        for raw_line in iter(stream.readline, ""):
            if not raw_line:
                break
            line = raw_line.rstrip()
            if line:
                print(f"{color}[{name}]{Colors.END} {line}")
    finally:
        stream.close()


def launch_process(name, command, cwd, color):
    env = os.environ.copy()
    env.setdefault("PYTHONUNBUFFERED", "1")
    env.setdefault("PYTHONIOENCODING", "utf-8")

    process = subprocess.Popen(
        command,
        cwd=cwd,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        encoding="utf-8",
        errors="replace",
        bufsize=1,
        env=env,
        creationflags=subprocess.CREATE_NEW_PROCESS_GROUP if os.name == "nt" else 0,
    )

    reader = threading.Thread(
        target=stream_output,
        args=(name, process.stdout, color),
        daemon=True,
    )
    reader.start()
    return process, reader


def listening_pids_on_ports(ports):
    result = subprocess.run(
        ["netstat", "-ano", "-p", "tcp"],
        capture_output=True,
        text=True,
        check=False,
        encoding="utf-8",
        errors="replace",
    )
    if result.returncode != 0:
        return set()

    wanted = {str(port) for port in ports}
    pids = set()
    for line in result.stdout.splitlines():
        parts = line.split()
        if len(parts) < 5 or parts[0].upper() != "TCP":
            continue
        local_address, state, pid = parts[1], parts[-2].upper(), parts[-1]
        if state != "LISTENING" or not pid.isdigit():
            continue
        port = local_address.rsplit(":", 1)[-1]
        if port in wanted and int(pid) != os.getpid():
            pids.add(int(pid))
    return pids


def kill_pid_tree(pid):
    if os.name == "nt":
        try:
            killer = subprocess.Popen(
                ["taskkill", "/PID", str(pid), "/T", "/F"],
                stdout=DEVNULL,
                stderr=DEVNULL,
                creationflags=subprocess.CREATE_NO_WINDOW if hasattr(subprocess, "CREATE_NO_WINDOW") else 0,
            )
            killer.wait(timeout=5)
        except Exception:
            pass
        return

    try:
        os.killpg(os.getpgid(pid), signal.SIGTERM)
    except Exception:
        pass


def free_project_ports(ports):
    pids = listening_pids_on_ports(ports)
    if not pids:
        return

    print(f"{Colors.YELLOW}Освобождаю занятые порты {', '.join(map(str, ports))}: {sorted(pids)}{Colors.END}")
    for pid in sorted(pids):
        kill_pid_tree(pid)
    time.sleep(1)


def stop_process(process):
    if process.poll() is not None:
        return

    if os.name == "nt":
        try:
            killer = subprocess.Popen(
                ["taskkill", "/PID", str(process.pid), "/T", "/F"],
                stdout=DEVNULL,
                stderr=DEVNULL,
                creationflags=subprocess.CREATE_NO_WINDOW if hasattr(subprocess, "CREATE_NO_WINDOW") else 0,
            )
            killer.wait(timeout=5)
        except (KeyboardInterrupt, TimeoutExpired):
            try:
                process.kill()
            except Exception:
                pass
        except Exception:
            try:
                process.terminate()
            except Exception:
                pass
        return

    try:
        os.killpg(os.getpgid(process.pid), signal.SIGTERM)
    except ProcessLookupError:
        pass


def start_servers():
    base_dir = Path(__file__).parent
    backend_dir = base_dir / "backend"
    frontend_dir = base_dir / "frontend"
    npm_cmd = npm_executable()
    if not npm_cmd:
        raise RuntimeError("npm command not found")

    processes = []
    readers = []

    try:
        print(f"\n{Colors.BLUE}Запуск backend сервера...{Colors.END}")
        free_project_ports([8000, 3000])
        backend_process, backend_reader = launch_process(
            "backend",
            [
                sys.executable,
                "-u",
                "-m",
                "uvicorn",
                "main:app",
                "--reload",
                "--host",
                "0.0.0.0",
                "--port",
                "8000",
                "--log-level",
                "info",
            ],
            backend_dir,
            Colors.GREEN,
        )
        processes.append(("backend", backend_process))
        readers.append(backend_reader)
        print(f"{Colors.GREEN}Backend: {BACKEND_URL}{Colors.END}")
        print(f"{Colors.GREEN}API Docs: {DOCS_URL}{Colors.END}")

        time.sleep(2)

        print(f"\n{Colors.BLUE}Запуск frontend сервера...{Colors.END}")
        frontend_process, frontend_reader = launch_process(
            "frontend",
            [npm_cmd, "run", "dev", "--", "--host", "0.0.0.0", "--clearScreen", "false"],
            frontend_dir,
            Colors.BLUE,
        )
        processes.append(("frontend", frontend_process))
        readers.append(frontend_reader)
        print(f"{Colors.GREEN}Frontend: {FRONTEND_URL}{Colors.END}")

        time.sleep(3)

        if should_open_browser():
            print(f"\n{Colors.YELLOW}Открытие браузера...{Colors.END}")
            webbrowser.open(FRONTEND_URL)
        else:
            print(f"\n{Colors.YELLOW}Автозапуск браузера пропущен (EDUAI_SKIP_BROWSER).{Colors.END}")

        print(f"""
{Colors.GREEN}{Colors.BOLD}EduAI успешно запущен{Colors.END}
  Frontend: {FRONTEND_URL}
  Backend:  {BACKEND_URL}
  Docs:     {DOCS_URL}
  Логи:     [backend] и [frontend] в этом окне
  Остановка: Ctrl+C
""")

        while True:
            time.sleep(1)
            for name, process in processes:
                exit_code = process.poll()
                if exit_code is not None:
                    raise RuntimeError(f"{name} stopped with code {exit_code}")

    except KeyboardInterrupt:
        print(f"\n{Colors.YELLOW}Остановка серверов...{Colors.END}")
    finally:
        for _, process in reversed(processes):
            try:
                stop_process(process)
            except KeyboardInterrupt:
                print(f"{Colors.YELLOW}Принудительная остановка...{Colors.END}")
                try:
                    process.kill()
                except Exception:
                    pass
            except Exception as exc:
                print(f"{Colors.YELLOW}Не удалось остановить процесс {process.pid}: {exc}{Colors.END}")
        for reader in readers:
            try:
                reader.join(timeout=0.5)
            except RuntimeError:
                pass
        if processes:
            print(f"{Colors.GREEN}Серверы остановлены{Colors.END}")


def main():
    print_banner()

    if not check_requirements():
        print(f"\n{Colors.RED}Исправьте ошибки окружения и запустите снова.{Colors.END}")
        sys.exit(1)

    try:
        install_dependencies()
        start_servers()
    except Exception as exc:
        print(f"\n{Colors.RED}Ошибка: {exc}{Colors.END}")
        sys.exit(1)


if __name__ == "__main__":
    main()
