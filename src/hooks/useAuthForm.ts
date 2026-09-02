import { useCallback, useState } from 'react'

export type FormErrors<T> = Partial<Record<keyof T, string>>

type Validator<T> = (values: T) => FormErrors<T>

export function useAuthForm<T extends Record<string, string>>(
  initialValues: T,
  validate: Validator<T>,
) {
  const [values, setValues] = useState<T>(initialValues)
  const [errors, setErrors] = useState<FormErrors<T>>({})

  const updateField = useCallback(
    <K extends keyof T>(field: K, value: T[K]) => {
      setValues((current) => ({ ...current, [field]: value }))
      setErrors((current) => {
        if (!current[field]) return current
        const next = { ...current }
        delete next[field]
        return next
      })
    },
    [],
  )

  const fillValues = useCallback((nextValues: T) => {
    setValues(nextValues)
    setErrors({})
  }, [])

  const validateField = useCallback(
    (field: keyof T) => {
      const nextError = validate(values)[field]
      setErrors((current) => ({ ...current, [field]: nextError }))
    },
    [validate, values],
  )

  const validateForm = useCallback(() => {
    const nextErrors = validate(values)
    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }, [validate, values])

  return {
    values,
    errors,
    updateField,
    fillValues,
    validateField,
    validateForm,
  }
}
