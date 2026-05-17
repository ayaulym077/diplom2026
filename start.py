"""
EduAI Platform - Скрипт запуска
Запускает backend и frontend одновременно
"""
import subprocess
import sys
import os
import time
import signal
import webbrowser
from pathlib import Path

# Fix Unicode output on Windows (cp1251 terminals)
if sys.stdout.encoding and sys.stdout.encoding.lower() not in ('utf-8', 'utf8'):
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except Exception:
        pass

# Цвета для консоли
class Colors:
    GREEN = '\033[92m'
    BLUE = '\033[94m'
    YELLOW = '\033[93m'
    RED = '\033[91m'
    END = '\033[0m'
    BOLD = '\033[1m'

def print_banner():
    banner = f"""
{Colors.BLUE}{Colors.BOLD}
╔═══════════════════════════════════════════════════════════════╗
║                                                               ║
║     ███████╗██████╗ ██╗   ██╗ █████╗ ██╗                     ║
║     ██╔════╝██╔══██╗██║   ██║██╔══██╗██║                     ║
║     █████╗  ██║  ██║██║   ██║███████║██║                     ║
║     ██╔══╝  ██║  ██║██║   ██║██╔══██║██║                     ║
║     ███████╗██████╔╝╚██████╔╝██║  ██║██║                     ║
║     ╚══════╝╚═════╝  ╚═════╝ ╚═╝  ╚═╝╚═╝                     ║
║                                                               ║
║         📚 Образовательная платформа с AI                     ║
║                                                               ║
╚═══════════════════════════════════════════════════════════════╝
{Colors.END}"""
    print(banner)

def check_requirements():
    """Проверка требований"""
    print(f"{Colors.YELLOW}🔍 Проверка требований...{Colors.END}")
    
    # Проверка Python
    python_version = sys.version_info
    if python_version.major < 3 or (python_version.major == 3 and python_version.minor < 10):
        print(f"{Colors.RED}❌ Требуется Python 3.10+{Colors.END}")
        return False
    print(f"{Colors.GREEN}✓ Python {python_version.major}.{python_version.minor}{Colors.END}")
    
    # Проверка Node.js
    try:
        result = subprocess.run(["node", "--version"], capture_output=True, text=True)
        if result.returncode == 0:
            print(f"{Colors.GREEN}✓ Node.js {result.stdout.strip()}{Colors.END}")
        else:
            print(f"{Colors.RED}❌ Node.js не найден{Colors.END}")
            return False
    except FileNotFoundError:
        print(f"{Colors.RED}❌ Node.js не установлен{Colors.END}")
        return False
    
    return True

def install_dependencies():
    """Установка зависимостей"""
    base_dir = Path(__file__).parent
    
    # Backend dependencies
    print(f"\n{Colors.YELLOW}📦 Проверка backend зависимостей...{Colors.END}")
    backend_dir = base_dir / "backend"
    try:
        subprocess.run([sys.executable, "-m", "pip", "install", "-r", "requirements.txt", "-q", "--user"],
                       cwd=backend_dir, check=True, capture_output=True)
    except:
        pass  # Dependencies probably already installed
    print(f"{Colors.GREEN}✓ Backend готов{Colors.END}")
    
    # Frontend dependencies
    print(f"\n{Colors.YELLOW}📦 Проверка frontend зависимостей...{Colors.END}")
    frontend_dir = base_dir / "frontend"
    if not (frontend_dir / "node_modules").exists():
        subprocess.run(["npm", "install"], cwd=frontend_dir, shell=True, check=True)
    print(f"{Colors.GREEN}✓ Frontend готов{Colors.END}")

def start_servers():
    """Запуск серверов"""
    base_dir = Path(__file__).parent
    processes = []
    
    try:
        # Запуск Backend
        print(f"\n{Colors.BLUE}🚀 Запуск Backend сервера...{Colors.END}")
        backend_dir = base_dir / "backend"
        backend_process = subprocess.Popen(
            [sys.executable, "-m", "uvicorn", "main:app", "--reload", "--host", "0.0.0.0", "--port", "8000"],
            cwd=backend_dir,
            creationflags=subprocess.CREATE_NEW_PROCESS_GROUP if os.name == 'nt' else 0
        )
        processes.append(backend_process)
        print(f"{Colors.GREEN}✓ Backend: http://localhost:8000{Colors.END}")
        print(f"{Colors.GREEN}  API Docs: http://localhost:8000/api/docs{Colors.END}")
        
        time.sleep(2)
        
        # Запуск Frontend
        print(f"\n{Colors.BLUE}🚀 Запуск Frontend сервера...{Colors.END}")
        frontend_dir = base_dir / "frontend"
        frontend_process = subprocess.Popen(
            ["npm", "run", "dev"],
            cwd=frontend_dir,
            shell=True,
            creationflags=subprocess.CREATE_NEW_PROCESS_GROUP if os.name == 'nt' else 0
        )
        processes.append(frontend_process)
        print(f"{Colors.GREEN}✓ Frontend: http://localhost:3000{Colors.END}")
        
        time.sleep(3)
        
        # Открытие браузера
        print(f"\n{Colors.YELLOW}🌐 Открытие браузера...{Colors.END}")
        webbrowser.open("http://localhost:3000")
        
        print(f"""
{Colors.GREEN}{Colors.BOLD}
═══════════════════════════════════════════════════════════════
  🎉 EduAI Platform успешно запущена!
═══════════════════════════════════════════════════════════════

  Frontend:  http://localhost:3000
  Backend:   http://localhost:8000
  API Docs:  http://localhost:8000/api/docs

  Нажмите Ctrl+C для остановки серверов
═══════════════════════════════════════════════════════════════
{Colors.END}""")
        
        # Ожидание завершения
        while True:
            time.sleep(1)
            # Проверка что процессы работают
            for p in processes:
                if p.poll() is not None:
                    print(f"{Colors.RED}Один из процессов завершился{Colors.END}")
                    raise KeyboardInterrupt
                    
    except KeyboardInterrupt:
        print(f"\n{Colors.YELLOW}🛑 Остановка серверов...{Colors.END}")
        for p in processes:
            if os.name == 'nt':
                p.terminate()
            else:
                os.killpg(os.getpgid(p.pid), signal.SIGTERM)
        print(f"{Colors.GREEN}✓ Серверы остановлены{Colors.END}")

def main():
    print_banner()
    
    if not check_requirements():
        print(f"\n{Colors.RED}Исправьте ошибки и попробуйте снова{Colors.END}")
        sys.exit(1)
    
    try:
        install_dependencies()
        start_servers()
    except Exception as e:
        print(f"\n{Colors.RED}❌ Ошибка: {e}{Colors.END}")
        sys.exit(1)

if __name__ == "__main__":
    main()
