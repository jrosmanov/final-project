import { publicApi } from '@/services/api'

export interface ContactRequest {
  name: string
  email: string
  event: string
}

/** Sends a landing-page enquiry to the backend. */
export async function submitContactRequest(
  request: ContactRequest,
): Promise<{ ok: true }> {
  return publicApi.contact({
    name: request.name,
    email: request.email,
    message: request.event,
  })
}
