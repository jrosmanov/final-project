import type { Request, Response } from 'express'
import { validate } from '../middlewares/validate.middleware'
import * as adminService from '../services/admin.service'
import * as platformService from '../services/platform.service'
import {
  createCompanySchema,
  permissionsSchema,
  updateCompanySchema,
} from '../validators/company.schema'
import { auditSchema, settingsSchema } from '../validators/platform.schema'

export async function listCompanies(_req: Request, res: Response) {
  res.json(await adminService.listCompanies())
}

export async function createCompany(req: Request, res: Response) {
  const input = validate(createCompanySchema, req.body)
  res.status(201).json(await adminService.createCompany(input))
}

export async function updateCompany(req: Request, res: Response) {
  const input = validate(updateCompanySchema, req.body)
  res.json(await adminService.updateCompany(req.params.id, input))
}

export async function deleteCompany(req: Request, res: Response) {
  res.json(await adminService.deleteCompany(req.params.id))
}

export async function resetPassword(req: Request, res: Response) {
  res.json(await adminService.resetCompanyPassword(req.params.id))
}

export async function toggleStatus(req: Request, res: Response) {
  res.json(await adminService.toggleCompanyStatus(req.params.id))
}

export async function updatePermissions(req: Request, res: Response) {
  const input = validate(permissionsSchema, req.body)
  res.json(await adminService.updateCompanyPermissions(req.params.id, input))
}

export async function listEvents(_req: Request, res: Response) {
  res.json(await adminService.listAllEvents())
}

export async function getEvent(req: Request, res: Response) {
  res.json(await adminService.getEvent(req.params.id))
}

export async function listParticipants(_req: Request, res: Response) {
  res.json(await adminService.listAllParticipants())
}

export async function listUsers(_req: Request, res: Response) {
  res.json(await adminService.listAllUsers())
}

export async function deleteUser(req: Request, res: Response) {
  res.json(await adminService.deleteUser(req.params.id))
}

export async function listTickets(_req: Request, res: Response) {
  res.json(await adminService.listAllTickets())
}

export async function listStands(_req: Request, res: Response) {
  res.json(await adminService.listAllStands())
}

export async function listSupporters(_req: Request, res: Response) {
  res.json(await adminService.listAllSupporters())
}

export async function getFinancials(_req: Request, res: Response) {
  res.json(await adminService.getFinancials())
}

export async function getStats(_req: Request, res: Response) {
  res.json(await adminService.getStats())
}

export async function listAudit(_req: Request, res: Response) {
  res.json(await platformService.listAudit())
}

export async function createAudit(req: Request, res: Response) {
  const input = validate(auditSchema, req.body)
  res
    .status(201)
    .json(
      await platformService.recordAudit(
        input.action,
        input.actor,
        input.target,
        input.level,
      ),
    )
}

export async function updateSettings(req: Request, res: Response) {
  const input = validate(settingsSchema, req.body)
  res.json(await platformService.updateSettings(input))
}
