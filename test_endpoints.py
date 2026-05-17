"""Quick integration test for all key endpoints."""
import requests

base = "http://localhost:8000/api"

# 1. Admin login
r = requests.post(f"{base}/auth/login/iin", json={"iin": "990101300001", "password": "Admin123!"})
print("Admin login:", r.status_code)
if r.status_code != 200:
    print("  Error:", r.text[:300])
    exit(1)
admin_token = r.json()["access_token"]
h = {"Authorization": f"Bearer {admin_token}"}

# 2. Student login
r = requests.post(f"{base}/auth/login/iin", json={"iin": "040101500001", "password": "Student123!"})
print("Student login:", r.status_code)
stu_token = r.json()["access_token"]
sh = {"Authorization": f"Bearer {stu_token}"}

# 3. Teacher login
r = requests.post(f"{base}/auth/login/iin", json={"iin": "850615300005", "password": "Teacher123!"})
print("Teacher login:", r.status_code)
tch_token = r.json()["access_token"]
th = {"Authorization": f"Bearer {tch_token}"}

# 4. Knowledge graph
r = requests.get(f"{base}/smart/knowledge-graph", headers=sh)
data = r.json()
nodes = data.get("nodes", [])
print(f"Knowledge graph: {r.status_code} - nodes: {len(nodes)}")
if nodes:
    n = nodes[0]
    print(f"  Sample node: x={n.get('x')}, y={n.get('y')}, mastery={n.get('mastery')}")

# 5. Bonuses list
r = requests.get(f"{base}/bonuses/", headers=sh)
bonuses = r.json()
print(f"Bonuses: {r.status_code} - count: {len(bonuses) if isinstance(bonuses, list) else bonuses}")

# 6. Bonus claim
if isinstance(bonuses, list) and len(bonuses) > 0:
    bid = bonuses[0]["id"]
    r = requests.post(f"{base}/bonuses/claim/{bid}", headers=sh)
    print(f"Bonus claim: {r.status_code} - {r.text[:200]}")

# 7. Admin dashboard full
r = requests.get(f"{base}/admin/dashboard/full", headers=h)
print(f"Admin dashboard: {r.status_code}")

# 8. Admin tokens summary
r = requests.get(f"{base}/admin/tokens/summary", headers=h)
print(f"Token summary: {r.status_code}")

# 9. Admin anomalies
r = requests.get(f"{base}/admin/anomalies", headers=h)
print(f"Anomalies: {r.status_code}")

# 10. Admin audit logs
r = requests.get(f"{base}/admin/audit-logs", headers=h)
data = r.json()
print(f"Audit logs: {r.status_code} - count: {len(data) if isinstance(data, list) else data}")

# 11. Settings
r = requests.get(f"{base}/admin/settings", headers=h)
print(f"Settings: {r.status_code}")

# 12. Teacher analyze students (will fail if no Groq key, but should return 200 or 503)
r = requests.post(f"{base}/ai/analyze/my-students", headers=th)
print(f"Teacher AI: {r.status_code}")
if r.status_code != 200:
    print(f"  Body: {r.text[:300]}")

print("\n=== DONE ===")
