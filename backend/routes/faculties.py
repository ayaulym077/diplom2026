"""
API маршруты для факультетов, кафедр и специальностей.
"""
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from database.connection import get_db
from models.user import User
from models.education import Faculty, Department, Specialization, SubSpecialization
from schemas.education import (
    FacultyCreate, FacultyUpdate, FacultyResponse,
    DepartmentCreate, DepartmentUpdate, DepartmentResponse,
    SpecializationCreate, SpecializationUpdate, SpecializationResponse,
    SubSpecializationCreate, SubSpecializationResponse
)
from routes.deps import get_current_user, require_admin, require_dean

router = APIRouter()


# ============ ФАКУЛЬТЕТЫ ============

@router.get("/", response_model=List[FacultyResponse])
async def get_faculties(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=100),
    is_active: Optional[bool] = None,
    db: AsyncSession = Depends(get_db)
):
    """Получение списка факультетов"""
    query = select(Faculty)
    if is_active is not None:
        query = query.where(Faculty.is_active == is_active)
    
    query = query.offset(skip).limit(limit)
    result = await db.execute(query)
    return result.scalars().all()


@router.get("/{faculty_id}", response_model=FacultyResponse)
async def get_faculty(
    faculty_id: int,
    db: AsyncSession = Depends(get_db)
):
    """Получение факультета по ID"""
    result = await db.execute(
        select(Faculty).where(Faculty.id == faculty_id)
    )
    faculty = result.scalar_one_or_none()
    
    if not faculty:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Факультет не найден"
        )
    
    return faculty


@router.post("/", response_model=FacultyResponse)
async def create_faculty(
    data: FacultyCreate,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db)
):
    """Создание факультета"""
    # Проверяем уникальность кода
    result = await db.execute(
        select(Faculty).where(Faculty.code == data.code)
    )
    if result.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Факультет с таким кодом уже существует"
        )
    
    faculty = Faculty(**data.model_dump())
    db.add(faculty)
    await db.commit()
    await db.refresh(faculty)
    
    return faculty


@router.patch("/{faculty_id}", response_model=FacultyResponse)
async def update_faculty(
    faculty_id: int,
    data: FacultyUpdate,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db)
):
    """Обновление факультета"""
    result = await db.execute(
        select(Faculty).where(Faculty.id == faculty_id)
    )
    faculty = result.scalar_one_or_none()
    
    if not faculty:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Факультет не найден"
        )
    
    update_data = data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(faculty, field, value)
    
    await db.commit()
    await db.refresh(faculty)
    
    return faculty


@router.delete("/{faculty_id}")
async def delete_faculty(
    faculty_id: int,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db)
):
    """Удаление факультета (мягкое удаление)"""
    result = await db.execute(
        select(Faculty).where(Faculty.id == faculty_id)
    )
    faculty = result.scalar_one_or_none()
    
    if not faculty:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Факультет не найден"
        )
    
    faculty.is_active = False
    await db.commit()
    
    return {"message": "Факультет удален"}


# ============ КАФЕДРЫ ============

@router.get("/{faculty_id}/departments", response_model=List[DepartmentResponse])
async def get_faculty_departments(
    faculty_id: int,
    db: AsyncSession = Depends(get_db)
):
    """Получение кафедр факультета"""
    result = await db.execute(
        select(Department)
        .where(Department.faculty_id == faculty_id)
        .where(Department.is_active == True)
    )
    return result.scalars().all()


@router.post("/{faculty_id}/departments", response_model=DepartmentResponse)
async def create_department(
    faculty_id: int,
    data: DepartmentCreate,
    current_user: User = Depends(require_dean),
    db: AsyncSession = Depends(get_db)
):
    """Создание кафедры"""
    # Проверяем существование факультета
    result = await db.execute(
        select(Faculty).where(Faculty.id == faculty_id)
    )
    if not result.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Факультет не найден"
        )
    
    department = Department(**data.model_dump())
    department.faculty_id = faculty_id
    db.add(department)
    await db.commit()
    await db.refresh(department)
    
    return department


# ============ СПЕЦИАЛЬНОСТИ ============

@router.get("/{faculty_id}/specializations", response_model=List[SpecializationResponse])
async def get_faculty_specializations(
    faculty_id: int,
    category: Optional[str] = None,
    db: AsyncSession = Depends(get_db)
):
    """Получение специальностей факультета"""
    query = select(Specialization).where(
        Specialization.faculty_id == faculty_id,
        Specialization.is_active == True
    )
    
    if category:
        query = query.where(Specialization.category == category)
    
    result = await db.execute(query)
    return result.scalars().all()


@router.post("/{faculty_id}/specializations", response_model=SpecializationResponse)
async def create_specialization(
    faculty_id: int,
    data: SpecializationCreate,
    current_user: User = Depends(require_dean),
    db: AsyncSession = Depends(get_db)
):
    """Создание специальности"""
    specialization = Specialization(**data.model_dump())
    specialization.faculty_id = faculty_id
    db.add(specialization)
    await db.commit()
    await db.refresh(specialization)
    
    return specialization


@router.patch("/specializations/{spec_id}", response_model=SpecializationResponse)
async def update_specialization(
    spec_id: int,
    data: SpecializationUpdate,
    current_user: User = Depends(require_dean),
    db: AsyncSession = Depends(get_db)
):
    """Обновление специальности"""
    result = await db.execute(
        select(Specialization).where(Specialization.id == spec_id)
    )
    specialization = result.scalar_one_or_none()
    
    if not specialization:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Специальность не найдена"
        )
    
    update_data = data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(specialization, field, value)
    
    await db.commit()
    await db.refresh(specialization)
    
    return specialization


@router.delete("/specializations/{spec_id}")
async def delete_specialization(
    spec_id: int,
    current_user: User = Depends(require_dean),
    db: AsyncSession = Depends(get_db)
):
    """Удаление специальности"""
    result = await db.execute(
        select(Specialization).where(Specialization.id == spec_id)
    )
    specialization = result.scalar_one_or_none()
    
    if not specialization:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Специальность не найдена"
        )
    
    specialization.is_active = False
    await db.commit()
    
    return {"message": "Специальность удалена"}


# ============ ПОДСПЕЦИАЛЬНОСТИ ============

@router.get("/specializations/{spec_id}/subspecializations", response_model=List[SubSpecializationResponse])
async def get_subspecializations(
    spec_id: int,
    db: AsyncSession = Depends(get_db)
):
    """Получение подспециальностей"""
    result = await db.execute(
        select(SubSpecialization)
        .where(SubSpecialization.specialization_id == spec_id)
        .where(SubSpecialization.is_active == True)
    )
    return result.scalars().all()


@router.post("/specializations/{spec_id}/subspecializations", response_model=SubSpecializationResponse)
async def create_subspecialization(
    spec_id: int,
    data: SubSpecializationCreate,
    current_user: User = Depends(require_dean),
    db: AsyncSession = Depends(get_db)
):
    """Создание подспециальности"""
    subspecialization = SubSpecialization(**data.model_dump())
    subspecialization.specialization_id = spec_id
    db.add(subspecialization)
    await db.commit()
    await db.refresh(subspecialization)
    
    return subspecialization
