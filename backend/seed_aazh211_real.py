"""
Compatibility wrapper for the real ААЖ-211 dataset.

The real ААЖ-211 users, teachers, subjects, syllabus topics and linked weekly
grades now live in the main seed file: seed_data.py.

Run:
    python seed_data.py

or, for old commands:
    python seed_aazh211_real.py --reset
"""

import asyncio
import sys

from seed_data import seed


if __name__ == "__main__":
    if "--reset" not in sys.argv:
        print("ААЖ-211 уже встроена в основной seed_data.py.")
        print("Запуск: python seed_data.py")
        print("Для совместимости можно: python seed_aazh211_real.py --reset")
        sys.exit(1)

    asyncio.run(seed())
