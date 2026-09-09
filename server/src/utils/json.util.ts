/** Convert a JSON-backed Prisma field into the string-array API shape. */
export function jsonStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : []
}
