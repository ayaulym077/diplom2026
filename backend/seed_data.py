"""
Clean seed data for the educational platform.

Run:
    cd backend
    python seed_data.py

This script resets the database and creates only the real working scenario:
admin account, four teachers, group ААЖ-211 as 4th course, 32 students,
subjects, 15-week syllabus topics, weekly grades and attendance.
It does not create decorative students, fake chats, demo AI rows,
demo anomalies, quiz questions or smart-learning demo records.
"""

import asyncio
import io
import os
import sys
from datetime import date, datetime, time, timedelta
from pathlib import Path

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
sys.path.insert(0, str(Path(__file__).resolve().parent))
os.chdir(Path(__file__).resolve().parent)


ACADEMIC_YEAR = "2025-2026"
SEMESTER_START = date(2025, 9, 1)
SEMESTER_END = date(2025, 12, 20)
STUDENT_PASSWORD = "Student123!"
TEACHER_PASSWORD = "Teacher123!"
ADMIN_PASSWORD = "Admin123!"

TEACHERS = [
    {
        "iin": "850615300005",
        "email": "g.kazbekova@mktu.edu.kz",
        "phone": "+77001234571",
        "last_name": "Казбекова",
        "first_name": "Гулнур",
        "middle_name": "Нагиметовна",
        "role": "curator",
        "teacher_id": "TCH-001",
        "position": "senior_lecturer",
        "degree": "master",
        "office": "Кб. 305",
    },
    {
        "iin": "880223300006",
        "email": "r.sadybekov@mktu.edu.kz",
        "phone": "+77001234572",
        "last_name": "Садыбеков",
        "first_name": "Руслан",
        "middle_name": "Шаралбаевич",
        "role": "teacher",
        "teacher_id": "TCH-002",
        "position": "senior_lecturer",
        "degree": "master",
        "office": "Кб. 310",
    },
    {
        "iin": "790410300007",
        "email": "k.amirtayev@mktu.edu.kz",
        "phone": "+77001234573",
        "last_name": "Амиртаев",
        "first_name": "Канат",
        "middle_name": "Батталович",
        "role": "teacher",
        "teacher_id": "TCH-003",
        "position": "lecturer",
        "degree": "master",
        "office": "Кб. 412",
    },
    {
        "iin": "820918300008",
        "email": "n.zhunisov@mktu.edu.kz",
        "phone": "+77001234574",
        "last_name": "Жунисов",
        "first_name": "Нурсейт",
        "middle_name": "Мухидинович",
        "role": "teacher",
        "teacher_id": "TCH-004",
        "position": "senior_lecturer",
        "degree": "master",
        "office": "Кб. 414",
    },
]

STUDENTS = [
    ("Сембеков", "Бақдәулет", "Науатбекұлы"),
    ("Тұрғынмухамет", "Арман", "Жумагалиұлы"),
    ("Шакенов", "Ерзат", "Ибадуллаұлы"),
    ("Үсен", "Дінмухаммед", "Бақытжанұлы"),
    ("Жулаев", "Мурат", "Талғатұлы"),
    ("Ермаханбет", "Ерзат", "Ерболұлы"),
    ("Айтбай", "Әлібек", "Муратбекұлы"),
    ("Абдугаппаров", "Нодир", None),
    ("Махмудова", "Жансая", None),
    ("Ділдабек", "Қанат", None),
    ("Қожай", "Қаракат", "Спабекқызы"),
    ("Розмет", "Сарвиноз", "Айбекқызы"),
    ("Журашев", "Розимухаммад", "Давронұлы"),
    ("Хасан", "Жасурбек", "Дастан"),
    ("Ғабдуллаұлы", "Дінмухаммед", None),
    ("Мұратханов", "Кенбой", "Серікбайугли"),
    ("Архарбеков", "Саят", "Қуаныщулы"),
    ("Арысбай", "Сакен", "Жанқалиұлы"),
    ("Болатбекұлы", "Ұлан", "Болатбекұлы"),
    ("Қоңыс", "Бірғаным", "Мұратқызы"),
    ("Хожан", "Жұлдызай", "Исаханқызы"),
    ("Жұмахан", "Рамазан", "Абылайұлы"),
    ("Тойбеков", "Ердәулет", "Бауыржанұлы"),
    ("Мырзахмет", "Нұрым", "Бағдатұлы"),
    ("Дәулетбекова", "Сұлуқұл", "Қалмаханбетқызы"),
    ("Эсенбеков", "Бекзод", "Сайдулла угли"),
    ("Султанов", "Хусан", "Асадуллаұлы"),
    ("Гулистан", "Аружан", "Маралбекқызы"),
    ("Әбділалық", "Серікболсын", "Қайратұлы"),
    ("Кулжанова", "Гулайна", "Асқарқызы"),
]

WORKING_STUDENTS = [
    {
        "last_name": "Берікқызы",
        "first_name": "Аяулым",
        "middle_name": "А",
        "iin": "050312600001",
        "email": "a.berikkyzy@stud.mktu.edu.kz",
        "password": "Aya00**",
    },
    {
        "last_name": "Досмахаматқызы",
        "first_name": "Мадина",
        "middle_name": None,
        "iin": "050918600003",
        "email": "m.dosmakhamatkyzy@stud.mktu.edu.kz",
        "password": STUDENT_PASSWORD,
    },
]

STUDENT_ACCOUNTS = WORKING_STUDENTS + [
    {
        "last_name": last_name,
        "first_name": first_name,
        "middle_name": middle_name,
        "iin": f"0503127{index:05d}",
        "email": f"aazh211-{index:02d}@stud.mktu.edu.kz",
        "password": STUDENT_PASSWORD,
    }
    for index, (last_name, first_name, middle_name) in enumerate(STUDENTS, start=1)
]

SUBJECTS = [
    {
        "name": "Программирование на Python",
        "name_kz": "Python тілінде бағдарламалау",
        "name_en": "Python Programming",
        "code": "PY401",
        "credits": 5,
        "teacher_email": "r.sadybekov@mktu.edu.kz",
        "teacher_emails": ["r.sadybekov@mktu.edu.kz", "k.amirtayev@mktu.edu.kz"],
        "topics": [
            "Введение в Python. Синтаксис и среда разработки",
            "Условные операторы и ветвления",
            "Списки и кортежи",
            "Циклы for и while",
            "Функции",
            "Словари и множества",
            "Модули и пакеты",
            "ООП: Классы и объекты",
            "ООП: Наследование и полиморфизм",
            "Тестирование и отладка",
            "Работа с файлами",
            "Исключения",
            "Асинхронность",
            "Мини-проект",
            "Итоговый проект",
        ],
    },
    {
        "name": "Веб-разработка",
        "name_kz": "Веб-әзірлеу",
        "name_en": "Web Development",
        "code": "WEB403",
        "credits": 5,
        "teacher_email": "r.sadybekov@mktu.edu.kz",
        "teacher_emails": ["r.sadybekov@mktu.edu.kz", "n.zhunisov@mktu.edu.kz"],
        "topics": [
            "HTML5 и семантика",
            "CSS: Стилизация и макеты",
            "JavaScript: Основы",
            "React: Хуки (useState, useEffect)",
            "HTTP и REST API",
            "FastAPI: Введение",
            "Frontend + Backend интеграция",
            "Аутентификация и роли",
            "Работа с формами",
            "Финальный проект: Full-Stack приложение",
            "Документация API",
            "Тестирование frontend",
            "Оптимизация",
            "Деплой",
            "Защита проекта",
        ],
    },
    {
        "name": "Информационная безопасность",
        "name_kz": "Ақпараттық қауіпсіздік",
        "name_en": "Information Security",
        "code": "IS406",
        "credits": 3,
        "teacher_email": "g.kazbekova@mktu.edu.kz",
        "teacher_emails": ["g.kazbekova@mktu.edu.kz", "k.amirtayev@mktu.edu.kz"],
        "topics": [
            "Основы информационной безопасности",
            "Модели угроз",
            "Криптография",
            "Аутентификация и авторизация",
            "Безопасность веб-приложений",
            "SQL-инъекции и XSS",
            "Безопасная разработка",
            "Сетевые атаки",
            "Защита персональных данных",
            "Аудит и журналирование",
            "Резервное копирование",
            "Политики безопасности",
            "Incident response",
            "Практикум по hardening",
            "Итоговый контроль",
        ],
    },
    {
        "name": "Базы данных",
        "name_kz": "Деректер қоры",
        "name_en": "Databases",
        "code": "DB402",
        "credits": 4,
        "teacher_email": "n.zhunisov@mktu.edu.kz",
        "teacher_emails": ["n.zhunisov@mktu.edu.kz", "g.kazbekova@mktu.edu.kz"],
        "topics": [
            "Модель данных и ER-диаграммы",
            "SQL SELECT",
            "JOIN и связи",
            "Нормализация",
            "Индексы",
            "Транзакции",
            "Проектирование схемы",
            "ORM",
            "Миграции",
            "Оптимизация запросов",
            "Резервное копирование",
            "Репликация",
            "NoSQL обзор",
            "Практический проект",
            "Итоговая защита",
        ],
    },
    {
        "name": "Алгоритмы и структуры данных",
        "name_kz": "Алгоритмдер және деректер құрылымдары",
        "name_en": "Algorithms and Data Structures",
        "code": "ALG404",
        "credits": 4,
        "teacher_email": "k.amirtayev@mktu.edu.kz",
        "teacher_emails": ["k.amirtayev@mktu.edu.kz", "r.sadybekov@mktu.edu.kz"],
        "topics": [
            "Сложность алгоритмов",
            "Стеки и очереди",
            "Деревья: AVL и куча",
            "Обход графов: BFS и DFS",
            "Сортировки: быстрая и слиянием",
            "Жадные алгоритмы и финальный обзор",
            "Динамическое программирование",
            "Хеш-таблицы",
            "Графы: кратчайшие пути",
            "Поиск и оптимизация",
            "Практикум",
            "Мини-проект",
            "Code review",
            "Итоговая практика",
            "Контрольная точка",
        ],
    },
    {
        "name": "Компьютерные сети",
        "name_kz": "Компьютерлік желілер",
        "name_en": "Computer Networks",
        "code": "NET405",
        "credits": 3,
        "teacher_email": "n.zhunisov@mktu.edu.kz",
        "teacher_emails": ["n.zhunisov@mktu.edu.kz", "g.kazbekova@mktu.edu.kz"],
        "topics": [
            "Модель OSI и TCP/IP",
            "Физический и канальный уровни",
            "IP-адресация",
            "Маршрутизация",
            "DNS и DHCP",
            "FTP, SMTP, POP3, IMAP",
            "Беспроводные сети (Wi-Fi)",
            "VPN",
            "Мониторинг сети и финальный проект",
            "Сетевая безопасность",
            "Администрирование",
            "Лабораторная диагностика",
            "QoS",
            "Проект сети",
            "Итоговый контроль",
        ],
    },
]


SCHEDULE_GRID = [
    ("PY401", "r.sadybekov@mktu.edu.kz", "MONDAY", time(8, 30), time(9, 50), "A-401", "lecture"),
    ("IS406", "g.kazbekova@mktu.edu.kz", "MONDAY", time(10, 10), time(11, 30), "A-402", "practice"),
    ("WEB403", "n.zhunisov@mktu.edu.kz", "MONDAY", time(13, 00), time(14, 20), "Lab-2", "lab"),
    ("DB402", "n.zhunisov@mktu.edu.kz", "TUESDAY", time(8, 30), time(9, 50), "A-403", "lecture"),
    ("ALG404", "k.amirtayev@mktu.edu.kz", "TUESDAY", time(10, 10), time(11, 30), "A-404", "practice"),
    ("NET405", "g.kazbekova@mktu.edu.kz", "TUESDAY", time(13, 00), time(14, 20), "NetLab", "lab"),
    ("PY401", "k.amirtayev@mktu.edu.kz", "WEDNESDAY", time(8, 30), time(9, 50), "Lab-1", "lab"),
    ("WEB403", "r.sadybekov@mktu.edu.kz", "WEDNESDAY", time(10, 10), time(11, 30), "Lab-2", "lecture"),
    ("IS406", "k.amirtayev@mktu.edu.kz", "WEDNESDAY", time(13, 00), time(14, 20), "A-405", "seminar"),
    ("DB402", "g.kazbekova@mktu.edu.kz", "WEDNESDAY", time(14, 40), time(16, 00), "A-406", "practice"),
    ("ALG404", "r.sadybekov@mktu.edu.kz", "THURSDAY", time(8, 30), time(9, 50), "A-407", "lecture"),
    ("NET405", "n.zhunisov@mktu.edu.kz", "THURSDAY", time(10, 10), time(11, 30), "NetLab", "practice"),
    ("PY401", "r.sadybekov@mktu.edu.kz", "THURSDAY", time(13, 00), time(14, 20), "Lab-1", "consultation"),
    ("WEB403", "r.sadybekov@mktu.edu.kz", "FRIDAY", time(8, 30), time(9, 50), "Lab-2", "project"),
    ("DB402", "n.zhunisov@mktu.edu.kz", "FRIDAY", time(10, 10), time(11, 30), "A-403", "lab"),
    ("ALG404", "k.amirtayev@mktu.edu.kz", "FRIDAY", time(13, 00), time(14, 20), "A-404", "code_review"),
    ("NET405", "n.zhunisov@mktu.edu.kz", "FRIDAY", time(14, 40), time(16, 00), "NetLab", "seminar"),
]


def subject_teacher_emails(subject: dict) -> list[str]:
    return subject.get("teacher_emails") or [subject["teacher_email"]]


def student_iin(index: int) -> str:
    return STUDENT_ACCOUNTS[index - 1]["iin"]


def student_email(index: int) -> str:
    return STUDENT_ACCOUNTS[index - 1]["email"]


def score_for(student_index: int, subject_index: int, week: int) -> float:
    score = 72 + ((student_index * 7 + subject_index * 11 + week * 5) % 24)

    if student_index in {0, 3, 8, 12, 17, 24} and subject_index in {0, 4} and week in {2, 3, 5, 6}:
        score -= 42
    if student_index in {5, 10, 19, 26} and subject_index in {1, 2} and week in {2, 6, 7}:
        score -= 35
    if student_index in {1, 14, 21} and week in {8, 9}:
        score += 8

    return float(max(10, min(100, score)))


def grade_to_gpa(scores: list[float]) -> float:
    if not scores:
        return 0.0
    avg = sum(scores) / len(scores)
    return round(max(0.0, min(4.0, avg / 25)), 2)


async def seed() -> None:
    import models  # noqa: F401  # register all SQLAlchemy models
    import routes.quiz  # noqa: F401  # register quiz tables, but do not seed fake quiz data

    from database.connection import Base, async_session_maker, engine
    from models.user import User, UserRole, VerificationStatus
    from models.education import (
        Attendance,
        AttendanceStatus,
        CourseYear,
        DayOfWeek,
        Department,
        Faculty,
        Grade,
        GradeType,
        Group,
        Schedule,
        SemesterType,
        Specialization,
        StudentProfile,
        Subject,
        SubSpecialization,
        TeacherProfile,
        Topic,
    )
    from models.bonuses import StudentPoints
    from services.auth_service import auth_service
    from sqlalchemy import select

    print("Reset database...")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
        await conn.run_sync(Base.metadata.create_all)

    async with async_session_maker() as db:
        print("Create users...")

        admin = User(
            iin="990101300001",
            email="admin@mktu.edu.kz",
            phone="+77001234567",
            password_hash=auth_service.hash_password(ADMIN_PASSWORD),
            first_name="Админ",
            last_name="Платформа",
            middle_name="EduAI",
            role=UserRole.SUPER_ADMIN,
            verification_status=VerificationStatus.VERIFIED,
            is_active=True,
        )
        db.add(admin)

        teacher_users: dict[str, User] = {}
        for item in TEACHERS:
            role = UserRole.CURATOR if item["role"] == "curator" else UserRole.TEACHER
            user = User(
                iin=item["iin"],
                email=item["email"],
                phone=item["phone"],
                password_hash=auth_service.hash_password(TEACHER_PASSWORD),
                first_name=item["first_name"],
                last_name=item["last_name"],
                middle_name=item["middle_name"],
                role=role,
                verification_status=VerificationStatus.VERIFIED,
                is_active=True,
            )
            db.add(user)
            teacher_users[item["email"]] = user

        student_users: list[User] = []
        for index, account in enumerate(STUDENT_ACCOUNTS, start=1):
            user = User(
                iin=account["iin"],
                email=account["email"],
                phone=f"+77030000{index:03d}",
                password_hash=auth_service.hash_password(account["password"]),
                first_name=account["first_name"],
                last_name=account["last_name"],
                middle_name=account["middle_name"],
                role=UserRole.STUDENT,
                verification_status=VerificationStatus.VERIFIED,
                is_active=True,
            )
            db.add(user)
            student_users.append(user)

        await db.flush()
        print(f"  users: {1 + len(TEACHERS) + len(STUDENT_ACCOUNTS)}")

        faculty = Faculty(
            name="Факультет инженерии и информационных технологий",
            name_kz="Инженерия және ақпараттық технологиялар факультеті",
            name_en="Faculty of Engineering and Information Technologies",
            code="FEIT",
            description="Учебные программы IT-направления",
            dean_id=admin.id,
            is_active=True,
        )
        department = Department(
            faculty=faculty,
            name="Кафедра компьютерных наук",
            name_kz="Компьютерлік ғылымдар кафедрасы",
            name_en="Department of Computer Science",
            code="CS",
            head_id=admin.id,
            is_active=True,
        )
        specialization = Specialization(
            faculty=faculty,
            name="Информационные системы",
            name_kz="Ақпараттық жүйелер",
            name_en="Information Systems",
            code="6B06103",
            category="IT",
            description="Подготовка специалистов в области информационных систем.",
            duration_years=4,
            is_active=True,
        )
        subspecialization = SubSpecialization(
            specialization=specialization,
            name="Автоматизация и управление",
            name_kz="Автоматтандыру және басқару",
            name_en="Automation and Control",
            code="AAZH",
            description="ААЖ-211",
            is_active=True,
        )
        db.add_all([faculty, department, specialization, subspecialization])
        await db.flush()

        teacher_profiles: dict[str, TeacherProfile] = {}
        for item in TEACHERS:
            profile = TeacherProfile(
                user_id=teacher_users[item["email"]].id,
                department_id=department.id,
                teacher_id=item["teacher_id"],
                position=item["position"],
                academic_degree=item["degree"],
                experience_years=8,
                office=item["office"],
                office_hours="Пн-Пт 15:00-17:00",
                is_active=True,
            )
            db.add(profile)
            teacher_profiles[item["email"]] = profile

        await db.flush()

        group = Group(
            specialization_id=specialization.id,
            subspecialization_id=subspecialization.id,
            name="ААЖ-211",
            course_year=CourseYear.FOURTH,
            enrollment_year=2022,
            curator_id=teacher_users["g.kazbekova@mktu.edu.kz"].id,
            max_students=35,
            is_active=True,
        )
        db.add(group)
        await db.flush()

        student_profiles: list[StudentProfile] = []
        for index, user in enumerate(student_users, start=1):
            profile = StudentProfile(
                user_id=user.id,
                group_id=group.id,
                student_id=f"AAZH-211-{index:03d}",
                current_course=CourseYear.FOURTH,
                education_type="full_time",
                payment_type="grant" if index % 4 == 0 else "budget",
                gpa=0.0,
                total_credits=128,
                scholarship_status="standard" if index % 5 == 0 else "none",
                enrollment_date=date(2022, 9, 1),
                expected_graduation_date=date(2026, 6, 30),
                is_active=True,
            )
            db.add(profile)
            await db.flush()
            db.add(StudentPoints(student_id=profile.id))
            student_profiles.append(profile)

        subject_rows: list[Subject] = []
        topics_by_subject_week: dict[int, dict[int, Topic]] = {}
        for subject_index, item in enumerate(SUBJECTS):
            subject = Subject(
                name=item["name"],
                name_kz=item["name_kz"],
                name_en=item["name_en"],
                code=item["code"],
                description="4 курс, группа ААЖ-211. Темы закреплены в силлабусе по неделям.",
                credits=item["credits"],
                semester=SemesterType.FALL,
                course_year=CourseYear.FOURTH,
                is_elective=False,
                is_active=True,
            )
            for teacher_email in subject_teacher_emails(item):
                subject.teachers.append(teacher_profiles[teacher_email])
            subject.groups.append(group)
            db.add(subject)
            await db.flush()

            topics_by_subject_week[subject.id] = {}
            for week, topic_name in enumerate(item["topics"], start=1):
                topic = Topic(
                    subject_id=subject.id,
                    name=topic_name,
                    title=topic_name,
                    description=f"Неделя {week}: {topic_name}",
                    order_num=week,
                    is_active=True,
                )
                db.add(topic)
                await db.flush()
                topics_by_subject_week[subject.id][week] = topic

            subject_rows.append(subject)

        await db.flush()

        subjects_by_code = {subject.code: subject for subject in subject_rows}
        for subject_code, teacher_email, day_name, start_at, end_at, room, lesson_type in SCHEDULE_GRID:
            subject = subjects_by_code[subject_code]
            db.add(Schedule(
                group_id=group.id,
                subject_id=subject.id,
                teacher_id=teacher_profiles[teacher_email].id,
                day_of_week=getattr(DayOfWeek, day_name),
                start_time=start_at,
                end_time=end_at,
                room=room,
                lesson_type=lesson_type,
                valid_from=SEMESTER_START,
                valid_until=SEMESTER_END,
                is_active=True,
            ))

        await db.flush()

        grades_by_student: dict[int, list[float]] = {}
        for student_index, profile in enumerate(student_profiles):
            for subject_index, subject in enumerate(subject_rows):
                teacher_email = SUBJECTS[subject_index]["teacher_email"]
                teacher_profile = teacher_profiles[teacher_email]
                for week in range(1, 11):
                    score = score_for(student_index, subject_index, week)
                    grades_by_student.setdefault(profile.id, []).append(score)
                    db.add(Grade(
                        student_id=profile.id,
                        subject_id=subject.id,
                        teacher_id=teacher_profile.id,
                        topic_id=topics_by_subject_week[subject.id][week].id,
                        grade_type=GradeType.WEEKLY,
                        score=score,
                        max_score=100,
                        weight=1.0,
                        comment="Еженедельная оценка по теме силлабуса",
                        graded_at=datetime.combine(SEMESTER_START + timedelta(days=(week - 1) * 7 + 2), time(12, 0)),
                        academic_year=ACADEMIC_YEAR,
                        semester=SemesterType.FALL,
                        week_number=week,
                    ))

        for profile in student_profiles:
            profile.gpa = grade_to_gpa(grades_by_student.get(profile.id, []))

        schedules = list((await db.execute(
            select(Schedule).where(Schedule.is_active == True)
        )).scalars().all())

        for schedule in schedules:
            for week in range(1, 11):
                lesson_date = SEMESTER_START + timedelta(days=(week - 1) * 7 + (schedule.day_of_week.value - 1))
                if lesson_date > SEMESTER_END:
                    continue
                for student_index, profile in enumerate(student_profiles):
                    rate = 0.82 + (student_index % 7) * 0.02
                    pattern = (student_index * 3 + week + schedule.id) % 100
                    if pattern < rate * 100:
                        status = AttendanceStatus.PRESENT
                    elif pattern < rate * 100 + 5:
                        status = AttendanceStatus.LATE
                    else:
                        status = AttendanceStatus.ABSENT

                    db.add(Attendance(
                        student_id=profile.id,
                        schedule_id=schedule.id,
                        date=lesson_date,
                        status=status,
                        marked_by=teacher_users["g.kazbekova@mktu.edu.kz"].id,
                    ))

        await db.commit()

    print()
    print("=" * 72)
    print("SEED DATA LOADED: clean ААЖ-211 dataset")
    print("=" * 72)
    print(f"Admin: admin@mktu.edu.kz / {ADMIN_PASSWORD}")
    print()
    print("Teachers:")
    for item in TEACHERS:
        print(f"  {item['last_name']} {item['first_name']}: {item['email']} / {TEACHER_PASSWORD}")
    print()
    print("Students ААЖ-211:")
    for index, account in enumerate(STUDENT_ACCOUNTS, start=1):
        full_name = " ".join(part for part in [account["last_name"], account["first_name"], account["middle_name"]] if part)
        print(f"  {index:02d}. {full_name}: {account['email']} / {account['password']} / IIN {account['iin']}")
    print("=" * 72)


if __name__ == "__main__":
    asyncio.run(seed())
