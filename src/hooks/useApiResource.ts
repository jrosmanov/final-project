import { useCallback, useEffect, useState } from 'react'
import { ApiError } from '@/services/api'

interface ResourceState<T> {
  data: T | null
  loading: boolean
  error: string | null
}

/**
 * Loads an API resource and exposes a manual `reload`.
 * `deps` behaves like a useEffect dependency list.
 */
export function useApiResource<T>(
  loader: (signal: AbortSignal) => Promise<T>,
  deps: unknown[] = [],
  options: { enabled?: boolean } = {},
) {
  const enabled = options.enabled ?? true
  const [state, setState] = useState<ResourceState<T>>({
    data: null,
    loading: enabled,
    error: null,
  })
  const [nonce, setNonce] = useState(0)

  const reload = useCallback(() => setNonce((value) => value + 1), [])

  useEffect(() => {
    if (!enabled) {
      setState({ data: null, loading: false, error: null })
      return
    }

    const controller = new AbortController()
    let active = true

    setState((current) => ({ ...current, loading: true, error: null }))

    loader(controller.signal)
      .then((data) => {
        if (active) setState({ data, loading: false, error: null })
      })
      .catch((error: unknown) => {
        if (!active || (error as Error)?.name === 'AbortError') return
        setState({
          data: null,
          loading: false,
          error:
            error instanceof ApiError
              ? error.message
              : 'Məlumatları yükləmək mümkün olmadı.',
        })
      })

    return () => {
      active = false
      controller.abort()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, nonce, enabled])

  return {
    ...state,
    reload,
    setData: (data: T) => setState({ data, loading: false, error: null }),
  }
}
