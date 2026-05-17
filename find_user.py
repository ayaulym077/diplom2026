import sqlite3
db_path = r'backend\eduai.db'
conn = sqlite3.connect(db_path)
cur = conn.cursor()
cur.execute("SELECT id, first_name, last_name, email, iin, role FROM users ORDER BY id")
rows = cur.fetchall()
print('All users:')
for r in rows:
    print(r)
conn.close()
