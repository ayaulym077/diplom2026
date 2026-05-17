"""Update frontend labels from GLM 4.5 Air to Gemini 2.5 Flash"""
from pathlib import Path

FRONTEND = Path(r"c:\Users\shadow\Desktop\MKTU\python\ayadiplom\frontend\src")

files_to_update = {
    FRONTEND / "pages/ai/AIChatPage.tsx": [
        ("GLM 4.5 Air", "Gemini 2.5 Flash"),
        ("OpenRouter · GLM 4.5 Air", "Google · Gemini 2.5 Flash"),
        ("на базе **GLM 4.5 Air** 🧠", "на базе **Gemini 2.5 Flash** 🧠"),
    ],
    FRONTEND / "pages/ai/AIAnalysisPage.tsx": [
        ("GLM 4.5 Air", "Gemini 2.5 Flash"),
        ("OpenRouter · GLM 4.5 Air", "Google · Gemini 2.5 Flash"),
        ("AI Рекомендации (GLM 4.5 Air)", "AI Рекомендации (Gemini 2.5 Flash)"),
    ],
}

for path, replacements in files_to_update.items():
    if not path.exists():
        print(f"  SKIP (not found): {path.name}")
        continue
    content = path.read_text(encoding="utf-8")
    changed = 0
    for old, new in replacements:
        if old in content:
            content = content.replace(old, new)
            changed += 1
    path.write_text(content, encoding="utf-8")
    print(f"  {path.name}: {changed} replacements")

print("Frontend labels updated!")
