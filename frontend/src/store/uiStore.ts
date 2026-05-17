import { create } from 'zustand'

interface UIState {
  sidebarOpen: boolean
  sidebarCollapsed: boolean
  darkMode: boolean
  activeModal: string | null
  modalData: unknown

  // Actions
  toggleSidebar: () => void
  setSidebarOpen: (open: boolean) => void
  toggleSidebarCollapse: () => void
  toggleDarkMode: () => void
  setDarkMode: (dark: boolean) => void
  openModal: (modalId: string, data?: unknown) => void
  closeModal: () => void
}

export const useUIStore = create<UIState>((set, get) => ({
  sidebarOpen: true,
  sidebarCollapsed: false,
  darkMode: typeof window !== 'undefined'
    ? localStorage.getItem('darkMode') === 'true'
    : false,
  activeModal: null,
  modalData: null,

  toggleSidebar: () => {
    set({ sidebarOpen: !get().sidebarOpen })
  },

  setSidebarOpen: (open: boolean) => {
    set({ sidebarOpen: open })
  },

  toggleSidebarCollapse: () => {
    set({ sidebarCollapsed: !get().sidebarCollapsed })
  },

  toggleDarkMode: () => {
    const newDarkMode = !get().darkMode
    set({ darkMode: newDarkMode })
    localStorage.setItem('darkMode', String(newDarkMode))

    if (newDarkMode) {
      document.documentElement.classList.add('dark')
    } else {
      document.documentElement.classList.remove('dark')
    }
  },

  setDarkMode: (dark: boolean) => {
    set({ darkMode: dark })
    localStorage.setItem('darkMode', String(dark))

    if (dark) {
      document.documentElement.classList.add('dark')
    } else {
      document.documentElement.classList.remove('dark')
    }
  },

  openModal: (modalId: string, data?: unknown) => {
    set({ activeModal: modalId, modalData: data })
  },

  closeModal: () => {
    set({ activeModal: null, modalData: null })
  },
}))

// Initialize dark mode on load
if (typeof window !== 'undefined') {
  const isDark = localStorage.getItem('darkMode') === 'true'
  if (isDark) {
    document.documentElement.classList.add('dark')
  }
}
