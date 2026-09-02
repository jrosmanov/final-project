import { use } from 'react'
import { AppContext } from '@/context/AppContext'

export function useAppContext() {
  const context = use(AppContext)
  if (!context) throw new Error('useAppContext must be used within AppProvider')
  return context
}
