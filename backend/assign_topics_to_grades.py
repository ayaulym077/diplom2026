"""
Назначить topic_id существующим оценкам.
Оценки распределяются по темам хронологически: чем раньше оценка, тем меньше номер темы.
Запуск: cd backend && python assign_topics_to_grades.py
"""
import sqlite3, sys, os
from pathlib import Path

sys.stdout = __import__('io').TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')
os.chdir(Path(__file__).resolve().parent)

conn = sqlite3.connect('eduai.db')
c = conn.cursor()

# Получаем темы сгруппированные по предмету
c.execute("""
    SELECT id, subject_id, order_num
    FROM topics
    WHERE is_active=1 OR is_active IS NULL
    ORDER BY subject_id, order_num, id
""")
topics_by_subject = {}
for tid, sid, onum in c.fetchall():
    topics_by_subject.setdefault(sid, []).append(tid)

print("Темы по предметам:")
for sid, tids in sorted(topics_by_subject.items()):
    print(f"  Предмет {sid}: {len(tids)} тем")

# Получаем оценки без topic_id, сортируем по предмету и дате
c.execute("""
    SELECT id, subject_id, graded_at
    FROM grades
    WHERE topic_id IS NULL
    ORDER BY subject_id, graded_at
""")
grades = c.fetchall()
print(f"\nОценок без темы: {len(grades)}")

# Каждые 2-3 оценки по предмету → одна тема (хронологически)
subject_idx = {}
updated = 0
for grade_id, subject_id, graded_at in grades:
    topic_list = topics_by_subject.get(subject_id)
    if not topic_list:
        continue
    idx = subject_idx.get(subject_id, 0)
    # Каждые 3 оценки переходим к следующей теме (цикл по всем темам)
    topic_pos = (idx // 3) % len(topic_list)
    topic_id = topic_list[topic_pos]
    c.execute("UPDATE grades SET topic_id=? WHERE id=?", (topic_id, grade_id))
    subject_idx[subject_id] = idx + 1
    updated += 1

conn.commit()

# Проверяем результат
c.execute("SELECT COUNT(*) FROM grades WHERE topic_id IS NOT NULL")
with_topic = c.fetchone()[0]
c.execute("SELECT COUNT(*) FROM grades")
total = c.fetchone()[0]

# Покажем распределение по темам
print(f"\n✅ Обновлено: {updated} оценок")
print(f"   Итого с темой: {with_topic} / {total}")

c.execute("""
    SELECT t.title, COUNT(g.id) as cnt
    FROM grades g
    JOIN topics t ON t.id = g.topic_id
    GROUP BY t.id
    ORDER BY cnt DESC
    LIMIT 15
""")
print("\nТоп тем по количеству оценок:")
for title, cnt in c.fetchall():
    print(f"  {cnt:3d}  {title}")

conn.close()
print("\n🎉 Готово!")
