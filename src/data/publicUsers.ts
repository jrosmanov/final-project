export type PublicUserRole = string

export interface PublicUserEvent {
  id: string
  title: string
  date: string
  venue: string
  status: 'İştirak edib' | 'Qeydiyyatdan keçib'
}

export interface PublicUserProfile {
  id: string
  name: string
  username: string
  initials: string
  role: PublicUserRole
  age: number
  company: string
  location: string
  bio: string
  portalRole?: 'guest' | 'participant'
  socials: {
    linkedin: string
    github: string
    instagram: string
    facebook: string
  }
  events: PublicUserEvent[]
  activeStand: {
    company: string
    standId: string
    hall: string
    focus: string
  } | null
}
