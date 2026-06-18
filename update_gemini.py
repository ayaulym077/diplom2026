"""Script to switch backend to Google Gemini API"""
from pathlib import Path

BASE = Path(r"c:\Users\shadow\Desktop\MKTU\python\ayadiplom\backend")

# 1. Update .env
env_path = BASE / ".env"
env_content = env_path.read_text(encoding="utf-8")

# Replace OPENROUTER_MODEL line
env_content = env_content.replace(
    "OPENROUTER_MODEL=z-ai/glm-4.5-air:free",
    "OPENROUTER_MODEL=z-ai/glm-4.5-air:free\n\n# ===========================================\n# AI API Keys - Google Gemini\n# ===========================================\nGEMINI_API_KEY=\nGEMINI_MODEL=gemini-2.5-flash"
)

# Replace provider
env_content = env_content.replace(
    "ACTIVE_AI_PROVIDER=openrouter",
    "ACTIVE_AI_PROVIDER=gemini"
)

# Update the comment next to ACTIVE_AI_PROVIDER
env_content = env_content.replace(
    "# groq = fast and free (Llama 3.3 70B) | openrouter = DeepSeek R1 free",
    "# gemini = Google Gemini 2.5 Flash | openrouter = OpenRouter | groq = Groq"
)

env_path.write_text(env_content, encoding="utf-8")
print("[1] .env updated:")
for line in env_content.splitlines():
    if any(k in line for k in ["GEMINI", "ACTIVE_AI_PROVIDER"]):
        if line.startswith("GEMINI_API_KEY="):
            value = line.split("=", 1)[1]
            print("   ", "GEMINI_API_KEY=<set>" if value else "GEMINI_API_KEY=")
        else:
            print("   ", line)

# 2. Update settings.py
settings_path = BASE / "config" / "settings.py"
settings_content = settings_path.read_text(encoding="utf-8")

# Add Gemini settings after GROQ_MODEL
old = '    GROQ_MODEL: str = "llama-3.1-70b-versatile"'
new = '''    GROQ_MODEL: str = "llama-3.1-70b-versatile"
    
    # Google Gemini API
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-2.5-flash"'''

settings_content = settings_content.replace(old, new)

# Fix the ACTIVE_AI_PROVIDER comment
settings_content = settings_content.replace(
    '# Active AI provider ("openrouter" or "groq")',
    '# Active AI provider ("gemini", "openrouter", or "groq")'
)

settings_path.write_text(settings_content, encoding="utf-8")
print("[2] settings.py updated")

print("\nDone! Now update ai_service.py separately.")
