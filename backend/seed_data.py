"""
EduAI Platform — Seed Data
Полноценные взаимосвязанные данные для МКТУ (Международный Казахско-Турецкий университет).
Запуск:  cd backend && python seed_data.py
Внимание: скрипт УДАЛЯЕТ старую БД и создаёт новую!
"""
import asyncio
import sys
import os
import io
from pathlib import Path
from datetime import datetime, date, time, timedelta

# Fix console encoding for Windows
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')

# fix imports
sys.path.insert(0, str(Path(__file__).resolve().parent))
os.chdir(Path(__file__).resolve().parent)

import bcrypt as _bcrypt
from passlib.context import CryptContext

if not hasattr(_bcrypt, "__about__"):
    class _BcryptAbout:
        __version__ = getattr(_bcrypt, "__version__", "unknown")

    _bcrypt.__about__ = _BcryptAbout()

pwd = CryptContext(schemes=["bcrypt"], deprecated="auto")

async def seed():
    from database.connection import Base, engine, async_session_maker
    from config.settings import settings
    from models import (
        User, UserRole, VerificationStatus,
        Faculty, Department, Specialization, SubSpecialization, Group,
        StudentProfile, TeacherProfile, Subject, Grade, Schedule,
        Attendance, AttendanceStatus,
        CourseYear, SemesterType, GradeType, DayOfWeek,
        Bonus, StudentBonus, Achievement, StudentAchievement,
        StudentPoints, PointsTransaction, BonusType, BonusStatus,
        AchievementCategory,
        IndividualPlan, PlanStep, AIAnalysis, ExternalCourse,
        PlanStatus, StepStatus, AnalysisType,
        CourseCategory, CoursePlatform,
        Post, PostType,
        Chat, ChatMember, Message, ChatType, MessageType,
    )
    from models.smart_learning import (
        KnowledgeNode, KnowledgeEdge, StudentTopicMastery,
        SpacedRepetitionCard, EarlyWarningAlert,
        StudentLearningProfile, StudentStreak, MicroTask,
        DifficultyProfile, SessionEvent, CognitiveSnapshot, CognitiveState,
    )
    from sqlalchemy import text, select

    # ── Пересоздаём БД ──────────────────────
    print("🗑️  Удаление старых таблиц...")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
    print("✅  Создание таблиц...")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async with async_session_maker() as db:
        # ════════════════════════════════════
        # 1.  ПОЛЬЗОВАТЕЛИ
        # ════════════════════════════════════
        print("👤  Создание пользователей...")
        password_hash = pwd.hash("Admin123!")
        student_hash = pwd.hash("Student123!")
        teacher_hash = pwd.hash("Teacher123!")

        # --- Admin ---
        admin = User(
            iin="990101300001", email="admin@mktu.edu.kz", phone="+77001234567",
            password_hash=password_hash,
            first_name="Алихан", last_name="Нурланов", middle_name="Серікұлы",
            role=UserRole.SUPER_ADMIN,
            verification_status=VerificationStatus.VERIFIED,
            is_active=True, is_online=False,
        )
        # --- IT-специалист ---
        it_spec = User(
            iin="960515300002", email="it@mktu.edu.kz", phone="+77001234568",
            password_hash=password_hash,
            first_name="Дамир", last_name="Кенжебаев", middle_name="Муратович",
            role=UserRole.IT_SPECIALIST,
            verification_status=VerificationStatus.VERIFIED,
            is_active=True,
        )
        # --- Декан ---
        dean = User(
            iin="750820300003", email="dean.it@mktu.edu.kz", phone="+77001234569",
            password_hash=teacher_hash,
            first_name="Марат", last_name="Ахметов", middle_name="Қайратұлы",
            role=UserRole.DEAN,
            verification_status=VerificationStatus.VERIFIED,
            is_active=True,
        )
        # --- Зав. кафедрой ---
        head = User(
            iin="800312300004", email="head.cs@mktu.edu.kz", phone="+77001234570",
            password_hash=teacher_hash,
            first_name="Серик", last_name="Жумабеков", middle_name="Талғатұлы",
            role=UserRole.DEPARTMENT_HEAD,
            verification_status=VerificationStatus.VERIFIED,
            is_active=True,
        )
        # --- Куратор / Преподаватель 1 ---
        teacher1 = User(
            iin="850615300005", email="a.suleimenova@mktu.edu.kz", phone="+77001234571",
            password_hash=teacher_hash,
            first_name="Айгуль", last_name="Сулейменова", middle_name="Бауыржанқызы",
            role=UserRole.CURATOR,
            verification_status=VerificationStatus.VERIFIED,
            is_active=True,
        )
        # --- Преподаватель 2 ---
        teacher2 = User(
            iin="880223300006", email="b.toktar@mktu.edu.kz", phone="+77001234572",
            password_hash=teacher_hash,
            first_name="Бауыржан", last_name="Тоқтар", middle_name="Нұрланұлы",
            role=UserRole.TEACHER,
            verification_status=VerificationStatus.VERIFIED,
            is_active=True,
        )
        # --- Преподаватель 3 ---
        teacher3 = User(
            iin="790410300007", email="k.orazov@mktu.edu.kz", phone="+77001234573",
            password_hash=teacher_hash,
            first_name="Кайрат", last_name="Оразов", middle_name="Ерболатұлы",
            role=UserRole.TEACHER,
            verification_status=VerificationStatus.VERIFIED,
            is_active=True,
        )

        # --- Студенты (ИТ-21-1) ---
        s1 = User(iin="040101500001", email="a.kassymov@stud.mktu.edu.kz",
                   password_hash=student_hash, first_name="Арман", last_name="Касымов",
                   middle_name="Ержанұлы", role=UserRole.STUDENT,
                   verification_status=VerificationStatus.VERIFIED, is_active=True)
        s2 = User(iin="040215500002", email="d.tulegenova@stud.mktu.edu.kz",
                   password_hash=student_hash, first_name="Дана", last_name="Тулегенова",
                   middle_name="Асланқызы", role=UserRole.STUDENT,
                   verification_status=VerificationStatus.VERIFIED, is_active=True)
        s3 = User(iin="040330500003", email="n.bekov@stud.mktu.edu.kz",
                   password_hash=student_hash, first_name="Нурлан", last_name="Беков",
                   middle_name="Дауренұлы", role=UserRole.STUDENT,
                   verification_status=VerificationStatus.VERIFIED, is_active=True)
        s4 = User(iin="040518500004", email="a.zhakupova@stud.mktu.edu.kz",
                   password_hash=student_hash, first_name="Алия", last_name="Жакупова",
                   middle_name="Маратқызы", role=UserRole.STUDENT,
                   verification_status=VerificationStatus.VERIFIED, is_active=True)
        s5 = User(iin="040702500005", email="t.serikov@stud.mktu.edu.kz",
                   password_hash=student_hash, first_name="Тимур", last_name="Серіков",
                   middle_name="Бақытұлы", role=UserRole.STUDENT,
                   verification_status=VerificationStatus.VERIFIED, is_active=True)

        # --- Студенты (ИТ-21-2) ---
        s6 = User(iin="040901500006", email="m.sagat@stud.mktu.edu.kz",
                   password_hash=student_hash, first_name="Мадина", last_name="Сагат",
                   middle_name="Айдосқызы", role=UserRole.STUDENT,
                   verification_status=VerificationStatus.VERIFIED, is_active=True)
        s7 = User(iin="041005500007", email="e.nurlan@stud.mktu.edu.kz",
                   password_hash=student_hash, first_name="Ерасыл", last_name="Нурлан",
                   middle_name="Самат​ұлы", role=UserRole.STUDENT,
                   verification_status=VerificationStatus.VERIFIED, is_active=True)
        s8 = User(iin="041120500008", email="zh.abilkasym@stud.mktu.edu.kz",
                   password_hash=student_hash, first_name="Жанерке", last_name="Абилкасым",
                   middle_name="Қайратқызы", role=UserRole.STUDENT,
                   verification_status=VerificationStatus.VERIFIED, is_active=True)

        # --- Аяулым & Ислам ---
        s_aya = User(iin="050312600001", email="a.berikkyzy@stud.mktu.edu.kz",
                     password_hash=student_hash, first_name="Аяулым", last_name="Беріккызы",
                     middle_name="А", role=UserRole.STUDENT,
                     verification_status=VerificationStatus.VERIFIED, is_active=True, is_online=True)
        s_isl = User(iin="050527600002", email="i.abdulakhadov@stud.mktu.edu.kz",
                     password_hash=student_hash, first_name="Islam", last_name="Abdulakhadov",
                     role=UserRole.STUDENT,
                     verification_status=VerificationStatus.VERIFIED, is_active=True, is_online=False)

        all_users = [admin, it_spec, dean, head, teacher1, teacher2, teacher3,
                     s1, s2, s3, s4, s5, s6, s7, s8, s_aya, s_isl]
        db.add_all(all_users)
        await db.flush()
        print(f"   ✅  {len(all_users)} пользователей создано")

        # ════════════════════════════════════
        # 2.  СТРУКТУРА: Факультет → Кафедра → Специальность → Группа
        # ════════════════════════════════════
        print("🏛️  Создание структуры...")

        faculty = Faculty(
            name="Факультет информационных технологий",
            name_kz="Ақпараттық технологиялар факультеті",
            name_en="Faculty of Information Technologies",
            code="FIT", dean_id=dean.id, is_active=True,
        )
        db.add(faculty)
        await db.flush()

        dept_cs = Department(
            faculty_id=faculty.id,
            name="Кафедра компьютерных наук",
            name_kz="Компьютерлік ғылымдар кафедрасы",
            name_en="Department of Computer Science",
            code="CS", head_id=head.id, is_active=True,
        )
        dept_is = Department(
            faculty_id=faculty.id,
            name="Кафедра информационных систем",
            name_kz="Ақпараттық жүйелер кафедрасы",
            name_en="Department of Information Systems",
            code="IS", is_active=True,
        )
        db.add_all([dept_cs, dept_is])
        await db.flush()

        spec_it = Specialization(
            faculty_id=faculty.id,
            name="Информационные технологии",
            name_kz="Ақпараттық технологиялар",
            name_en="Information Technologies",
            code="6B06101", category="IT",
            description="Подготовка специалистов в области разработки ПО, сетей и кибербезопасности.",
            duration_years=4, is_active=True,
        )
        db.add(spec_it)
        await db.flush()

        sub_spec_se = SubSpecialization(
            specialization_id=spec_it.id,
            name="Программная инженерия",
            name_kz="Бағдарламалық инженерия",
            name_en="Software Engineering",
            code="6B06101-SE", is_active=True,
        )
        sub_spec_net = SubSpecialization(
            specialization_id=spec_it.id,
            name="Сетевые технологии",
            name_kz="Желілік технологиялар",
            name_en="Network Technologies",
            code="6B06101-NET", is_active=True,
        )
        sub_spec_aam = SubSpecialization(
            specialization_id=spec_it.id,
            name="Автоматика и управление",
            name_kz="Автоматика және басқару",
            name_en="Automation and Control",
            code="6B07101-AAM", is_active=True,
        )
        sub_spec_aki = SubSpecialization(
            specialization_id=spec_it.id,
            name="Компьютерная инженерия",
            name_kz="Компьютерлік инженерия",
            name_en="Computer Engineering",
            code="6B06102-AKI", is_active=True,
        )
        db.add_all([sub_spec_se, sub_spec_net, sub_spec_aam, sub_spec_aki])
        await db.flush()

        # Группы
        group1 = Group(
            specialization_id=spec_it.id,
            subspecialization_id=sub_spec_se.id,
            name="ИТ-21-1", course_year=CourseYear.THIRD,
            enrollment_year=2023, curator_id=teacher1.id,
            max_students=25, is_active=True,
        )
        group2 = Group(
            specialization_id=spec_it.id,
            subspecialization_id=sub_spec_net.id,
            name="ИТ-21-2", course_year=CourseYear.THIRD,
            enrollment_year=2023, curator_id=teacher2.id,
            max_students=25, is_active=True,
        )
        group_aazh = Group(
            specialization_id=spec_it.id,
            subspecialization_id=sub_spec_aam.id,
            name="ААЖ-211", course_year=CourseYear.THIRD,
            enrollment_year=2023, curator_id=teacher3.id,
            max_students=25, is_active=True,
        )
        group_aki = Group(
            specialization_id=spec_it.id,
            subspecialization_id=sub_spec_aki.id,
            name="АКИ-211", course_year=CourseYear.THIRD,
            enrollment_year=2023, curator_id=teacher2.id,
            max_students=25, is_active=True,
        )
        db.add_all([group1, group2, group_aazh, group_aki])
        await db.flush()
        print("   ✅  Факультет, кафедры, специальности, группы созданы")

        # ════════════════════════════════════
        # 3.  ПРОФИЛИ ПРЕПОДАВАТЕЛЕЙ
        # ════════════════════════════════════
        print("👨‍🏫  Профили преподавателей...")

        tp1 = TeacherProfile(
            user_id=teacher1.id, department_id=dept_cs.id,
            teacher_id="TCH-001",
            position="senior_lecturer", academic_degree="phd",
            academic_title="Доцент", experience_years=12,
            office="Кб. 305", office_hours="Вт, Чт 14:00-16:00",
        )
        tp2 = TeacherProfile(
            user_id=teacher2.id, department_id=dept_cs.id,
            teacher_id="TCH-002",
            position="lecturer", academic_degree="master",
            experience_years=6,
            office="Кб. 310", office_hours="Пн, Ср 15:00-17:00",
        )
        tp3 = TeacherProfile(
            user_id=teacher3.id, department_id=dept_is.id,
            teacher_id="TCH-003",
            position="associate_professor", academic_degree="phd",
            academic_title="Профессор", experience_years=18,
            office="Кб. 412", office_hours="Ср, Пт 10:00-12:00",
        )
        db.add_all([tp1, tp2, tp3])
        await db.flush()

        # ════════════════════════════════════
        # 4.  ПРОФИЛИ СТУДЕНТОВ
        # ════════════════════════════════════
        print("🎓  Профили студентов...")

        student_objs = [s1, s2, s3, s4, s5, s6, s7, s8]
        student_groups = [group1]*5 + [group2]*3
        student_ids = [f"STD-{2023}{i+1:03d}" for i in range(8)]
        student_gpa = [3.67, 3.82, 2.95, 3.45, 3.10, 3.55, 2.78, 3.90]
        student_types = ["budget","grant","budget","paid","budget","budget","paid","grant"]
        scholarship_statuses = ["standard","increased","none","none","none","standard","none","increased"]

        profiles = []
        for i, (su, grp) in enumerate(zip(student_objs, student_groups)):
            p = StudentProfile(
                user_id=su.id, group_id=grp.id,
                student_id=student_ids[i],
                current_course=CourseYear.THIRD,
                education_type="full_time",
                payment_type=student_types[i],
                gpa=student_gpa[i],
                total_credits=90,
                scholarship_status=scholarship_statuses[i],
                enrollment_date=date(2023, 9, 1),
                expected_graduation_date=date(2027, 6, 30),
                is_active=True,
            )
            profiles.append(p)
        db.add_all(profiles)
        await db.flush()

        # Профили для Аяулым (ААЖ-211) и Ислама (АКИ-211)
        prof_aya = StudentProfile(
            user_id=s_aya.id, group_id=group_aazh.id,
            student_id="STD-20230901",
            current_course=CourseYear.THIRD,
            education_type="full_time",
            payment_type="grant",
            gpa=3.75,
            total_credits=90,
            scholarship_status="standard",
            enrollment_date=date(2023, 9, 1),
            expected_graduation_date=date(2027, 6, 30),
            is_active=True,
        )
        prof_isl = StudentProfile(
            user_id=s_isl.id, group_id=group_aki.id,
            student_id="STD-20230902",
            current_course=CourseYear.THIRD,
            education_type="full_time",
            payment_type="budget",
            gpa=3.50,
            total_credits=90,
            scholarship_status="standard",
            enrollment_date=date(2023, 9, 1),
            expected_graduation_date=date(2027, 6, 30),
            is_active=True,
        )
        db.add_all([prof_aya, prof_isl])
        await db.flush()
        print(f"   ✅  {len(profiles) + 2} профилей студентов")

        # ════════════════════════════════════
        # 5.  ПРЕДМЕТЫ
        # ════════════════════════════════════
        print("📚  Предметы...")

        subj_python = Subject(
            name="Программирование на Python",
            name_kz="Python тілінде бағдарламалау",
            name_en="Python Programming",
            code="CS301", credits=5,
            semester=SemesterType.FALL, course_year=CourseYear.THIRD,
            description="Углублённое программирование на Python: ООП, работа с данными, веб-фреймворки.",
            is_active=True,
        )
        subj_db = Subject(
            name="Базы данных",
            name_kz="Деректер қоры",
            name_en="Databases",
            code="CS302", credits=4,
            semester=SemesterType.FALL, course_year=CourseYear.THIRD,
            description="Реляционные и NoSQL базы данных. SQL, проектирование, оптимизация запросов.",
            is_active=True,
        )
        subj_web = Subject(
            name="Веб-разработка",
            name_kz="Веб-әзірлеу",
            name_en="Web Development",
            code="CS303", credits=5,
            semester=SemesterType.FALL, course_year=CourseYear.THIRD,
            description="Frontend (React), Backend (FastAPI/Django), REST API, деплой.",
            is_active=True,
        )
        subj_algo = Subject(
            name="Алгоритмы и структуры данных",
            name_kz="Алгоритмдер және деректер құрылымдары",
            name_en="Algorithms and Data Structures",
            code="CS304", credits=4,
            semester=SemesterType.FALL, course_year=CourseYear.THIRD,
            description="Сортировки, графы, деревья, динамическое программирование.",
            is_active=True,
        )
        subj_network = Subject(
            name="Компьютерные сети",
            name_kz="Компьютерлік желілер",
            name_en="Computer Networks",
            code="CS305", credits=3,
            semester=SemesterType.FALL, course_year=CourseYear.THIRD,
            description="TCP/IP, маршрутизация, безопасность сетей, Cisco.",
            is_active=True,
        )
        subj_math = Subject(
            name="Дискретная математика",
            name_kz="Дискретті математика",
            name_en="Discrete Mathematics",
            code="MATH301", credits=3,
            semester=SemesterType.FALL, course_year=CourseYear.THIRD,
            description="Логика, комбинаторика, теория графов, автоматы.",
            is_active=True,
        )

        all_subjects = [subj_python, subj_db, subj_web, subj_algo, subj_network, subj_math]
        db.add_all(all_subjects)
        await db.flush()

        # teacher_subjects — Связь преподаватель ↔ предмет
        await db.execute(
            text("INSERT INTO teacher_subjects (teacher_id, subject_id) VALUES (:t, :s)"),
            [
                {"t": tp1.id, "s": subj_python.id},  # Сулейменова → Python
                {"t": tp1.id, "s": subj_web.id},      # Сулейменова → Веб
                {"t": tp2.id, "s": subj_db.id},       # Тоқтар → БД
                {"t": tp2.id, "s": subj_network.id},  # Тоқтар → Сети
                {"t": tp3.id, "s": subj_algo.id},     # Оразов → Алгоритмы
                {"t": tp3.id, "s": subj_math.id},     # Оразов → Дискретка
            ]
        )

        # group_subjects
        for subj in all_subjects:
            for grp in [group1, group2]:
                await db.execute(
                    text("INSERT INTO group_subjects (group_id, subject_id) VALUES (:g, :s)"),
                    {"g": grp.id, "s": subj.id}
                )
        print(f"   ✅  {len(all_subjects)} предметов, связи с преподавателями и группами")

        # ════════════════════════════════════
        # 6.  РАСПИСАНИЕ (осенний семестр 2025-2026)
        # ════════════════════════════════════
        print("📅  Расписание...")

        # Use relative dates: semester from 6 months ago to today
        today = date.today()
        valid_from = today - timedelta(days=180)
        valid_until = today

        schedule_data = [
            # group, subject, teacher_profile, day, start, end, room, type
            # --- ИТ-21-1 ---
            (group1, subj_python, tp1, DayOfWeek.MONDAY, time(8,30), time(10,0), "Кб. 201", "lecture"),
            (group1, subj_python, tp1, DayOfWeek.WEDNESDAY, time(10,10), time(11,40), "Лаб. 105", "lab"),
            (group1, subj_db, tp2, DayOfWeek.MONDAY, time(10,10), time(11,40), "Кб. 202", "lecture"),
            (group1, subj_db, tp2, DayOfWeek.THURSDAY, time(8,30), time(10,0), "Лаб. 106", "lab"),
            (group1, subj_web, tp1, DayOfWeek.TUESDAY, time(8,30), time(10,0), "Кб. 201", "lecture"),
            (group1, subj_web, tp1, DayOfWeek.FRIDAY, time(10,10), time(11,40), "Лаб. 105", "lab"),
            (group1, subj_algo, tp3, DayOfWeek.TUESDAY, time(10,10), time(11,40), "Кб. 301", "lecture"),
            (group1, subj_algo, tp3, DayOfWeek.THURSDAY, time(10,10), time(11,40), "Кб. 301", "seminar"),
            (group1, subj_network, tp2, DayOfWeek.WEDNESDAY, time(8,30), time(10,0), "Кб. 203", "lecture"),
            (group1, subj_math, tp3, DayOfWeek.FRIDAY, time(8,30), time(10,0), "Кб. 302", "lecture"),
            # --- ИТ-21-2 ---
            (group2, subj_python, tp1, DayOfWeek.TUESDAY, time(13,0), time(14,30), "Кб. 201", "lecture"),
            (group2, subj_python, tp1, DayOfWeek.THURSDAY, time(13,0), time(14,30), "Лаб. 105", "lab"),
            (group2, subj_db, tp2, DayOfWeek.MONDAY, time(13,0), time(14,30), "Кб. 202", "lecture"),
            (group2, subj_db, tp2, DayOfWeek.WEDNESDAY, time(13,0), time(14,30), "Лаб. 106", "lab"),
            (group2, subj_web, tp1, DayOfWeek.FRIDAY, time(13,0), time(14,30), "Кб. 201", "lecture"),
            (group2, subj_algo, tp3, DayOfWeek.MONDAY, time(14,40), time(16,10), "Кб. 301", "lecture"),
            (group2, subj_network, tp2, DayOfWeek.THURSDAY, time(14,40), time(16,10), "Кб. 203", "lecture"),
            (group2, subj_math, tp3, DayOfWeek.WEDNESDAY, time(14,40), time(16,10), "Кб. 302", "lecture"),
            # --- ААЖ-211 ---
            (group_aazh, subj_python, tp1, DayOfWeek.MONDAY, time(8,30), time(10,0), "Кб. 204", "lecture"),
            (group_aazh, subj_python, tp1, DayOfWeek.WEDNESDAY, time(10,10), time(11,40), "Лаб. 107", "lab"),
            (group_aazh, subj_algo, tp3, DayOfWeek.TUESDAY, time(8,30), time(10,0), "Кб. 303", "lecture"),
            (group_aazh, subj_math, tp3, DayOfWeek.THURSDAY, time(8,30), time(10,0), "Кб. 303", "lecture"),
            (group_aazh, subj_db, tp2, DayOfWeek.FRIDAY, time(10,10), time(11,40), "Кб. 205", "lecture"),
            # --- АКИ-211 ---
            (group_aki, subj_python, tp1, DayOfWeek.TUESDAY, time(10,10), time(11,40), "Кб. 204", "lecture"),
            (group_aki, subj_python, tp1, DayOfWeek.THURSDAY, time(10,10), time(11,40), "Лаб. 107", "lab"),
            (group_aki, subj_algo, tp3, DayOfWeek.MONDAY, time(10,10), time(11,40), "Кб. 303", "lecture"),
            (group_aki, subj_web, tp1, DayOfWeek.WEDNESDAY, time(8,30), time(10,0), "Лаб. 107", "lab"),
            (group_aki, subj_network, tp2, DayOfWeek.FRIDAY, time(8,30), time(10,0), "Кб. 206", "lecture"),
        ]

        for grp, subj, tp, day, st, et, room, lt in schedule_data:
            db.add(Schedule(
                group_id=grp.id, subject_id=subj.id, teacher_id=tp.id,
                day_of_week=day, start_time=st, end_time=et,
                room=room, lesson_type=lt,
                valid_from=valid_from, valid_until=valid_until,
                is_active=True,
            ))
        await db.flush()
        print(f"   ✅  {len(schedule_data)} записей расписания")

        # ════════════════════════════════════
        # 7.  ОЦЕНКИ  (осенний семестр 2025-2026)
        # ════════════════════════════════════
        print("📝  Оценки...")

        grade_count = 0
        # Для каждого студента — оценки по каждому предмету от ведущего преподавателя
        subject_teacher_map = {
            subj_python.id: tp1.id,
            subj_web.id:    tp1.id,
            subj_db.id:     tp2.id,
            subj_network.id: tp2.id,
            subj_algo.id:   tp3.id,
            subj_math.id:   tp3.id,
        }

        import random
        random.seed(42)  # Воспроизводимые данные

        for sp in profiles + [prof_aya, prof_isl]:
            for subj in all_subjects:
                tid = subject_teacher_map[subj.id]
                base_score = sp.gpa * 20 + random.uniform(-8, 8)

                # Homework 1
                db.add(Grade(
                    student_id=sp.id, subject_id=subj.id, teacher_id=tid,
                    grade_type=GradeType.HOMEWORK, score=round(min(100, max(40, base_score + random.uniform(-5, 5)))),
                    max_score=100, weight=0.1, comment="ДЗ-1",
                    graded_at=datetime.now() - timedelta(days=150), academic_year="2025-2026",
                    semester=SemesterType.FALL,
                ))
                # Homework 2
                db.add(Grade(
                    student_id=sp.id, subject_id=subj.id, teacher_id=tid,
                    grade_type=GradeType.HOMEWORK, score=round(min(100, max(35, base_score + random.uniform(-8, 10)))),
                    max_score=100, weight=0.1, comment="ДЗ-2",
                    graded_at=datetime.now() - timedelta(days=120), academic_year="2025-2026",
                    semester=SemesterType.FALL,
                ))
                # Classwork
                db.add(Grade(
                    student_id=sp.id, subject_id=subj.id, teacher_id=tid,
                    grade_type=GradeType.CLASSWORK, score=round(min(100, max(50, base_score + random.uniform(-3, 7)))),
                    max_score=100, weight=0.15,
                    graded_at=datetime.now() - timedelta(days=90), academic_year="2025-2026",
                    semester=SemesterType.FALL,
                ))
                # Midterm
                db.add(Grade(
                    student_id=sp.id, subject_id=subj.id, teacher_id=tid,
                    grade_type=GradeType.MIDTERM, score=round(min(100, max(30, base_score + random.uniform(-10, 5)))),
                    max_score=100, weight=0.25, comment="Промежуточный экзамен",
                    graded_at=datetime.now() - timedelta(days=30), academic_year="2025-2026",
                    semester=SemesterType.FALL,
                ))
                # Test
                db.add(Grade(
                    student_id=sp.id, subject_id=subj.id, teacher_id=tid,
                    grade_type=GradeType.TEST, score=round(min(100, max(25, base_score + random.uniform(-12, 8)))),
                    max_score=100, weight=0.15,
                    graded_at=datetime.now() - timedelta(days=7), academic_year="2025-2026",
                    semester=SemesterType.FALL,
                ))
                grade_count += 5

        await db.flush()
        print(f"   ✅  {grade_count} оценок")

        # ════════════════════════════════════
        # 8.  БОНУСЫ И ГЕЙМИФИКАЦИЯ
        # ════════════════════════════════════
        print("🏆  Бонусы и достижения...")

        bonus1 = Bonus(
            name="Приглашение на IT-конференцию",
            description="Бесплатное участие в ежегодной IT-конференции МКТУ для лучших студентов.",
            bonus_type=BonusType.CONFERENCE,
            requirements={"min_gpa": 3.5}, reward_value="Бесплатный билет",
            points=500, max_claims=20, is_active=True,
        )
        bonus2 = Bonus(
            name="Скидка 30% на курсы Stepik",
            description="Промокод на скидку 30% для любого платного курса на Stepik.",
            bonus_type=BonusType.COURSE_DISCOUNT,
            requirements={"min_points": 300}, reward_value="Промокод 30%",
            points=300, is_active=True,
        )
        bonus3 = Bonus(
            name="Стажировка в KaspiBank",
            description="Гарантированное собеседование на IT-стажировку в KaspiBank.",
            bonus_type=BonusType.INTERNSHIP,
            requirements={"min_gpa": 3.7, "min_courses_completed": 2}, reward_value="Собеседование",
            points=1000, max_claims=5, is_active=True,
        )
        db.add_all([bonus1, bonus2, bonus3])
        await db.flush()

        # Достижения
        ach1 = Achievement(
            name="Отличник", description="GPA выше 3.5 в течение семестра",
            category=AchievementCategory.ACADEMIC,
            requirements={"type": "gpa", "value": 3.5}, points=200,
            rarity="rare", badge_color="#10B981",
        )
        ach2 = Achievement(
            name="Первый код", description="Сдать первое домашнее задание",
            category=AchievementCategory.ACADEMIC,
            requirements={"type": "homework_count", "value": 1}, points=50,
            rarity="common", badge_color="#3B82F6",
        )
        ach3 = Achievement(
            name="7-дневная серия", description="Заходить на платформу 7 дней подряд",
            category=AchievementCategory.ATTENDANCE,
            requirements={"type": "streak", "value": 7}, points=100,
            rarity="common", badge_color="#F59E0B",
        )
        ach4 = Achievement(
            name="AI Explorer", description="Воспользоваться AI ассистентом 10 раз",
            category=AchievementCategory.ACTIVITY,
            requirements={"type": "ai_usage", "value": 10}, points=150,
            rarity="rare", badge_color="#8B5CF6",
        )
        db.add_all([ach1, ach2, ach3, ach4])
        await db.flush()

        # Student Points + Transactions + Achievements
        for i, sp in enumerate(profiles):
            pts = StudentPoints(
                student_id=sp.id,
                total_points=200 + i * 80,
                spent_points=50 * (i % 3),
                available_points=200 + i * 80 - 50 * (i % 3),
                level=1 + i // 3,
                xp_to_next_level=100,
                current_xp=30 + i * 15,
                daily_streak=i + 1,
                best_streak=max(i + 1, 5),
                last_activity_date=datetime.utcnow(),
            )
            db.add(pts)

            # Все студенты получили "Первый код"
            db.add(StudentAchievement(student_id=sp.id, achievement_id=ach2.id))
            # Отличники получают "Отличник"
            if sp.gpa >= 3.5:
                db.add(StudentAchievement(student_id=sp.id, achievement_id=ach1.id))
            # Первые 3 студента получают streak
            if i < 3:
                db.add(StudentAchievement(student_id=sp.id, achievement_id=ach3.id))

            # Транзакции
            db.add(PointsTransaction(
                student_id=sp.id, amount=100, reason="Регистрация на платформе",
                transaction_type="bonus",
            ))
            db.add(PointsTransaction(
                student_id=sp.id, amount=50, reason="Первое ДЗ сдано",
                transaction_type="achievement", related_object_type="achievement", related_object_id=ach2.id,
            ))

        # Дана Тулегенова (GPA 3.82) получает бонус конференции
        db.add(StudentBonus(
            student_id=profiles[1].id, bonus_id=bonus1.id,
            status=BonusStatus.CLAIMED, bonus_code="CONF-2025-DANA",
        ))
        await db.flush()
        print("   ✅  Бонусы, достижения, очки")

        # ════════════════════════════════════
        # 9.  AI ANALYSES
        # ════════════════════════════════════
        print("🤖  AI Анализы...")

        for sp in profiles[:3]:
            db.add(AIAnalysis(
                student_id=sp.id,
                analysis_type=AnalysisType.PERFORMANCE,
                result_data={
                    "overall_rating": "хорошо" if sp.gpa >= 3.5 else "удовлетворительно",
                    "gpa_trend": "растет" if sp.gpa >= 3.5 else "стабильно",
                    "strengths": ["Хорошие результаты по ДЗ", "Активное посещение"],
                    "weaknesses": ["Слабые результаты по контрольным"] if sp.gpa < 3.5 else [],
                    "recommendations": ["Повторить алгоритмы", "Практиковать SQL запросы"],
                },
                summary="Студент показывает " + ("хорошие" if sp.gpa >= 3.5 else "удовлетворительные") + " результаты. Рекомендуется усилить подготовку по контрольным работам.",
                recommendations="Повторить алгоритмы, практиковать SQL запросы, посещать консультации",
                ai_model="llama-3.3-70b-versatile",
            ))

        await db.flush()
        print("   ✅  AI Анализы для первых 3 студентов")

        # ════════════════════════════════════
        # 10. ВНЕШНИЕ КУРСЫ
        # ════════════════════════════════════
        print("🌐  Внешние курсы...")

        courses = [
            ExternalCourse(
                title="Python для продвинутых", description="Генераторы, декораторы, asyncio, тестирование",
                platform=CoursePlatform.STEPIK, category=CourseCategory.PROGRAMMING,
                url="https://stepik.org/course/68343", level="intermediate",
                duration_hours=40, rating=4.8, is_free=True, language="ru",
            ),
            ExternalCourse(
                title="SQL и базы данных", description="От основ до оптимизации сложных запросов",
                platform=CoursePlatform.COURSERA, category=CourseCategory.DATA_SCIENCE,
                url="https://coursera.org/learn/sql", level="beginner",
                duration_hours=30, rating=4.6, is_free=False, language="en",
            ),
            ExternalCourse(
                title="React: полный курс", description="Хуки, SSR, Next.js, деплой",
                platform=CoursePlatform.UDEMY, category=CourseCategory.PROGRAMMING,
                url="https://udemy.com/course/react-complete", level="intermediate",
                duration_hours=50, rating=4.7, is_free=False, language="ru",
            ),
            ExternalCourse(
                title="Алгоритмы от Яндекса", description="Подготовка к собеседованиям: сортировки, графы, DP",
                platform=CoursePlatform.STEPIK, category=CourseCategory.PROGRAMMING,
                url="https://stepik.org/course/algo-yandex", level="advanced",
                duration_hours=60, rating=4.9, is_free=True, language="ru",
            ),
        ]
        db.add_all(courses)
        await db.flush()
        print(f"   ✅  {len(courses)} внешних курсов")

        # ════════════════════════════════════
        # 11. ПОСТЫ (Новости)
        # ════════════════════════════════════
        print("📰  Посты...")

        db.add(Post(
            author_id=admin.id,
            title="Добро пожаловать на EduAI Platform!",
            content="Уважаемые студенты и преподаватели! Платформа EduAI теперь доступна. Используйте AI-ассистента для анализа успеваемости и создания индивидуальных планов обучения.",
            post_type=PostType.ANNOUNCEMENT,
            is_published=True, is_pinned=True,
        ))
        db.add(Post(
            author_id=teacher1.id,
            title="Расписание консультаций по Python обновлено",
            content="Консультации по Python проводятся каждый вторник и четверг с 14:00 до 16:00 в кабинете 305. Приносите ноутбуки!",
            post_type=PostType.NEWS,
            is_published=True,
        ))
        db.add(Post(
            author_id=dean.id,
            title="Регистрация на IT-конференцию МКТУ 2025",
            content="Открыта регистрация на ежегодную IT-конференцию факультета. Студенты с GPA выше 3.5 могут получить бонусный билет через систему бонусов.",
            post_type=PostType.EVENT,
            is_published=True,
        ))
        await db.flush()
        print("   ✅  Посты/новости")

        # ════════════════════════════════════
        # 12. INDIVIDUAL PLAN (один для демонстрации)
        # ════════════════════════════════════
        print("📋  Индивидуальный план...")

        # Для студента Нурлан Беков (GPA 2.95 — нужна поддержка)
        plan = IndividualPlan(
            student_id=profiles[2].id,  # Нурлан Беков
            title="План улучшения успеваемости — Нурлан Беков",
            description="Индивидуальный план, созданный AI на основе анализа оценок и посещаемости.",
            target_score=3.3,
            status=PlanStatus.ACTIVE,
            progress=33.0,
            start_date=date(2025, 10, 1),
            end_date=date(2026, 1, 31),
            is_ai_generated=True,
            ai_analysis_data={"current_gpa": 2.95, "target_gpa": 3.3, "weak_subjects": ["Алгоритмы", "Веб-разработка"]},
        )
        db.add(plan)
        await db.flush()

        steps = [
            PlanStep(
                plan_id=plan.id, order=1,
                title="Повторить основы SQL",
                description="Пройти первые 5 глав курса 'SQL и базы данных' на Coursera.",
                action_type="study", duration_minutes=120,
                resource_url="https://coursera.org/learn/sql",
                status=StepStatus.COMPLETED,
                completed_at=datetime(2025, 10, 20),
            ),
            PlanStep(
                plan_id=plan.id, order=2,
                title="Практика алгоритмов",
                description="Решить 15 задач на LeetCode (easy/medium) по теме массивов и строк.",
                action_type="practice", duration_minutes=180,
                resource_url="https://leetcode.com/problemset/",
                status=StepStatus.IN_PROGRESS,
            ),
            PlanStep(
                plan_id=plan.id, order=3,
                title="Доработать проект по веб-разработке",
                description="Добавить авторизацию и REST API в проект на FastAPI.",
                action_type="project", duration_minutes=240,
                status=StepStatus.NOT_STARTED,
            ),
        ]
        db.add_all(steps)
        await db.flush()
        print("   ✅  Индивидуальный план с шагами")

        # ════════════════════════════════════
        # 13. ПОСЕЩАЕМОСТЬ (осенний семестр 2025)
        # ════════════════════════════════════
        print("📋  Посещаемость...")

        from datetime import timedelta as td

        # Build map: schedule_id → list of students in that group
        group_students_map = {
            group1.id: [p for p in profiles if p.group_id == group1.id],
            group2.id: [p for p in profiles if p.group_id == group2.id],
            group_aazh.id: [prof_aya],
            group_aki.id: [prof_isl],
        }

        # Day of week mapping: DayOfWeek enum value → Python weekday() (Mon=0)
        dow_to_weekday = {
            1: 0,  # MONDAY
            2: 1,  # TUESDAY
            3: 2,  # WEDNESDAY
            4: 3,  # THURSDAY
            5: 4,  # FRIDAY
            6: 5,  # SATURDAY
        }

        # Attendance probability per student (based on GPA — better students attend more)
        # gpa_list = [3.67, 3.82, 2.95, 3.45, 3.10, 3.55, 2.78, 3.90]
        attendance_rates = {
            profiles[0].id: 0.92,  # Арман 3.67
            profiles[1].id: 0.96,  # Дана 3.82
            profiles[2].id: 0.78,  # Нурлан 2.95
            profiles[3].id: 0.88,  # Алия 3.45
            profiles[4].id: 0.82,  # Тимур 3.10
            profiles[5].id: 0.90,  # Мадина 3.55
            profiles[6].id: 0.75,  # Ерасыл 2.78
            profiles[7].id: 0.95,  # Жанерке 3.90
            prof_aya.id: 0.94,     # Аяулым 3.75
            prof_isl.id: 0.88,     # Ислам 3.50
        }

        attendance_count = 0
        # Load all schedule records we created
        sched_result = await db.execute(select(Schedule).where(Schedule.is_active == True))
        all_schedules = sched_result.scalars().all()

        for sched in all_schedules:
            target_weekday = dow_to_weekday.get(sched.day_of_week.value)
            if target_weekday is None:
                continue

            students_in_group = group_students_map.get(sched.group_id, [])
            if not students_in_group:
                continue

            # Generate all dates for this weekday in the semester
            current = valid_from
            while current <= valid_until:
                if current.weekday() == target_weekday:
                    for sp in students_in_group:
                        rate = attendance_rates.get(sp.id, 0.85)
                        rand_val = random.random()
                        if rand_val < rate:
                            status = AttendanceStatus.PRESENT
                        elif rand_val < rate + 0.05:
                            status = AttendanceStatus.LATE
                        elif rand_val < rate + 0.08:
                            status = AttendanceStatus.EXCUSED
                        else:
                            status = AttendanceStatus.ABSENT

                        db.add(Attendance(
                            student_id=sp.id,
                            schedule_id=sched.id,
                            date=current,
                            status=status,
                            marked_by=teacher1.id,
                        ))
                        attendance_count += 1
                current += td(days=1)

        await db.flush()
        print(f"   ✅  {attendance_count} записей посещаемости")

        # ════════════════════════════════════
        # 14. Начальные чаты
        # ════════════════════════════════════
        print(">>> Раздел 14: Начальные чаты...")
        # Группа ИС-22-1: куратор (teacher_users[2]) + все студенты group1_profiles
        group_chat = Chat(
            name="Группа ИС-22-1 (общий)",
            chat_type=ChatType.GROUP,
            created_by_id=teacher1.id,
            last_message_at=datetime.utcnow(),
            is_active=True,
        )
        db.add(group_chat)
        await db.flush()
        # Добавляем куратора как admin
        db.add(ChatMember(chat_id=group_chat.id, user_id=teacher1.id, role="admin"))
        # Добавляем студентов первой группы
        first_group_students = profiles[:5]  # students in group1
        for sp in first_group_students:
            db.add(ChatMember(chat_id=group_chat.id, user_id=sp.user_id, role="member"))
        # Начальные сообщения
        seed_messages = [
            (teacher1.id, "Добро пожаловать в чат группы ИС-22-1! Все вопросы сюда."),
            (s1.id, "Спасибо! Когда первая пара?"),
            (teacher1.id, "Расписание уже загружено в раздел 'Расписание'."),
            (s2.id, "А домашнее задание по Python уже выложили?"),
            (teacher1.id, "Да, проверьте раздел Оценки → ДЗ-1"),
            (s3.id, "Где можно посмотреть баллы за контрольную?"),
            (s4.id, "В разделе Оценки всё есть"),
            (teacher1.id, "Результаты промежуточного рубежа будут на следующей неделе"),
            (s1.id, "Когда дедлайн по второму ДЗ?"),
            (teacher1.id, "15 октября. Не забудьте про формат оформления."),
            (s5.id, "Можно ли пересдать контрольную по базам данных?"),
            (teacher1.id, "Пересдача будет 20 ноября. Записывайтесь через деканат."),
            (s2.id, "По веб-разработке будет лабораторная в пятницу?"),
            (s3.id, "Да, она обязательная. Принесите ноутбуки."),
            (teacher1.id, "Напоминаю: завтра занятие по дискретной математике в аудитории 305."),
            (s1.id, "Будет ли доп занятие перед экзаменом?"),
            (teacher1.id, "Планируем провести консультацию 10 декабря."),
            (s4.id, "Спасибо за информацию!"),
        ]
        for i, (sender_id, content) in enumerate(seed_messages):
            db.add(Message(
                chat_id=group_chat.id,
                sender_id=sender_id,
                content=content,
                message_type=MessageType.TEXT,
                created_at=datetime.utcnow() - timedelta(hours=len(seed_messages) - i),
            ))

        # --- Дополнительные чаты ---
        # Личный чат студент ↔ преподаватель
        private_chat1 = Chat(
            name=None,
            chat_type=ChatType.PRIVATE,
            created_by_id=s1.id,
            last_message_at=datetime.utcnow(),
            is_active=True,
        )
        db.add(private_chat1)
        await db.flush()
        db.add(ChatMember(chat_id=private_chat1.id, user_id=s1.id, role="member"))
        db.add(ChatMember(chat_id=private_chat1.id, user_id=teacher1.id, role="member"))
        pm_messages = [
            (s1.id, "Здравствуйте! У меня вопрос по ДЗ-2 по Python."),
            (teacher1.id, "Добрый день! Задавайте."),
            (s1.id, "В задании написано реализовать сортировку, но не указан алгоритм. Любой подойдёт?"),
            (teacher1.id, "Да, можете использовать любой алгоритм. Главное — объяснить его сложность в комментариях."),
            (s1.id, "Понял, спасибо большое!"),
            (teacher1.id, "Удачи с заданием!"),
        ]
        for i, (sid, txt) in enumerate(pm_messages):
            db.add(Message(chat_id=private_chat1.id, sender_id=sid, content=txt,
                           message_type=MessageType.TEXT,
                           created_at=datetime.utcnow() - timedelta(hours=10 - i)))

        # Чат преподавателей
        teacher_chat = Chat(
            name="Преподаватели — координация",
            chat_type=ChatType.GROUP,
            created_by_id=teacher1.id,
            last_message_at=datetime.utcnow(),
            is_active=True,
        )
        db.add(teacher_chat)
        await db.flush()
        db.add(ChatMember(chat_id=teacher_chat.id, user_id=teacher1.id, role="admin"))
        db.add(ChatMember(chat_id=teacher_chat.id, user_id=teacher2.id, role="member"))
        db.add(ChatMember(chat_id=teacher_chat.id, user_id=teacher3.id, role="member"))
        db.add(ChatMember(chat_id=teacher_chat.id, user_id=admin.id, role="member"))
        tc_messages = [
            (teacher1.id, "Коллеги, напоминаю о совещании в пятницу в 14:00."),
            (teacher2.id, "Принято! Повестка та же — итоги семестра?"),
            (teacher1.id, "Да, и распределение нагрузки на следующий семестр."),
            (teacher3.id, "Я подготовлю данные по успеваемости своих групп."),
            (admin.id, "Подключу статистику из системы к совещанию."),
            (teacher2.id, "Отлично. Давайте также обсудим посещаемость."),
            (teacher1.id, "Хорошо, добавлю в повестку."),
        ]
        for i, (sid, txt) in enumerate(tc_messages):
            db.add(Message(chat_id=teacher_chat.id, sender_id=sid, content=txt,
                           message_type=MessageType.TEXT,
                           created_at=datetime.utcnow() - timedelta(hours=20 - i)))

        # Групповой чат второй группы
        group_chat2 = Chat(
            name="Группа ИТ-21-2 (общий)",
            chat_type=ChatType.GROUP,
            created_by_id=teacher2.id,
            last_message_at=datetime.utcnow(),
            is_active=True,
        )
        db.add(group_chat2)
        await db.flush()
        db.add(ChatMember(chat_id=group_chat2.id, user_id=teacher2.id, role="admin"))
        for sp in profiles[5:8]:
            db.add(ChatMember(chat_id=group_chat2.id, user_id=sp.user_id, role="member"))
        g2_messages = [
            (teacher2.id, "Всем привет! Это общий чат группы ИТ-21-2."),
            (s6.id, "Здравствуйте! Когда зачётная неделя?"),
            (teacher2.id, "С 15 по 20 декабря. Готовьтесь!"),
            (s7.id, "А по компьютерным сетям будет пересдача?"),
            (teacher2.id, "Да, после зачётной недели. Дату сообщу позже."),
            (s8.id, "Спасибо за информацию!"),
        ]
        for i, (sid, txt) in enumerate(g2_messages):
            db.add(Message(chat_id=group_chat2.id, sender_id=sid, content=txt,
                           message_type=MessageType.TEXT,
                           created_at=datetime.utcnow() - timedelta(hours=15 - i)))

        # Личный чат Аяулым ↔ Ислам
        private_aya_isl = Chat(
            name=None,
            chat_type=ChatType.PRIVATE,
            created_by_id=s_aya.id,
            last_message_at=datetime.utcnow(),
            is_active=True,
        )
        db.add(private_aya_isl)
        await db.flush()
        db.add(ChatMember(chat_id=private_aya_isl.id, user_id=s_aya.id, role="member"))
        db.add(ChatMember(chat_id=private_aya_isl.id, user_id=s_isl.id, role="member"))
        aya_isl_messages = [
            (s_aya.id, "Привет! Ты уже готовился к промежутке по алгоритмам?"),
            (s_isl.id, "Привет! Ещё нет, только начал. А ты?"),
            (s_aya.id, "Я сделала конспект по сортировкам, могу поделиться"),
            (s_isl.id, "Было бы здорово, спасибо! У тебя хорошо получается структурировать материал"),
            (s_aya.id, "Скину в общий чат группы. Кстати, ты смотрел лекцию по графам?"),
            (s_isl.id, "Да, BFS/DFS понятно, но с динамическим программированием туго"),
            (s_aya.id, "Там есть хорошая задача на Leetcode — Climbing Stairs. Начни с неё"),
            (s_isl.id, "Ок, попробую! Когда в библиотеку идёшь? Может вместе поучимся?"),
            (s_aya.id, "В четверг после 2-й пары, давай встретимся у 3 корпуса"),
            (s_isl.id, "Договорились! Удачи на завтрашней лабе"),
            (s_aya.id, "И тебе! До четверга 👋"),
        ]
        for i, (sid, txt) in enumerate(aya_isl_messages):
            db.add(Message(chat_id=private_aya_isl.id, sender_id=sid, content=txt,
                           message_type=MessageType.TEXT,
                           created_at=datetime.utcnow() - timedelta(hours=48 - i * 2)))

        await db.flush()
        print(f"   ✅  5 чатов создано, {len(seed_messages) + len(pm_messages) + len(tc_messages) + len(g2_messages) + len(aya_isl_messages)} сообщений")

        # ════════════════════════════════════
        # 15. SMART LEARNING: Граф знаний, карточки, стрики и т.д.
        # ════════════════════════════════════
        print("🧠  Smart Learning данные...")

        # --- 15.1  Knowledge Graph (15 тем) ---
        kn_topics = [
            # title, description, difficulty, hours, category, subject, x%, y%
            ("Переменные и типы", "Основы: int, float, str, bool", 1, 1.5, "Основы", subj_python.id, 10, 10),
            ("Условия if/else", "Ветвления, тернарный оператор", 2, 2.0, "Основы", subj_python.id, 30, 10),
            ("Циклы for/while", "Итерации, break, continue", 3, 2.5, "Основы", subj_python.id, 50, 10),
            ("Функции", "def, return, *args, **kwargs", 3, 3.0, "Основы", subj_python.id, 70, 10),
            ("Списки и кортежи", "list, tuple, slicing, comprehension", 4, 3.0, "Структуры", subj_python.id, 10, 38),
            ("Словари и множества", "dict, set, хеширование", 4, 2.5, "Структуры", subj_python.id, 30, 38),
            ("ООП: Классы", "class, __init__, self, инкапсуляция", 5, 5.0, "ООП", subj_python.id, 50, 38),
            ("ООП: Наследование", "super(), полиморфизм, MRO", 6, 4.0, "ООП", subj_python.id, 70, 38),
            ("Сортировки", "Bubble, Quick, Merge sort", 6, 5.0, "Алгоритмы", subj_algo.id, 10, 65),
            ("Поиск", "Линейный, бинарный поиск", 5, 3.0, "Алгоритмы", subj_algo.id, 30, 65),
            ("Рекурсия", "Факториал, Фибоначчи, рекурсивные структуры", 7, 4.0, "Алгоритмы", subj_algo.id, 50, 65),
            ("SQL Основы", "SELECT, INSERT, UPDATE, DELETE, JOIN", 4, 5.0, "Базы данных", subj_db.id, 70, 65),
            ("Графы и деревья", "BFS, DFS, бинарное дерево", 8, 6.0, "Структуры", subj_algo.id, 10, 90),
            ("HTML/CSS/JS", "Вёрстка, DOM, события", 3, 6.0, "Веб", subj_web.id, 30, 90),
            ("REST API", "HTTP, JSON, FastAPI endpoints", 6, 5.0, "Веб", subj_web.id, 50, 90),
        ]

        kn_nodes = []
        for title, desc, diff, hrs, cat, sid, xp, yp in kn_topics:
            n = KnowledgeNode(
                title=title, description=desc, difficulty_level=diff,
                estimated_hours=hrs, category=cat, subject_id=sid,
                x_pos=xp, y_pos=yp, is_active=True,
            )
            db.add(n)
            kn_nodes.append(n)
        await db.flush()

        # Зависимости (from_idx → to_idx)
        kn_deps = [
            (0, 1), (0, 2), (1, 3), (2, 3), (2, 4),
            (3, 6), (4, 5), (6, 7), (4, 8), (4, 9),
            (3, 10), (0, 11), (4, 12), (0, 13), (3, 14), (13, 14),
        ]
        for fi, ti in kn_deps:
            db.add(KnowledgeEdge(
                from_node_id=kn_nodes[fi].id, to_node_id=kn_nodes[ti].id,
                edge_type="prerequisite", weight=1.0,
            ))
        await db.flush()

        # --- 15.2  Student Topic Mastery (для каждого студента) ---
        mastery_base = [
            # indices: по student_gpa - лучше GPA → выше mastery
            [90, 85, 80, 75, 70, 65, 55, 50, 45, 60, 40, 70, 35, 65, 50],  # s1 GPA 3.67
            [95, 92, 88, 82, 78, 75, 65, 60, 55, 72, 50, 80, 42, 75, 62],  # s2 GPA 3.82
            [60, 55, 50, 45, 40, 35, 25, 20, 30, 40, 15, 45, 10, 35, 25],  # s3 GPA 2.95
            [80, 78, 72, 68, 62, 58, 48, 42, 40, 55, 32, 65, 28, 58, 45],  # s4 GPA 3.45
            [72, 68, 60, 55, 50, 48, 38, 32, 35, 48, 22, 55, 18, 48, 38],  # s5 GPA 3.10
            [85, 82, 75, 70, 65, 60, 52, 48, 42, 58, 38, 68, 32, 62, 48],  # s6 GPA 3.55
            [55, 50, 42, 38, 35, 30, 20, 15, 25, 35, 12, 40, 8, 30, 20],   # s7 GPA 2.78
            [97, 95, 90, 85, 82, 78, 70, 65, 60, 75, 55, 82, 48, 78, 65],  # s8 GPA 3.90
        ]

        for si, sp in enumerate(profiles):
            for ni, node in enumerate(kn_nodes):
                ml = min(100, max(0, mastery_base[si][ni] + random.uniform(-5, 5)))
                correct = int(ml / 100 * 20)
                total = 20
                db.add(StudentTopicMastery(
                    user_id=sp.user_id, node_id=node.id,
                    mastery_level=round(ml, 1),
                    times_reviewed=random.randint(2, 15),
                    last_reviewed_at=datetime.utcnow() - timedelta(days=random.randint(0, 14)),
                    correct_answers=correct, total_attempts=total,
                    avg_response_time_s=round(random.uniform(8, 45), 1),
                ))
        await db.flush()
        print(f"   ✅  {len(kn_nodes)} тем графа знаний, {len(kn_deps)} зависимостей, {len(profiles)*len(kn_nodes)} mastery записей")

        # --- 15.3  Spaced Repetition Cards (по 8-12 карточек для каждого студента) ---
        cards_data = [
            ("Что вернёт type(3.14)?", "<class 'float'>", 0),
            ("Разница между list и tuple?", "list — изменяемый, tuple — неизменяемый", 4),
            ("Что делает __init__?", "Конструктор класса, вызывается при создании объекта", 6),
            ("Сложность бинарного поиска?", "O(log n)", 9),
            ("Что такое JOIN в SQL?", "Объединение таблиц по условию связи", 11),
            ("HTTP метод для создания ресурса?", "POST", 14),
            ("Что такое рекурсия?", "Функция, вызывающая саму себя с базовым случаем", 10),
            ("Что делает super()?", "Вызывает метод родительского класса", 7),
            ("Разница между == и is?", "== сравнивает значения, is — ссылки на объект", 0),
            ("Что такое list comprehension?", "[expr for x in iterable if condition]", 4),
            ("Сложность QuickSort в среднем?", "O(n log n)", 8),
            ("Что такое REST?", "Архитектурный стиль для API, использующий HTTP методы", 14),
        ]
        card_count = 0
        for sp in profiles:
            n_cards = random.randint(8, 12)
            chosen = random.sample(cards_data, min(n_cards, len(cards_data)))
            for q, a, ni in chosen:
                days_offset = random.randint(-3, 5)
                db.add(SpacedRepetitionCard(
                    user_id=sp.user_id,
                    node_id=kn_nodes[ni].id,
                    question=q, answer=a,
                    easiness_factor=round(random.uniform(2.0, 3.0), 2),
                    interval_days=random.randint(1, 14),
                    repetition_number=random.randint(0, 5),
                    next_review_date=date.today() + timedelta(days=days_offset),
                    last_review_date=date.today() - timedelta(days=random.randint(1, 10)),
                    total_reviews=random.randint(1, 8),
                    correct_streak=random.randint(0, 5),
                    is_active=True,
                ))
                card_count += 1
        await db.flush()
        print(f"   ✅  {card_count} карточек повторения")

        # --- 15.4  Student Streaks ---
        for si, sp in enumerate(profiles):
            streak_val = random.randint(1, 21)
            db.add(StudentStreak(
                user_id=sp.user_id,
                current_streak=streak_val,
                longest_streak=max(streak_val, random.randint(streak_val, 30)),
                last_activity_date=date.today() - timedelta(days=random.choice([0, 0, 0, 1])),
                total_study_days=random.randint(20, 80),
                micro_tasks_completed_today=random.randint(0, 3),
                total_micro_tasks=random.randint(10, 60),
            ))
        await db.flush()
        print(f"   ✅  {len(profiles)} стриков")

        # --- 15.5  Micro-Tasks (по 5 для каждого студента) ---
        task_templates = [
            ("Повтори list comprehension", "Реши 3 задачи на list comprehension за 10 минут", "practice", 3, 10, 15),
            ("Прочитай про __init__", "Изучи конструктор класса и напиши пример", "read", 5, 12, 20),
            ("Мини-тест: SQL JOIN", "5 вопросов про INNER, LEFT, RIGHT JOIN", "quiz", 4, 8, 15),
            ("Напиши BFS алгоритм", "Реализуй обход графа в ширину на Python", "practice", 7, 15, 25),
            ("Карточки: HTTP методы", "Повтори 5 карточек про GET, POST, PUT, DELETE", "flashcard", 3, 5, 10),
            ("Краткое изложение: ООП", "Напиши конспект по 4 принципам ООП", "summary", 5, 12, 20),
            ("Тест: сортировки", "Определи сложность 5 алгоритмов сортировки", "quiz", 6, 10, 20),
            ("Практика: рекурсия", "Напиши факториал и Фибоначчи рекурсивно", "practice", 7, 15, 25),
        ]
        mt_count = 0
        for sp in profiles:
            chosen_tasks = random.sample(task_templates, 5)
            for title, desc, ttype, diff, mins, pts in chosen_tasks:
                completed = random.random() < 0.3
                db.add(MicroTask(
                    user_id=sp.user_id,
                    node_id=random.choice(kn_nodes).id,
                    title=title, description=desc, task_type=ttype,
                    difficulty=diff, estimated_minutes=mins, points_reward=pts,
                    is_completed=completed,
                    completed_at=datetime.utcnow() - timedelta(hours=random.randint(1, 48)) if completed else None,
                ))
                mt_count += 1
        await db.flush()
        print(f"   ✅  {mt_count} микрозаданий")

        # --- 15.6  Difficulty Profiles ---
        for si, sp in enumerate(profiles):
            base_diff = 3.0 + student_gpa[si]  # GPA 2.78 → diff 5.78, GPA 3.90 → diff 6.90
            recent = [
                {"difficulty": round(base_diff + random.uniform(-1, 1), 1),
                 "correct": random.random() < (student_gpa[si] / 4.0),
                 "time_s": random.randint(15, 90)}
                for _ in range(10)
            ]
            sr = sum(1 for r in recent if r["correct"]) / len(recent)
            db.add(DifficultyProfile(
                user_id=sp.user_id,
                current_difficulty=round(base_diff, 1),
                target_success_rate=0.75,
                recent_success_rate=round(sr, 2),
                recent_results=recent,
                comfort_zone_min=round(base_diff - 2, 1),
                comfort_zone_max=round(base_diff + 2, 1),
                tasks_completed=random.randint(15, 60),
            ))
        await db.flush()
        print(f"   ✅  {len(profiles)} профилей сложности")

        # --- 15.7  Session Events + Cognitive Snapshots (для первых 5 студентов) ---
        event_types = ["click", "page_view", "task_complete", "task_abandon", "pause", "idle", "scroll"]
        for sp in profiles[:5]:
            now = datetime.utcnow()
            for j in range(15):
                db.add(SessionEvent(
                    user_id=sp.user_id,
                    event_type=random.choice(event_types),
                    page_url=random.choice(["/dashboard", "/smart/graph", "/education/grades", "/ai/chat"]),
                    event_metadata={
                        "speed_ms": random.randint(200, 1200),
                        "duration_s": random.randint(2, 30),
                    },
                    created_at=now - timedelta(minutes=random.randint(0, 25)),
                ))
            # Cognitive snapshot
            states = [CognitiveState.FOCUSED, CognitiveState.FLOW, CognitiveState.TIRED, CognitiveState.DISTRACTED]
            state = random.choice(states)
            db.add(CognitiveSnapshot(
                user_id=sp.user_id,
                state=state,
                confidence=round(random.uniform(0.6, 0.95), 2),
                avg_click_speed_ms=round(random.uniform(250, 900), 1),
                avg_pause_duration_s=round(random.uniform(3, 20), 1),
                idle_ratio=round(random.uniform(0.05, 0.35), 2),
                task_completion_rate=round(random.uniform(0.5, 0.95), 2),
                session_duration_min=round(random.uniform(15, 90), 1),
                time_of_day_hour=random.randint(8, 22),
                recommendation={
                    CognitiveState.FOCUSED: "Отличная концентрация! Продолжайте.",
                    CognitiveState.FLOW: "Вы в потоке! Не отвлекайтесь.",
                    CognitiveState.TIRED: "Устали — сделайте перерыв 15 мин.",
                    CognitiveState.DISTRACTED: "Закройте лишние вкладки.",
                }[state],
            ))
        await db.flush()
        print(f"   ✅  75 событий сессий, 5 когнитивных снимков")

        # --- 15.8  Student Learning Profiles (для peer matching) ---
        study_times = ["morning", "afternoon", "evening", "night"]
        study_styles = ["visual", "auditory", "reading", "kinesthetic"]
        for si, sp in enumerate(profiles):
            # Сильные темы (mastery > 70) и слабые (mastery < 40)
            strengths = {str(kn_nodes[ni].id): mastery_base[si][ni]
                         for ni in range(len(kn_nodes)) if mastery_base[si][ni] > 70}
            weaknesses = {str(kn_nodes[ni].id): mastery_base[si][ni]
                          for ni in range(len(kn_nodes)) if mastery_base[si][ni] < 40}
            db.add(StudentLearningProfile(
                user_id=sp.user_id,
                strength_topics=strengths,
                weakness_topics=weaknesses,
                preferred_study_time=random.choice(study_times),
                preferred_study_style=random.choice(study_styles),
                avg_session_duration_min=round(random.uniform(20, 90), 1),
                study_regularity_score=round(random.uniform(0.4, 0.95), 2),
            ))
        await db.flush()
        print(f"   ✅  {len(profiles)} профилей обучения (peer matching)")

        # --- 15.9  Early Warning Alerts (для студентов с GPA < 3.2) ---
        alert_count = 0
        for si, sp in enumerate(profiles):
            if student_gpa[si] < 3.2:
                db.add(EarlyWarningAlert(
                    user_id=sp.user_id,
                    alert_type="grade_decline",
                    severity="high" if student_gpa[si] < 3.0 else "medium",
                    title="Снижение успеваемости",
                    description=f"Средний балл {student_gpa[si]} ниже порога 3.2. Рекомендуется усилить подготовку.",
                    recommendation="Используйте систему интервального повторения и обратитесь к куратору.",
                    risk_score=round((3.2 - student_gpa[si]) * 30 + 20, 1),
                ))
                db.add(EarlyWarningAlert(
                    user_id=sp.user_id,
                    alert_type="topic_gap",
                    severity="medium",
                    title="Пробелы в знаниях",
                    description="Несколько ключевых тем освоены менее чем на 40%.",
                    recommendation="Пройдите рекомендованные карточки и микрозадания.",
                    risk_score=round(random.uniform(30, 55), 1),
                ))
                alert_count += 2
        await db.flush()
        print(f"   ✅  {alert_count} алертов раннего предупреждения")

        print("   ✅  Smart Learning полностью засеян!")

        # ════════════════════════════════════
        # 16.  REPORTS, SECURITY, AI ANOMALIES
        # ════════════════════════════════════
        print("\n📋 16. Репорты, безопасность, аномалии...")

        from models.admin_models import (
            UserReport, ReportCategory, ReportStatus, ReportPriority,
            SecurityEvent, SecurityEventType, SecuritySeverity,
            AIAnomaly, AIAnomalyType,
        )

        # 16.1 User Reports (from students and teachers)
        report_data = [
            (s1.id, ReportCategory.BUG, ReportPriority.HIGH, "Оценки не загружаются", "При открытии страницы оценок вижу только спиннер. Ошибка 500 в консоли.", "/education/grades"),
            (s2.id, ReportCategory.UI_ISSUE, ReportPriority.LOW, "Темная тема ломает графики", "В темной теме графики Smart Learning не видны — белый текст на белом фоне.", "/smart"),
            (s3.id, ReportCategory.GRADE_DISPUTE, ReportPriority.HIGH, "Ошибка в оценке за экзамен", "Получил 45/100 по Python экзамен, но я сдал работу вовремя и ответил на все вопросы. Прошу пересмотреть.", "/education/grades"),
            (s4.id, ReportCategory.FEATURE_REQUEST, ReportPriority.MEDIUM, "Нужен экспорт расписания", "Хотелось бы экспортировать расписание в iCal формат для Google Calendar.", "/education/schedule"),
            (s5.id, ReportCategory.AI_ERROR, ReportPriority.MEDIUM, "AI анализ выдает пустой результат", "При нажатии 'Обновить анализ' получаю ошибку 'AI сервис недоступен'.", "/ai/analysis"),
            (teacher2.id, ReportCategory.PERFORMANCE, ReportPriority.MEDIUM, "Медленная загрузка дашборда", "Панель учителя загружается 10+ секунд, особенно список студентов.", "/teacher/groups"),
            (teacher3.id, ReportCategory.SECURITY, ReportPriority.CRITICAL, "Студент видит чужие оценки", "При определенном запросе API можно получить оценки другого студента.", "/education/grades"),
            (s6.id, ReportCategory.DATA_ERROR, ReportPriority.HIGH, "Неправильная группа в профиле", "Меня перевели в SE-2201 но в системе до сих пор показывает SE-2101.", "/profile"),
            (s7.id, ReportCategory.BUG, ReportPriority.LOW, "Чат не обновляется автоматически", "Новые сообщения появляются только после обновления страницы.", "/social/chat"),
            (s8.id, ReportCategory.OTHER, ReportPriority.LOW, "Нет мобильной версии", "На телефоне интерфейс ужимается, кнопки слишком маленькие.", "/dashboard"),
        ]
        for uid, cat, pri, title, desc, url in report_data:
            db.add(UserReport(user_id=uid, category=cat, priority=pri, title=title, description=desc, page_url=url))

        # Mark some as resolved
        await db.flush()
        resolved_reports = (await db.execute(select(UserReport).limit(3))).scalars().all()
        for rr in resolved_reports:
            rr.status = ReportStatus.RESOLVED
            rr.admin_response = "Исправлено в последнем обновлении. Спасибо за репорт!"
            rr.resolved_by_id = admin.id
            rr.resolved_at = datetime.utcnow()
        await db.flush()
        print(f"   ✅  {len(report_data)} репортов пользователей")

        # 16.2 Security Events
        import random as sec_random
        security_data = [
            (None, SecurityEventType.LOGIN_FAILED, SecuritySeverity.INFO, "192.168.1.100", "Неудачная попытка входа: неверный пароль (IIN 040101500001)"),
            (None, SecurityEventType.LOGIN_FAILED, SecuritySeverity.INFO, "192.168.1.100", "Неудачная попытка входа: неверный пароль (IIN 040101500001)"),
            (None, SecurityEventType.LOGIN_FAILED, SecuritySeverity.WARNING, "192.168.1.100", "3-я неудачная попытка входа подряд (IIN 040101500001)"),
            (None, SecurityEventType.BRUTE_FORCE, SecuritySeverity.HIGH, "192.168.1.100", "5 неудачных попыток за 2 минуты. Возможен brute-force."),
            (s1.id, SecurityEventType.LOGIN_SUCCESS, SecuritySeverity.INFO, "192.168.1.50", "Успешный вход студента"),
            (admin.id, SecurityEventType.LOGIN_SUCCESS, SecuritySeverity.INFO, "10.0.0.1", "Успешный вход администратора"),
            (None, SecurityEventType.UNAUTHORIZED_ACCESS, SecuritySeverity.HIGH, "203.0.113.42", "Попытка доступа к /api/admin/users без токена"),
            (s3.id, SecurityEventType.SUSPICIOUS_API, SecuritySeverity.WARNING, "192.168.1.55", "Студент сделал 200+ запросов к API за минуту"),
            (None, SecurityEventType.TOKEN_ABUSE, SecuritySeverity.HIGH, "198.51.100.10", "Использование истёкшего refresh-токена 5 раз подряд"),
            (teacher3.id, SecurityEventType.ROLE_ESCALATION, SecuritySeverity.CRITICAL, "192.168.1.70", "Попытка изменить свою роль через API: teacher → admin"),
            (s5.id, SecurityEventType.LOGIN_SUCCESS, SecuritySeverity.INFO, "192.168.1.80", "Успешный вход студента"),
            (None, SecurityEventType.LOGIN_FAILED, SecuritySeverity.INFO, "45.33.32.156", "Попытка входа с несуществующим IIN"),
            (admin.id, SecurityEventType.DATA_EXPORT, SecuritySeverity.WARNING, "10.0.0.1", "Администратор экспортировал данные 500+ пользователей"),
            (None, SecurityEventType.BRUTE_FORCE, SecuritySeverity.HIGH, "45.33.32.156", "Перебор IIN с внешнего IP-адреса"),
            (s7.id, SecurityEventType.PASSWORD_RESET, SecuritySeverity.INFO, "192.168.1.90", "Запрос на сброс пароля"),
        ]
        for uid, etype, sev, ip, details in security_data:
            db.add(SecurityEvent(
                user_id=uid, event_type=etype, severity=sev,
                ip_address=ip, details=details,
                user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
            ))
        await db.flush()
        print(f"   ✅  {len(security_data)} событий безопасности")

        # 16.3 AI Anomalies
        anomaly_data = [
            (AIAnomalyType.GRADE_ANOMALY, SecuritySeverity.HIGH, "Аномальное изменение оценок", "Преподаватель изменил 15 оценок за 2 минуты — возможна ошибка массового ввода.", teacher2.id, 0.85),
            (AIAnomalyType.ATTENDANCE_ANOMALY, SecuritySeverity.WARNING, "Странный паттерн посещаемости", "Студент отмечен 'присутствует' на 3 парах одновременно в разных аудиториях.", s4.id, 0.72),
            (AIAnomalyType.TOKEN_SPIKE, SecuritySeverity.WARNING, "Всплеск AI-токенов", "За последний час использовано 50000 токенов — в 10 раз больше нормы.", None, 0.60),
            (AIAnomalyType.LOGIN_PATTERN, SecuritySeverity.HIGH, "Подозрительный паттерн входа", "Аккаунт студента используется с 3 разных IP за 5 минут.", s2.id, 0.88),
            (AIAnomalyType.UNUSUAL_ACTIVITY, SecuritySeverity.CRITICAL, "Массовое удаление данных", "Обнаружено удаление 200+ записей из таблицы оценок за транзакцию.", teacher2.id, 0.95),
            (AIAnomalyType.BULK_OPERATION, SecuritySeverity.WARNING, "Массовая отправка сообщений", "Пользователь отправил 100 сообщений за 3 минуты в разные чаты.", s5.id, 0.55),
            (AIAnomalyType.GRADE_ANOMALY, SecuritySeverity.WARNING, "Несоответствие GPA", "GPA студента 3.9 но 60% оценок ниже 70 баллов — возможна ошибка расчёта.", s8.id, 0.70),
        ]
        for atype, sev, title, desc, uid, conf in anomaly_data:
            db.add(AIAnomaly(
                anomaly_type=atype, severity=sev, title=title,
                description=desc, related_user_id=uid, confidence=conf,
            ))
        await db.flush()
        print(f"   ✅  {len(anomaly_data)} AI-аномалий")

        # 16.4 Token Usage Logs
        from models.admin_models import TokenUsageLog, AuditLog, PlatformSetting
        import random as rng
        token_logs = []
        student_users = [s1, s2, s3, s4, s5, s6, s7, s8]
        for stu in student_users:
            for _ in range(rng.randint(3, 8)):
                db.add(TokenUsageLog(
                    user_id=stu.id,
                    tokens_used=rng.randint(200, 3000),
                    model="meta-llama/llama-4-scout-17b-16e-instruct",
                    provider=rng.choice(["groq", "openrouter"]),
                    endpoint=rng.choice(["chat", "analyze", "plan", "quiz"]),
                    latency_ms=rng.randint(500, 5000),
                ))
                token_logs.append(1)
        # Teachers too
        for t_user in [teacher1, teacher2, teacher3]:
            for _ in range(rng.randint(2, 5)):
                db.add(TokenUsageLog(
                    user_id=t_user.id,
                    tokens_used=rng.randint(500, 4000),
                    model="meta-llama/llama-4-scout-17b-16e-instruct",
                    provider="groq",
                    endpoint=rng.choice(["analyze", "my-students"]),
                    latency_ms=rng.randint(800, 4000),
                ))
                token_logs.append(1)
        await db.flush()
        print(f"   ✅  {len(token_logs)} записей использования токенов")

        # 16.5 Audit Logs
        audit_entries = [
            (admin.id, "POST /api/admin/bonuses", "bonuses", "Создан бонус 'Скидка в столовой'", "127.0.0.1"),
            (admin.id, "PATCH /api/admin/settings", "settings", "Изменён лимит AI-токенов", "127.0.0.1"),
            (admin.id, "DELETE /api/admin/users/99", "users", "Удалён тестовый аккаунт", "127.0.0.1"),
            (teacher1.id, "POST /api/teacher/grades", "grades", "Выставлена оценка 85 студенту", "192.168.1.10"),
            (teacher2.id, "POST /api/teacher/grades", "grades", "Массовое выставление оценок (12 шт)", "192.168.1.11"),
            (teacher1.id, "POST /api/attendance", "attendance", "Отмечена посещаемость группы ИТ-21-1", "192.168.1.10"),
            (dean.id, "POST /api/admin/groups", "groups", "Создана группа ИТ-22-1", "10.0.0.5"),
            (dean.id, "PATCH /api/admin/faculties/1", "faculties", "Обновлена информация о факультете", "10.0.0.5"),
            (it_spec.id, "POST /api/admin/settings", "settings", "Обновлён API-ключ Groq", "10.0.0.2"),
            (admin.id, "POST /api/auth/login/iin", "auth", "Успешный вход администратора", "127.0.0.1"),
            (s1.id, "POST /api/bonuses/claim/1", "bonuses", "Студент получил бонус", "172.16.0.100"),
            (s2.id, "POST /api/ai/analyze", "ai", "Запрос AI анализа успеваемости", "172.16.0.101"),
        ]
        for uid, action, target, details, ip in audit_entries:
            db.add(AuditLog(
                user_id=uid, action=action, target_type=target,
                details=details, ip_address=ip,
            ))
        await db.flush()
        print(f"   ✅  {len(audit_entries)} записей аудита")

        # 16.6 Platform Settings
        platform_defaults = [
            ("ai_daily_token_limit", "50000", "Лимит AI-токенов на пользователя в день"),
            ("ai_provider", "groq", "Активный AI-провайдер (groq / openrouter)"),
            ("maintenance_mode", "false", "Режим обслуживания (true/false)"),
            ("max_login_attempts", "5", "Максимум попыток входа до блокировки"),
            ("session_timeout_minutes", "60", "Тайм-аут сессии (минуты)"),
            ("allow_student_registration", "true", "Разрешить самостоятельную регистрацию студентов"),
            ("gamification_enabled", "true", "Включить геймификацию (бонусы, достижения)"),
            ("anomaly_detection_enabled", "true", "Включить систему обнаружения аномалий"),
        ]
        for key, value, desc in platform_defaults:
            db.add(PlatformSetting(
                key=key, value=value, description=desc, updated_by_id=admin.id,
            ))
        await db.flush()
        print(f"   ✅  {len(platform_defaults)} настроек платформы")

        # ════════════════════════════════════
        # QUIZ CATEGORIES & QUESTIONS
        # ════════════════════════════════════
        from routes.quiz import QuizCategory as QCat, QuizQuestion as QQ

        quiz_cats = [
            QCat(slug="math", name="Математика", icon="CalculatorIcon",
                 color="text-blue-600 dark:text-blue-400",
                 bg_color="bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800",
                 difficulty="Средне", xp_reward=50),
            QCat(slug="programming", name="Программирование", icon="CodeBracketIcon",
                 color="text-purple-600 dark:text-purple-400",
                 bg_color="bg-purple-50 dark:bg-purple-900/20 border-purple-200 dark:border-purple-800",
                 difficulty="Средне", xp_reward=60),
            QCat(slug="english", name="Английский язык", icon="LanguageIcon",
                 color="text-green-600 dark:text-green-400",
                 bg_color="bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800",
                 difficulty="Легко", xp_reward=40),
            QCat(slug="physics", name="Физика", icon="BeakerIcon",
                 color="text-orange-600 dark:text-orange-400",
                 bg_color="bg-orange-50 dark:bg-orange-900/20 border-orange-200 dark:border-orange-800",
                 difficulty="Сложно", xp_reward=70),
            QCat(slug="history", name="История Казахстана", icon="AcademicCapIcon",
                 color="text-red-600 dark:text-red-400",
                 bg_color="bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800",
                 difficulty="Средне", xp_reward=45),
            QCat(slug="economics", name="Экономика", icon="ChartBarIcon",
                 color="text-teal-600 dark:text-teal-400",
                 bg_color="bg-teal-50 dark:bg-teal-900/20 border-teal-200 dark:border-teal-800",
                 difficulty="Сложно", xp_reward=65),
        ]
        for c in quiz_cats:
            db.add(c)
        await db.flush()

        quiz_questions = [
            # Math
            QQ(category_id="math", question="Чему равна производная функции f(x) = x²?", options=["x","2x","2","x²"], correct=1, explanation="По правилу дифференцирования степени: d/dx(xⁿ) = n·xⁿ⁻¹. Для x² получаем 2x."),
            QQ(category_id="math", question="Интеграл от 1 до 2 функции 2x dx равен:", options=["2","3","4","6"], correct=1, explanation="∫₁² 2x dx = [x²]₁² = 4 - 1 = 3."),
            QQ(category_id="math", question="Чему равно lim(x→0) sin(x)/x?", options=["0","∞","1","Не существует"], correct=2, explanation="Это стандартный первый замечательный предел, равный 1."),
            QQ(category_id="math", question="Определитель матрицы [[2,3],[1,4]] равен:", options=["11","5","8","14"], correct=1, explanation="det = 2×4 - 3×1 = 8 - 3 = 5."),
            QQ(category_id="math", question="Скалярное произведение векторов (1,2) и (3,4) равно:", options=["10","11","12","5"], correct=1, explanation="1×3 + 2×4 = 3 + 8 = 11."),
            # Programming
            QQ(category_id="programming", question="Что выведет print(type([])) в Python?", options=["<class 'list'>","<class 'array'>","list","Array"], correct=0, explanation="В Python [] создаёт объект типа list."),
            QQ(category_id="programming", question="Какая сложность алгоритма быстрой сортировки в среднем?", options=["O(n)","O(n log n)","O(n²)","O(log n)"], correct=1, explanation="Quicksort имеет среднюю сложность O(n log n)."),
            QQ(category_id="programming", question="В JavaScript, что вернёт typeof null?", options=["null","undefined","object","boolean"], correct=2, explanation="Это известный баг JavaScript: typeof null возвращает \"object\"."),
            QQ(category_id="programming", question="Что такое SQL JOIN?", options=["Создание таблицы","Объединение таблиц","Удаление данных","Обновление данных"], correct=1, explanation="JOIN объединяет строки из двух или более таблиц."),
            QQ(category_id="programming", question="Что означает HTTP статус 404?", options=["Успешный запрос","Ошибка сервера","Ресурс не найден","Доступ запрещён"], correct=2, explanation="404 Not Found — сервер не может найти запрошенный ресурс."),
            # English
            QQ(category_id="english", question="Choose the correct form: \"She ___ working here for 5 years.\"", options=["is","has been","was","will be"], correct=1, explanation="\"Has been\" используется для Present Perfect Continuous."),
            QQ(category_id="english", question="What is the synonym of \"eloquent\"?", options=["Silent","Articulate","Confused","Loud"], correct=1, explanation="Eloquent = articulate — выражающий мысли ясно."),
            QQ(category_id="english", question="Complete: \"Neither the students nor the teacher ___ ready.\"", options=["were","are","was","is"], correct=2, explanation="С \"neither...nor\" глагол согласуется с ближайшим подлежащим: teacher → was."),
            QQ(category_id="english", question="What does \"ubiquitous\" mean?", options=["Rare","Present everywhere","Unique","Ancient"], correct=1, explanation="Ubiquitous — вездесущий."),
            QQ(category_id="english", question="Choose the correct preposition: \"She is good ___ mathematics.\"", options=["in","on","at","for"], correct=2, explanation="\"Good at\" — устойчивое словосочетание."),
            # Physics
            QQ(category_id="physics", question="Единица измерения силы в системе СИ:", options=["Ватт","Джоуль","Ньютон","Паскаль"], correct=2, explanation="Сила измеряется в Ньютонах (Н)."),
            QQ(category_id="physics", question="Скорость света в вакууме приблизительно равна:", options=["3×10⁶ м/с","3×10⁸ м/с","3×10¹⁰ м/с","3×10⁴ м/с"], correct=1, explanation="c ≈ 3×10⁸ м/с."),
            QQ(category_id="physics", question="Формула кинетической энергии:", options=["E = mc²","E = mgh","E = mv²/2","E = Pt"], correct=2, explanation="Кинетическая энергия Ek = mv²/2."),
            QQ(category_id="physics", question="Второй закон Ньютона:", options=["F = mv","F = ma","F = m/a","a = F/m²"], correct=1, explanation="F = ma — сила равна произведению массы на ускорение."),
            QQ(category_id="physics", question="Что такое резонанс?", options=["Поглощение звука","Вынужденные колебания при совпадении частот","Отражение волн","Дифракция света"], correct=1, explanation="Резонанс — явление роста амплитуды колебаний при совпадении частот."),
            # History
            QQ(category_id="history", question="В каком году Казахстан обрёл независимость?", options=["1989","1991","1993","1990"], correct=1, explanation="16 декабря 1991 года."),
            QQ(category_id="history", question="Кто был первым президентом Казахстана?", options=["Касым-Жомарт Токаев","Нурсултан Назарбаев","Динмухамед Кунаев","Абай Кунанбаев"], correct=1, explanation="Нурсултан Абишевич Назарбаев."),
            QQ(category_id="history", question="Древняя столица Казахского ханства:", options=["Алматы","Астана","Туркестан","Шымкент"], correct=2, explanation="Туркестан — исторический центр с 15 века."),
            QQ(category_id="history", question="В каком году была основана столица Астана?", options=["1997","1991","2001","1995"], correct=0, explanation="В 1997 году столица была перенесена в Акмолу."),
            QQ(category_id="history", question="Великий казахский поэт и просветитель:", options=["Суйунбай","Абай Кунанбаев","Жамбыл","Шокан Валиханов"], correct=1, explanation="Абай Кунанбаев — великий казахский поэт XIX века."),
            # Economics
            QQ(category_id="economics", question="ВВП расшифровывается как:", options=["Величина Валютных Потоков","Валовый Внутренний Продукт","Внешние Валютные Поступления","Вторичный Внутренний Продукт"], correct=1, explanation="ВВП — Валовый Внутренний Продукт."),
            QQ(category_id="economics", question="Закон спроса гласит:", options=["Чем выше цена, тем больше спрос","Чем выше цена, тем меньше спрос","Спрос не зависит от цены","Цена не влияет на предложение"], correct=1, explanation="Рост цены снижает спрос."),
            QQ(category_id="economics", question="Что такое инфляция?", options=["Рост ВВП","Снижение цен","Обесценивание денег / рост цен","Увеличение доходов"], correct=2, explanation="Инфляция — обесценивание денег."),
            QQ(category_id="economics", question="Центральный банк Казахстана называется:", options=["Нацбанк","Казбанк","Народный банк","Сбербанк"], correct=0, explanation="Национальный Банк Республики Казахстан."),
            QQ(category_id="economics", question="Эластичность спроса — это:", options=["Изменение цены","Чувствительность спроса к изменению цены","Объём производства","Прибыль компании"], correct=1, explanation="Ценовая эластичность спроса."),
        ]
        for q in quiz_questions:
            db.add(q)
        await db.flush()
        print(f"   ✅  {len(quiz_cats)} категорий, {len(quiz_questions)} вопросов тестов")

        # ════════════════════════════════════
        # COMMIT
        # ════════════════════════════════════
        await db.commit()
        print()
        print("=" * 56)
        print("✅  SEED DATA УСПЕШНО ЗАГРУЖЕНЫ!")
        print("=" * 56)
        print()
        print("Учётные записи для входа:")
        print("─" * 56)
        print(f"  👑 Админ:       IIN 990101300001  /  Admin123!")
        print(f"  🖥️  IT-спец:     IIN 960515300002  /  Admin123!")
        print(f"  🏛️  Декан:       IIN 750820300003  /  Teacher123!")
        print(f"  📌 Зав.каф.:    IIN 800312300004  /  Teacher123!")
        print(f"  👩‍🏫 Куратор:     IIN 850615300005  /  Teacher123!")
        print(f"  👨‍🏫 Препод. 2:  IIN 880223300006  /  Teacher123!")
        print(f"  👨‍🏫 Препод. 3:  IIN 790410300007  /  Teacher123!")
        print(f"  🎓 Студент 1:   IIN 040101500001  /  Student123!")
        print(f"  🎓 Студент 2:   IIN 040215500002  /  Student123!")
        print(f"  🎓 Студент 3:   IIN 040330500003  /  Student123!")
        print(f"  🎓 Студент 4:   IIN 040518500004  /  Student123!")
        print(f"  🎓 Студент 5:   IIN 040702500005  /  Student123!")
        print(f"  🎓 Студент 6:   IIN 040901500006  /  Student123!")
        print(f"  🎓 Студент 7:   IIN 041005500007  /  Student123!")
        print(f"  🎓 Студент 8:   IIN 041120500008  /  Student123!")
        print(f"  🎓 Аяулым:      IIN 050312600001  /  Student123!  (ААЖ-211)")
        print(f"  🎓 Islam:       IIN 050527600002  /  Student123!  (АКИ-211)")
        print("─" * 56)
        print("  Или по email:  admin@mktu.edu.kz / Admin123!")
        print("  Аяулым email:  a.berikkyzy@stud.mktu.edu.kz / Student123!")
        print("  Islam email:   i.abdulakhadov@stud.mktu.edu.kz / Student123!")
        print("─" * 56)


if __name__ == "__main__":
    asyncio.run(seed())
