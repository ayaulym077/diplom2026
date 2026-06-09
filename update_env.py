"""Update .env to use an OpenRouter key from the environment + GLM 4.5 Air."""
import os
import pathlib, re

env_path = pathlib.Path(r'c:/Users/shadow/Desktop/MKTU/python/ayadiplom/backend/.env')
text = env_path.read_text(encoding='utf-8', errors='replace')

openrouter_key = os.environ.get('OPENROUTER_API_KEY_1')
if not openrouter_key:
    raise RuntimeError('Set OPENROUTER_API_KEY_1 before running this script')

# Replace old key with the value from the environment.
text = re.sub(
    r'OPENROUTER_API_KEY_1=.*',
    f'OPENROUTER_API_KEY_1={openrouter_key}',
    text
)

# Change model to GLM 4.5 Air free
text = re.sub(
    r'OPENROUTER_MODEL=.*',
    'OPENROUTER_MODEL=z-ai/glm-4.5-air:free',
    text
)

# Switch active provider to openrouter
text = re.sub(
    r'ACTIVE_AI_PROVIDER=.*',
    'ACTIVE_AI_PROVIDER=openrouter',
    text
)

env_path.write_text(text, encoding='utf-8')
print("Updated .env:")
for line in text.splitlines():
    if any(k in line for k in ['OPENROUTER_API_KEY_1', 'OPENROUTER_MODEL', 'ACTIVE_AI_PROVIDER']):
        print(" ", line)
