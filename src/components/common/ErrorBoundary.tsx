import { Component, type ErrorInfo, type ReactNode } from 'react'

interface ErrorBoundaryProps {
  children: ReactNode
}

interface ErrorBoundaryState {
  hasError: boolean
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Unhandled application error', error, info.componentStack)
  }

  private handleRetry = () => {
    this.setState({ hasError: false })
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="bg-deep grid min-h-screen place-items-center p-6 text-white">
          <section className="border-cyan/25 bg-brand/40 shadow-glow max-w-md rounded-[1.75rem] border p-8 backdrop-blur-2xl">
            <p className="text-cyan text-xs font-semibold tracking-[0.18em] uppercase">
              Sistem xətası
            </p>
            <h1 className="font-display mt-3 text-3xl font-semibold tracking-tight">
              Səhifə gözlənilməz xəta ilə qarşılaşdı.
            </h1>
            <p className="text-cyan/80 mt-3 leading-7">
              Səhifəni yenidən göstərməyə çalışın. Problem davam edərsə, xəta
              hesabatını yoxlayın.
            </p>
            <button
              type="button"
              className="from-logo to-accent mt-6 rounded-full bg-gradient-to-r px-5 py-3 font-semibold text-white transition-transform hover:-translate-y-0.5"
              onClick={this.handleRetry}
            >
              Yenidən cəhd et
            </button>
          </section>
        </main>
      )
    }

    return this.props.children
  }
}
