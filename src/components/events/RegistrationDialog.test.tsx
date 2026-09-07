import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { EventRecord, EventTicketType } from '@/data/events'
import { RegistrationDialog } from '@/components/events/RegistrationDialog'
import { meApi, publicApi } from '@/services/api'
import { redirectToPayment } from '@/utils/paymentResult'

vi.mock('motion/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('motion/react')>()
  return {
    ...actual,
    useReducedMotion: () => true,
    AnimatePresence: ({ children }: { children: ReactNode }) => <>{children}</>,
  }
})

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ refresh: vi.fn(() => undefined) }),
}))

vi.mock('@/services/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/api')>()
  return {
    ...actual,
    meApi: { ...actual.meApi, register: vi.fn(), updateProfile: vi.fn() },
    publicApi: { ...actual.publicApi, eventTicketTypes: vi.fn() },
  }
})

vi.mock('@/utils/paymentResult', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/utils/paymentResult')>()
  return { ...actual, redirectToPayment: vi.fn() }
})

const registerMock = vi.mocked(meApi.register)
const ticketTypesMock = vi.mocked(publicApi.eventTicketTypes)
const redirectMock = vi.mocked(redirectToPayment)

function makeEvent(title = 'Baku Tech Summit'): EventRecord {
  return {
    eventId: 'event-1',
    id: 'event-1',
    title,
    category: 'Tech',
    status: 'active',
    pricing: 'paid',
    price: 49,
    priceLabel: '₼49',
    dateLabel: '12 Sentyabr',
    timeLabel: '10:00',
    venue: 'Bakı Ekspo',
    location: 'Bakı',
    organizer: 'Company A',
    organizerDetail: '',
    banner: '',
    bannerAlt: '',
    shortDescription: '',
    description: [],
    agenda: [],
    speakers: [],
  } as unknown as EventRecord
}

function makeTicket(overrides: Partial<EventTicketType> = {}): EventTicketType {
  return {
    id: 'tier-1',
    eventId: 'event-1',
    name: 'Standard',
    price: 49,
    privileges: [],
    allocation: 100,
    issued: 0,
    remaining: 100,
    soldOut: false,
    ...overrides,
  }
}

function renderDialog(event: EventRecord) {
  return render(
    <RegistrationDialog
      event={event}
      open
      onOpenChange={() => undefined}
    />,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

afterEach(() => {
  cleanup()
})

async function registerGuestPaidFlow(created: Partial<MyReg>) {
  ticketTypesMock.mockResolvedValue([makeTicket()])
  registerMock.mockResolvedValue(created as never)
  renderDialog(makeEvent())

  // Pick the paid ticket and continue.
  await screen.findByText('Standard')
  fireEvent.click(screen.getByText('Standard'))
  fireEvent.click(screen.getAllByRole('button', { name: /Davam et/ }).at(-1)!)

  // Guest choice.
  fireEvent.click(await screen.findByRole('button', { name: /Qonaq Kimi Qoşul/ }))

  // Details: valid email then continue.
  fireEvent.change(screen.getByPlaceholderText('ad@numune.az'), {
    target: { value: 'john@example.com' },
  })
  fireEvent.click(screen.getAllByRole('button', { name: /Davam et/ }).at(-1)!)

  // Payment (Epoint) step.
  expect(await screen.findByText('Epoint ödənişi')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: /Ödənişə keç/ }))
}

interface MyReg {
  id: string
  paymentUrl: string | null
  paymentStatus: string
}

describe('RegistrationDialog Epoint redirect', () => {
  it('a paid registration redirects to the exact backend-provided paymentUrl', async () => {
    await registerGuestPaidFlow({
      id: 'reg-1',
      paymentUrl: 'https://epoint.example/checkout/order-1',
      paymentStatus: 'pending',
    })

    await waitFor(() => {
      expect(redirectMock).toHaveBeenCalledWith(
        'https://epoint.example/checkout/order-1',
      )
    })
    expect(registerMock).toHaveBeenCalledWith(
      expect.objectContaining({
        eventId: 'event-1',
        ticketTypeId: 'tier-1',
        registrationType: 'guest',
        email: 'john@example.com',
      }),
    )
  })

  it('a paid registration with a missing paymentUrl is treated as an error, never redirected', async () => {
    await registerGuestPaidFlow({
      id: 'reg-1',
      paymentUrl: null,
      paymentStatus: 'pending',
    })

    await waitFor(() => {
      expect(
        screen.getByText(
          'Ödəniş sessiyası yaradıla bilmədi. Bir az sonra yenidən cəhd edin.',
        ),
      ).toBeInTheDocument()
    })
    expect(redirectMock).not.toHaveBeenCalled()
  })

  it('a free registration confirms without any redirect', async () => {
    const freeEvent = makeEvent('Free Event')
    const freeTicket = makeTicket({ id: 'tier-free', name: 'Pulsuz', price: 0 })
    ticketTypesMock.mockResolvedValue([freeTicket])
    registerMock.mockResolvedValue({
      id: 'reg-free',
      paymentUrl: null,
      paymentStatus: 'not_required',
      qrToken: 'qr',
      ticketCode: 'FREE-1',
    } as never)
    renderDialog(freeEvent)

    const freeLabels = await screen.findAllByText('Pulsuz')
    const tierButton = freeLabels
      .map((el) => el.closest('button'))
      .find(Boolean)!
    fireEvent.click(tierButton)
    fireEvent.click(screen.getAllByRole('button', { name: /Davam et/ }).at(-1)!)

    fireEvent.click(await screen.findByRole('button', { name: /Qonaq Kimi Qoşul/ }))

    fireEvent.change(screen.getByPlaceholderText('ad@numune.az'), {
      target: { value: 'john@example.com' },
    })
    fireEvent.click(screen.getAllByRole('button', { name: /Davam et/ }).at(-1)!)

    // Confirmation screen, no payment step, no redirect.
    expect(await screen.findByText('Qeydiyyatınız təsdiqləndi')).toBeInTheDocument()
    expect(screen.queryByText('Ödənişə keç')).not.toBeInTheDocument()
    expect(redirectMock).not.toHaveBeenCalled()
  })
})