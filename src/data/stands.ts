export type StandCategory =
  'Texnologiya' | 'Kənd Təsərrüfatı' | 'Reklam' | 'Maliyyə & B2B'

export type StandHall = string

export interface StandRecord {
  id: string
  standId?: string
  eventId: string
  company: string
  initials: string
  category: StandCategory
  hall: StandHall
  description: string
  products: string[]
  website: string
  participantId?: string | null
  representative: {
    name: string
    role: string
    email: string
    phone: string
  }
}

export const standCategories: StandCategory[] = [
  'Texnologiya',
  'Kənd Təsərrüfatı',
  'Reklam',
  'Maliyyə & B2B',
]

/** Hall names now come from the backend; this is only a display fallback. */
export const defaultStandHalls: StandHall[] = ['Zal A', 'Zal B']

export function hallsFromStands(stands: StandRecord[]): StandHall[] {
  const halls = [...new Set(stands.map((stand) => stand.hall).filter(Boolean))]
  return halls.length > 0 ? halls.sort() : defaultStandHalls
}
