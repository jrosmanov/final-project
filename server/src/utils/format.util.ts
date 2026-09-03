/** Derives the public catalogue status ('active' | 'upcoming' | 'past'). */
export function publicStatusFor(date: string, endDate: string) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const start = new Date(date || Date.now())
  const end = new Date(endDate || date || Date.now())
  start.setHours(0, 0, 0, 0)
  end.setHours(23, 59, 59, 999)

  if (Number.isNaN(start.getTime())) return 'upcoming'
  if (today > end) return 'past'
  if (today >= start) return 'active'
  return 'upcoming'
}

const MONTHS_AZ = [
  'yanvar',
  'fevral',
  'mart',
  'aprel',
  'may',
  'iyun',
  'iyul',
  'avqust',
  'sentyabr',
  'oktyabr',
  'noyabr',
  'dekabr',
]

export function formatDateLabel(date: string, endDate?: string) {
  if (!date) return ''
  const start = new Date(date)
  if (Number.isNaN(start.getTime())) return date

  const startDay = start.getDate()
  const startMonth = MONTHS_AZ[start.getMonth()]
  const startYear = start.getFullYear()

  if (endDate && endDate !== date) {
    const end = new Date(endDate)
    if (!Number.isNaN(end.getTime())) {
      const endMonth = MONTHS_AZ[end.getMonth()]
      if (startMonth === endMonth && startYear === end.getFullYear()) {
        return `${startDay}-${end.getDate()} ${startMonth} ${startYear}`
      }
      return `${startDay} ${startMonth} - ${end.getDate()} ${endMonth} ${end.getFullYear()}`
    }
  }

  return `${startDay} ${startMonth} ${startYear}`
}

export function relativeTimeAz(value: Date) {
  const diffMs = Date.now() - value.getTime()
  const minutes = Math.floor(diffMs / 60000)
  if (minutes < 1) return 'İndicə'
  if (minutes < 60) return `${minutes} dəq əvvəl`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} saat əvvəl`
  const days = Math.floor(hours / 24)
  if (days === 1) return 'Dünən'
  if (days < 30) return `${days} gün əvvəl`
  return formatDateLabel(value.toISOString().slice(0, 10))
}

/** '₼49' / '49 AZN' / 'Ödənişsiz' -> numeric amount. */
export function priceToAmount(price: string) {
  const match = price.replace(',', '.').match(/\d+(\.\d+)?/)
  return match ? Number(match[0]) : 0
}
