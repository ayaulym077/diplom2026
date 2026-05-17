"""
API маршруты для групп.
"""
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from database.connection import get_db
from models.user import User
from models.education import Group, StudentProfile
from schemas.education import GroupCreate, GroupUpdate, GroupResponse, GroupListResponse
from routes.deps import get_current_user, require_admin, require_dean, require_curator

router = APIRouter()


@router.get("/", response_model=GroupListResponse)
async def get_groups(
    page: int = Query(1, ge=1),
    size: int = Query(20, ge=1, le=100),
    specialization_id: Optional[int] = None,
    course_year: Optional[int] = None,
    is_active: bool = True,
    db: AsyncSession = Depends(get_db)
):
    """Получение списка групп с пагинацией"""
    query = select(Group).where(Group.is_active == is_active)
    
    if specialization_id:
        query = query.where(Group.specialization_id == specialization_id)
    
    if course_year:
        from models.education import CourseYear
        query = query.where(Group.course_year == CourseYear(course_year))
    
    # Подсчет общего количества
    count_query = select(func.count()).select_from(query.subquery())
    total_result = await db.execute(count_query)
    total = total_result.scalar()
    
    # Пагинация
    offset = (page - 1) * size
    query = query.offset(offset).limit(size)
    
    result = await db.execute(query)
    groups = result.scalars().all()
    
    # Добавляем количество студентов
    groups_with_count = []
    for group in groups:
        count_result = await db.execute(
            select(func.count()).where(StudentProfile.group_id == group.id)
        )
        students_count = count_result.scalar()
        
        group_dict = GroupResponse.model_validate(group).model_dump()
        group_dict['students_count'] = students_count
        groups_with_count.append(GroupResponse(**group_dict))
    
    return GroupListResponse(
        items=groups_with_count,
        total=total,
        page=page,
        size=size
    )


@router.get("/{group_id}", response_model=GroupResponse)
async def get_group(
    group_id: int,
    db: AsyncSession = Depends(get_db)
):
    """Получение группы по ID"""
    result = await db.execute(
        select(Group).where(Group.id == group_id)
    )
    group = result.scalar_one_or_none()
    
    if not group:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Группа не найдена"
        )
    
    return group


@router.post("/", response_model=GroupResponse)
async def create_group(
    data: GroupCreate,
    current_user: User = Depends(require_dean),
    db: AsyncSession = Depends(get_db)
):
    """Создание группы"""
    # Проверяем уникальность имени
    result = await db.execute(
        select(Group).where(Group.name == data.name)
    )
    if result.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Группа с таким названием уже существует"
        )
    
    group = Group(**data.model_dump())
    db.add(group)
    await db.commit()
    await db.refresh(group)
    
    return group


@router.patch("/{group_id}", response_model=GroupResponse)
async def update_group(
    group_id: int,
    data: GroupUpdate,
    current_user: User = Depends(require_dean),
    db: AsyncSession = Depends(get_db)
):
    """Обновление группы"""
    result = await db.execute(
        select(Group).where(Group.id == group_id)
    )
    group = result.scalar_one_or_none()
    
    if not group:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Группа не найдена"
        )
    
    update_data = data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(group, field, value)
    
    await db.commit()
    await db.refresh(group)
    
    return group


@router.delete("/{group_id}")
async def delete_group(
    group_id: int,
    current_user: User = Depends(require_dean),
    db: AsyncSession = Depends(get_db)
):
    """Удаление группы"""
    result = await db.execute(
        select(Group).where(Group.id == group_id)
    )
    group = result.scalar_one_or_none()
    
    if not group:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Группа не найдена"
        )
    
    group.is_active = False
    await db.commit()
    
    return {"message": "Группа удалена"}


@router.post("/{group_id}/curator/{user_id}")
async def assign_curator(
    group_id: int,
    user_id: int,
    current_user: User = Depends(require_dean),
    db: AsyncSession = Depends(get_db)
):
    """Назначение куратора группы"""
    result = await db.execute(
        select(Group).where(Group.id == group_id)
    )
    group = result.scalar_one_or_none()
    
    if not group:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Группа не найдена"
        )
    
    # Проверяем что пользователь существует
    from models.user import User as UserModel
    result = await db.execute(
        select(UserModel).where(UserModel.id == user_id)
    )
    user = result.scalar_one_or_none()
    
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Пользователь не найден"
        )
    
    group.curator_id = user_id
    
    # Меняем роль пользователя на куратора если нужно
    from models.user import UserRole
    if user.role == UserRole.TEACHER:
        user.role = UserRole.CURATOR
    
    await db.commit()
    
    return {"message": f"Куратор назначен для группы {group.name}"}


@router.get("/{group_id}/students")
async def get_group_students(
    group_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Получение студентов группы"""
    result = await db.execute(
        select(StudentProfile)
        .where(StudentProfile.group_id == group_id)
        .where(StudentProfile.is_active == True)
    )
    students = result.scalars().all()
    
    return [
        {
            "id": s.id,
            "user_id": s.user_id,
            "student_id": s.student_id,
            "name": s.user.full_name,
            "gpa": s.gpa,
            "current_course": s.current_course.value
        }
        for s in students
    ]
