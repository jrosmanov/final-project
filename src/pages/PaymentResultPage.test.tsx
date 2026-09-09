import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'
import { act, cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import type { EventRecord } from '@/data/events'
import { PaymentResultPage } from '@/pages/PaymentResultPage'
import { meApi, type PaymentStatusInfo } from '@/services/api'
import { MAX_POLL_ATTEMPTS, POLL_INTERVAL_MS } from '@/utils/paymentResult'

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ account: { type: 'user', username: 'johndoe' } }),
}))

vi.mock('qrcode', () => ({
  toDataURL: vi.fn(() => Promise.resolve('data:image/png;base64,test')),
}))

vi.mock('@/services/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/api')>()
  return {
    ...actual,
    meApi: {
      ...actual.meApi,
      myEvents: vi.fn(),
      paymentStatus: vi.fn(),
    },
  }
})

const myEventsMock = vi.mocked(meApi.myEvents)
const paymentStatusMock = vi.mocked(meApi.paymentStatus)

const event = {
  id: 'event-1',
  title: 'Baku Tech Summit',
  dateLabel: '12 Sentyabr 2026',
  venue: 'Bakı Ekspo Mərkəzi',
} as unknown as EventRecord

function status(overrides: Partial<PaymentStatusInfo>): PaymentStatusInfo {
  return {
    registrationId: 'reg-1',
    registrationStatus: 'approved',
    registrationType: 'guest',
    paymentStatus: 'pending',
    paidAmount: 49,
    paymentOrderId: 'order-1',
    paidAt: null,
    updated: false,
    notApplicable: false,
    ...overrides,
  }
}

function renderPage(search = 'order_id=order-1') {
  return render(
    <MemoryRouter initialEntries={[`/payment-result?${search}`]}>
      <PaymentResultPage />
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  myEventsMock.mockResolvedValue([
    {
      registration: {
        id: 'reg-1',
        eventId: 'event-1',
        registrationType: 'guest',
        status: 'active-guest',
        ticketActive: true,
        ticketCode: 'EVT-001',
        qrToken: 'qr-token',
        ticketHolderName: 'John Doe',
        email: 'john@example.com',
        paymentOrderId: 'order-1',
        paymentStatus: 'pending',
      },
      event,
    },
  ])
})

afterEach(() => {
  cleanup()
})

describe('PaymentResultPage', () => {
  it('paid guest shows a successful ticket/QR state', async () => {
    paymentStatusMock.mockResolvedValue(status({ paymentStatus: 'paid' }))

    renderPage()

    expect(
      await screen.findByText('Ödəniş təsdiqləndi'),
    ).toBeInTheDocument()
    expect(screen.getByText('EVT-001')).toBeInTheDocument()
    // QR wrapper exists for a guest.
    expect(
      await screen.findByAltText('Baku Tech Summit giriş QR kodu'),
    ).toBeInTheDocument()
  })

  it('paid participant shows awaiting organizer approval without exposing the QR', async () => {
    myEventsMock.mockResolvedValue([
      {
        registration: {
          id: 'reg-1',
          eventId: 'event-1',
          registrationType: 'participant',
          status: 'participant-pending',
          ticketActive: false,
          ticketCode: '',
          qrToken: 'qr-token',
          ticketHolderName: 'John Doe',
          email: 'john@example.com',
          paymentOrderId: 'order-1',
          paymentStatus: 'pending',
        },
        event,
      },
    ])
    paymentStatusMock.mockResolvedValue(
      status({ paymentStatus: 'paid', registrationType: 'participant' }),
    )

    renderPage()

    expect(
      await screen.findByText(
        'Payment succeeded, but the registration still needs organizer approval.',
      ),
    ).toBeInTheDocument()
    // No QR is rendered before approval.
    expect(
      screen.queryByLabelText('Baku Tech Summit giriş QR kodu'),
    ).not.toBeInTheDocument()
  })

  it('failed stops polling and renders a failure state', async () => {
    paymentStatusMock.mockResolvedValue(status({ paymentStatus: 'failed' }))

    renderPage()

    expect(await screen.findByText('Ödəniş uğursuz oldu')).toBeInTheDocument()
    expect(paymentStatusMock).toHaveBeenCalledTimes(1)
  })

  it('refunded renders a refund state', async () => {
    paymentStatusMock.mockResolvedValue(status({ paymentStatus: 'refunded' }))

    renderPage()

    expect(await screen.findByText('Ödəniş geri qaytarılıb')).toBeInTheDocument()
  })

  it('a missing order is reported, not treated as paid', async () => {
    myEventsMock.mockResolvedValue([])
    renderPage('order_id=does-not-exist')

    expect(
      await screen.findByText('Ödəniş məlumatı tapılmadı'),
    ).toBeInTheDocument()
    expect(paymentStatusMock).not.toHaveBeenCalled()
  })
})

describe('PaymentResultPage polling (fake timers)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('pending keeps polling and does not display failed', async () => {
    paymentStatusMock.mockResolvedValue(status({ paymentStatus: 'pending' }))

    renderPage()
    await act(async () => {
      await Promise.resolve()
    })

    expect(paymentStatusMock).toHaveBeenCalledTimes(1)
    expect(screen.queryByText('Ödəniş uğursuz oldu')).not.toBeInTheDocument()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS)
    })

    expect(paymentStatusMock).toHaveBeenCalledTimes(2)
    expect(screen.queryByText('Ödəniş uğursuz oldu')).not.toBeInTheDocument()
  })

  it('reports a timeout (still confirming) instead of failed after the window', async () => {
    paymentStatusMock.mockResolvedValue(status({ paymentStatus: 'pending' }))

    renderPage()
    await act(async () => {
      await Promise.resolve()
    })

    await act(async () => {
      await vi.advanceTimersByTimeAsync(
        POLL_INTERVAL_MS * (MAX_POLL_ATTEMPTS - 1),
      )
    })

    expect(
      screen.getByText(
        'Payment status is still being confirmed. You can check your registration later.',
      ),
    ).toBeInTheDocument()
    expect(screen.queryByText('Ödəniş uğursuz oldu')).not.toBeInTheDocument()
  })
})
