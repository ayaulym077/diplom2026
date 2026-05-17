import sqlite3
import sys
sys.stdout = __import__('io').TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')

conn = sqlite3.connect('eduai.db')
c = conn.cursor()

# Check topics table schema
c.execute("PRAGMA table_info(topics)")
cols = c.fetchall()
print("Topics columns:", cols)

# Check syllabus_topics schema
c.execute("PRAGMA table_info(syllabus_topics)")
cols2 = c.fetchall()
print("Syllabus_topics columns:", cols2)

conn.close()
