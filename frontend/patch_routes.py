import re

with open('ayadiplom/backend/routes/other_routes.py', 'r', encoding='utf-8') as f:
    text = f.read()

new_endpoint = '''
@users_router.get(\"/{user_id}/cv\")
async def get_user_cv(
    user_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    user_to_check = await db.get(User, user_id)
    if not user_to_check:
        raise HTTPException(status_code=404, detail=\"Not found\")
    
    data = {\"role\": user_to_check.role.value, \"user\": _user_full(user_to_check)}
    sp_result = await db.execute(select(StudentProfile).where(StudentProfile.user_id == user_to_check.id))
    sp = sp_result.scalar_one_or_none()
    if sp:
        data[\"student_profile\"] = {
            \"gpa\": sp.gpa, \"total_credits\": sp.total_credits, \"education_type\": sp.education_type
        }
        grades_r = await db.execute(select(Grade).where(Grade.student_id == sp.id))
        grades = grades_r.scalars().all()
        sids = list({g.subject_id for g in grades})
        subj_map = {}
        if sids:
            sr = await db.execute(select(Subject).where(Subject.id.in_(sids)))
            subj_map = {s.id: s.name for s in sr.scalars().all()}
        from collections import defaultdict
        s_s = defaultdict(list)
        for g in grades: s_s[g.subject_id].append(g.score)
        data[\"subject_averages\"] = [
            {\"subject_name\": subj_map.get(sid, \"—\"), \"average\": round(sum(sc)/len(sc), 1)}
            for sid, sc in s_s.items()
        ]
    return data

@users_router.get(\"/me/dashboard\")
'''

text = text.replace('@users_router.get(\"/me/dashboard\")', new_endpoint)

with open('ayadiplom/backend/routes/other_routes.py', 'w', encoding='utf-8') as f:
    f.write(text)
