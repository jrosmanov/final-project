import { ZodError, type output, type ZodTypeAny } from 'zod'
import { badRequest } from '../lib/http-error'

/**
 * Parses an unknown payload with a Zod schema and converts validation
 * failures into a 400 response with per-field details.
 */
export function validate<TSchema extends ZodTypeAny>(
  schema: TSchema,
  payload: unknown,
): output<TSchema> {
  try {
    return schema.parse(payload)
  } catch (error) {
    if (error instanceof ZodError) {
      throw badRequest(
        'Göndərilən məlumat düzgün deyil.',
        error.issues.map((issue) => ({
          field: issue.path.join('.'),
          message: issue.message,
        })),
      )
    }
    throw error
  }
}
