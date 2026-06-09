"""Switch backend .env/settings to Google Gemini API.

Requires GEMINI_API_KEY in the environment.
"""
import os
from pathlib import Path

BASE = Path(r"c:\Users\shadow\Desktop\MKTU\python\ayadiplom\backend")
gemini_api_key = os.environ.get("GEMINI_API_KEY")
if not gemini_api_key:
    raise RuntimeError("Set GEMINI_API_KEY before running this script")

env_path = BASE / ".env"
env_content = env_path.read_text(encoding="utf-8")

env_content = env_content.replace(
    "OPENROUTER_MODEL=z-ai/glm-4.5-air:free",
    (
        "OPENROUTER_MODEL=z-ai/glm-4.5-air:free\n\n"
        "# ===========================================\n"
        "# AI API Keys - Google Gemini\n"
        "# ===========================================\n"
        f"GEMINI_API_KEY={gemini_api_key}\n"
        "GEMINI_MODEL=gemini-2.5-flash"
    ),
)

env_content = env_content.replace(
    "ACTIVE_AI_PROVIDER=openrouter",
    "ACTIVE_AI_PROVIDER=gemini",
)

env_content = env_content.replace(
    "# groq = fast and free (Llama 3.3 70B) | openrouter = DeepSeek R1 free",
    "# gemini = Google Gemini 2.5 Flash | openrouter = OpenRouter | groq = Groq",
)

env_path.write_text(env_content, encoding="utf-8")
print("[1] .env updated:")
for line in env_content.splitlines():
    if any(k in line for k in ["GEMINI", "ACTIVE_AI_PROVIDER"]):
        print("   ", line)

settings_path = BASE / "config" / "settings.py"
settings_content = settings_path.read_text(encoding="utf-8")

old = '    GROQ_MODEL: str = "llama-3.1-70b-versatile"'
new = '''    GROQ_MODEL: str = "llama-3.1-70b-versatile"
    
    # Google Gemini API
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-2.5-flash"'''

settings_content = settings_content.replace(old, new)
settings_content = settings_content.replace(
    '# Active AI provider ("openrouter" or "groq")',
    '# Active AI provider ("gemini", "openrouter", or "groq")',
)

settings_path.write_text(settings_content, encoding="utf-8")
print("[2] settings.py updated")

print("\nDone! Now update ai_service.py separately.")
