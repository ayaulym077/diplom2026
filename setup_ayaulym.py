import sys, os, sqlite3, pickle
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "backend"))
from passlib.context import CryptContext

DB_PATH  = os.path.join(os.path.dirname(os.path.abspath(__file__)), "backend", "eduai.db")
NEW_PASS = "Aya00**"
USER_ID  = 16
PHOTO    = os.path.join(os.path.dirname(os.path.abspath(__file__)), "ayaulym.jpg")

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
conn = sqlite3.connect(DB_PATH)
cur  = conn.cursor()

hashed = pwd_context.hash(NEW_PASS)
cur.execute("UPDATE users SET password_hash=? WHERE id=?", (hashed, USER_ID))
print("[OK] Password updated ->", NEW_PASS)

if os.path.exists(PHOTO):
    import face_recognition
    image = face_recognition.load_image_file(PHOTO)
    locs  = face_recognition.face_locations(image, model="large")
    print("[INFO] Faces found:", len(locs))
    if locs:
        enc  = face_recognition.face_encodings(image, locs)[0]
        blob = pickle.dumps(enc)
        cur.execute("UPDATE face_encodings SET is_active=0 WHERE user_id=?", (USER_ID,))
        cur.execute("INSERT INTO face_encodings (user_id, encoding, is_active) VALUES (?,?,1)", (USER_ID, blob))
        print("[OK] Face ID registered!")
    else:
        print("[WARN] No face detected in photo")
else:
    print("[SKIP] ayaulym.jpg not found at:", PHOTO)

conn.commit()
conn.close()
print("Done! User ID 16 password = Aya00**")
