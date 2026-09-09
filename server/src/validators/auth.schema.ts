import { z } from 'zod'
import { professionalRoleSchema } from '../domain/professional-role'

export const registerSchema = z.object({
  nameSurname: z.string().trim().min(3),
  username: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9._]{3,24}$/, 'İstifadəçi adı 3-24 simvol olmalıdır.'),
  email: z
    .string()
    .trim()
    .max(191)
    .email('Düzgün email ünvanı daxil edin.')
    .toLowerCase(),
  password: z
    .string()
    .min(8)
    .regex(/[a-zA-Z]/)
    .regex(/\d/),
  age: z.coerce.number().int().min(16).max(100),
  role: professionalRoleSchema,
  bio: z.string().trim().min(20),
  company: z.string().trim().optional().default(''),
  location: z.string().trim().optional().default('Bakı, Azərbaycan'),
  linkedin: z.string().trim().url(),
  github: z.string().trim().url().or(z.literal('')).optional().default(''),
  instagram: z.string().trim().url().or(z.literal('')).optional().default(''),
  facebook: z.string().trim().url().or(z.literal('')).optional().default(''),
})

export const loginSchema = z.object({
  username: z.string().trim().min(1),
  password: z.string().min(1),
})

export const supporterLoginSchema = z.object({
  id: z.string().trim().min(1),
  password: z.string().min(1),
})

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z
    .string()
    .min(8)
    .regex(/[a-zA-Z]/)
    .regex(/\d/),
})

export type RegisterInput = z.infer<typeof registerSchema>
export type LoginInput = z.infer<typeof loginSchema>
export type SupporterLoginInput = z.infer<typeof supporterLoginSchema>
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>
