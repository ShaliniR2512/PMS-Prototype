/* Per-tab session (sessionStorage): which portal and which persona this tab is using.
   Lets tab A act as a Manager and tab B as an Employee on the same shared data. */
import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'

export type Portal = 'ERP' | 'ESS'

interface Session {
  portal: Portal | null
  userId: string | null
  sidebarPinned: boolean
  signIn: (portal: Portal, userId: string) => void
  signOut: () => void
  setPinned: (v: boolean) => void
}

export const useSession = create<Session>()(
  persist(
    (set) => ({
      portal: null,
      userId: null,
      sidebarPinned: false,
      signIn: (portal, userId) => set({ portal, userId }),
      signOut: () => set({ portal: null, userId: null }),
      setPinned: (v) => set({ sidebarPinned: v }),
    }),
    { name: 'pms-session', storage: createJSONStorage(() => sessionStorage) },
  ),
)
