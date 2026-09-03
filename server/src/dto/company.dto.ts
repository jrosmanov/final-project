/** Company -> API response mappers. */
import type { Company } from '@prisma/client'
import { formatDateLabel } from '../utils/format.util'

export function toCompanyProfile(company: Company) {
  return {
    organization: company.name,
    legalName: company.legalName,
    email: company.contactEmail,
    phone: company.phone,
    website: company.website,
    address: company.address,
    description: company.description,
    logoDataUrl: company.logoDataUrl,
  }
}

export function toManagedCompany(company: Company) {
  return {
    id: company.id,
    name: company.name,
    contactEmail: company.contactEmail,
    logoDataUrl: company.logoDataUrl,
    industry: company.industry,
    plan: company.plan,
    username: company.username,
    password: company.passwordPlain ?? '',
    status: company.status,
    createdAt: formatDateLabel(company.createdAt.toISOString().slice(0, 10)),
    permissions: {
      allowPaidTickets: company.allowPaidTickets,
      maxEventCount: company.maxEventCount,
      maxStandsPerEvent: company.maxStandsPerEvent,
      allowStandMeetings: company.allowStandMeetings,
      allowGuestNetworking: company.allowGuestNetworking,
      commissionRate: company.commissionRate,
    },
  }
}
