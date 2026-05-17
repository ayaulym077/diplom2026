import api from './api'
import type { 
  Faculty, 
  Department, 
  Specialization, 
  Group, 
  Subject, 
  Grade, 
  Schedule, 
  Attendance,
  StudentProfile,
  TeacherProfile,
  PaginatedResponse
} from '@/types'

export const educationService = {
  // ==================== Faculties ====================
  async getFaculties(): Promise<Faculty[]> {
    return api.get<Faculty[]>('/faculties')
  },

  async getFaculty(id: number): Promise<Faculty> {
    return api.get<Faculty>(`/faculties/${id}`)
  },

  async createFaculty(data: Partial<Faculty>): Promise<Faculty> {
    return api.post<Faculty>('/faculties', data)
  },

  async updateFaculty(id: number, data: Partial<Faculty>): Promise<Faculty> {
    return api.put<Faculty>(`/faculties/${id}`, data)
  },

  async deleteFaculty(id: number): Promise<void> {
    return api.delete(`/faculties/${id}`)
  },

  // ==================== Departments ====================
  async getDepartments(facultyId?: number): Promise<Department[]> {
    const params = facultyId ? { faculty_id: facultyId } : {}
    return api.get<Department[]>('/departments', params)
  },

  async getDepartment(id: number): Promise<Department> {
    return api.get<Department>(`/departments/${id}`)
  },

  async createDepartment(data: Partial<Department>): Promise<Department> {
    return api.post<Department>('/departments', data)
  },

  async updateDepartment(id: number, data: Partial<Department>): Promise<Department> {
    return api.put<Department>(`/departments/${id}`, data)
  },

  async deleteDepartment(id: number): Promise<void> {
    return api.delete(`/departments/${id}`)
  },

  // ==================== Specializations ====================
  async getSpecializations(departmentId?: number): Promise<Specialization[]> {
    const params = departmentId ? { department_id: departmentId } : {}
    return api.get<Specialization[]>('/specializations', params)
  },

  async getSpecialization(id: number): Promise<Specialization> {
    return api.get<Specialization>(`/specializations/${id}`)
  },

  async createSpecialization(data: Partial<Specialization>): Promise<Specialization> {
    return api.post<Specialization>('/specializations', data)
  },

  async updateSpecialization(id: number, data: Partial<Specialization>): Promise<Specialization> {
    return api.put<Specialization>(`/specializations/${id}`, data)
  },

  // ==================== Groups ====================
  async getGroups(params?: { 
    specialization_id?: number
    year?: number 
    curator_id?: number
  }): Promise<Group[]> {
    return api.get<Group[]>('/groups', params)
  },

  async getGroup(id: number): Promise<Group> {
    return api.get<Group>(`/groups/${id}`)
  },

  async createGroup(data: Partial<Group>): Promise<Group> {
    return api.post<Group>('/groups', data)
  },

  async updateGroup(id: number, data: Partial<Group>): Promise<Group> {
    return api.put<Group>(`/groups/${id}`, data)
  },

  async deleteGroup(id: number): Promise<void> {
    return api.delete(`/groups/${id}`)
  },

  async getGroupStudents(id: number): Promise<StudentProfile[]> {
    return api.get<StudentProfile[]>(`/groups/${id}/students`)
  },

  async assignCurator(groupId: number, curatorId: number): Promise<void> {
    return api.post(`/groups/${groupId}/curator`, { curator_id: curatorId })
  },

  // ==================== Students ====================
  async getStudents(params?: {
    group_id?: number
    search?: string
    page?: number
    per_page?: number
  }): Promise<PaginatedResponse<StudentProfile>> {
    return api.get<PaginatedResponse<StudentProfile>>('/students', params)
  },

  async getStudent(id: number): Promise<StudentProfile> {
    return api.get<StudentProfile>(`/students/${id}`)
  },

  async getStudentGrades(
    studentId: number, 
    semester?: number
  ): Promise<Grade[]> {
    const params = semester ? { semester } : {}
    return api.get<Grade[]>(`/students/${studentId}/grades`, params)
  },

  async getStudentAttendance(
    studentId: number, 
    startDate?: string, 
    endDate?: string
  ): Promise<Attendance[]> {
    return api.get<Attendance[]>(`/students/${studentId}/attendance`, { 
      start_date: startDate, 
      end_date: endDate 
    })
  },

  // ==================== Teachers ====================
  async getTeachers(params?: {
    department_id?: number
    search?: string
    page?: number
    per_page?: number
  }): Promise<PaginatedResponse<TeacherProfile>> {
    return api.get<PaginatedResponse<TeacherProfile>>('/teachers', params)
  },

  async getTeacher(id: number): Promise<TeacherProfile> {
    return api.get<TeacherProfile>(`/teachers/${id}`)
  },

  async getTeacherSubjects(teacherId: number): Promise<Subject[]> {
    return api.get<Subject[]>(`/teachers/${teacherId}/subjects`)
  },

  async getTeacherSchedule(teacherId: number): Promise<Schedule[]> {
    return api.get<Schedule[]>(`/teachers/${teacherId}/schedule`)
  },

  // ==================== Subjects ====================
  async getSubjects(params?: {
    specialization_id?: number
    semester?: number
    teacher_id?: number
  }): Promise<Subject[]> {
    return api.get<Subject[]>('/subjects', params)
  },

  async getSubject(id: number): Promise<Subject> {
    return api.get<Subject>(`/subjects/${id}`)
  },

  async createSubject(data: Partial<Subject>): Promise<Subject> {
    return api.post<Subject>('/subjects', data)
  },

  async updateSubject(id: number, data: Partial<Subject>): Promise<Subject> {
    return api.put<Subject>(`/subjects/${id}`, data)
  },

  async deleteSubject(id: number): Promise<void> {
    return api.delete(`/subjects/${id}`)
  },

  // ==================== Grades ====================
  async getGrades(params?: {
    student_id?: number
    subject_id?: number
    grade_type?: string
  }): Promise<Grade[]> {
    return api.get<Grade[]>('/grades', params)
  },

  async createGrade(data: {
    student_id: number
    subject_id: number
    grade: number
    grade_type: string
    date: string
    comment?: string
  }): Promise<Grade> {
    return api.post<Grade>('/grades', data)
  },

  async updateGrade(id: number, data: Partial<Grade>): Promise<Grade> {
    return api.put<Grade>(`/grades/${id}`, data)
  },

  async deleteGrade(id: number): Promise<void> {
    return api.delete(`/grades/${id}`)
  },

  async bulkCreateGrades(grades: Partial<Grade>[]): Promise<Grade[]> {
    return api.post<Grade[]>('/grades/bulk', { grades })
  },

  // ==================== Schedule ====================
  async getSchedule(params?: {
    group_id?: number
    teacher_id?: number
    day_of_week?: number
  }): Promise<Schedule[]> {
    return api.get<Schedule[]>('/schedule', params)
  },

  async getScheduleForWeek(groupId: number): Promise<Record<number, Schedule[]>> {
    return api.get<Record<number, Schedule[]>>(`/schedule/week/${groupId}`)
  },

  async createScheduleEntry(data: Partial<Schedule>): Promise<Schedule> {
    return api.post<Schedule>('/schedule', data)
  },

  async updateScheduleEntry(id: number, data: Partial<Schedule>): Promise<Schedule> {
    return api.put<Schedule>(`/schedule/${id}`, data)
  },

  async deleteScheduleEntry(id: number): Promise<void> {
    return api.delete(`/schedule/${id}`)
  },

  // ==================== Attendance ====================
  async getAttendance(params?: {
    schedule_id?: number
    student_id?: number
    date?: string
  }): Promise<Attendance[]> {
    return api.get<Attendance[]>('/attendance', params)
  },

  async markAttendance(data: {
    student_id: number
    schedule_id: number
    date: string
    status: 'present' | 'absent' | 'late' | 'excused'
  }): Promise<Attendance> {
    return api.post<Attendance>('/attendance', data)
  },

  async bulkMarkAttendance(records: Partial<Attendance>[]): Promise<Attendance[]> {
    return api.post<Attendance[]>('/attendance/bulk', { records })
  },

  async updateAttendance(id: number, status: string): Promise<Attendance> {
    return api.patch<Attendance>(`/attendance/${id}`, { status })
  },

  // ==================== Statistics ====================
  async getGroupStatistics(groupId: number): Promise<{
    average_gpa: number
    attendance_rate: number
    top_students: StudentProfile[]
    subjects_performance: Record<string, number>
  }> {
    return api.get(`/groups/${groupId}/statistics`)
  },

  async getFacultyStatistics(facultyId: number): Promise<{
    total_students: number
    total_teachers: number
    average_gpa: number
    groups_count: number
  }> {
    return api.get(`/faculties/${facultyId}/statistics`)
  },
}

export default educationService
