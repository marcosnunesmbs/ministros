import { z } from "zod";
import { findParty } from "@/data/parties";

export const signupSchema = z
  .object({
    email: z.email("E-mail inválido").trim().toLowerCase().max(254),
    password: z
      .string()
      .min(8, "A senha precisa ter pelo menos 8 caracteres")
      .max(128, "Senha longa demais"),
    confirmPassword: z.string(),
    acceptTerms: z.literal("on", { message: "Para criar a conta, aceite os Termos de uso e a Política de privacidade." }),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: "As senhas não conferem",
    path: ["confirmPassword"],
  });

export const loginSchema = z.object({
  email: z.email("E-mail inválido").trim().toLowerCase().max(254),
  password: z.string().min(1, "Informe a senha").max(128),
});

export const objectIdSchema = z.string().regex(/^[a-f0-9]{24}$/i, "ID inválido");

export const searchSchema = z.string().trim().max(80);

const emptyToUndefined = z.literal("").transform(() => undefined);

export const photoUrlSchema = z
  .url({ protocol: /^https?$/, message: "URL da foto inválida (use http:// ou https://)" })
  .trim()
  .max(500, "URL da foto longa demais")
  .optional()
  .or(emptyToUndefined);

export const politicianInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, "Nome muito curto")
    .max(80, "Nome muito longo")
    .regex(/^[\p{L}\p{M}' .-]+$/u, "Use apenas letras, espaços, hífen, ponto ou apóstrofo"),
  // Só aceita partidos registrados no TSE (src/data/parties.ts); grava a sigla oficial.
  party: z
    .string()
    .trim()
    .max(60)
    .optional()
    .transform((v, ctx) => {
      if (!v) return undefined;
      const party = findParty(v);
      if (!party) {
        ctx.addIssue({ code: "custom", message: "Partido não está na lista de partidos registrados no TSE" });
        return z.NEVER;
      }
      return party.sigla;
    }),
  uf: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}$/, "UF inválida")
    .optional()
    .or(emptyToUndefined),
  photoUrl: photoUrlSchema,
});

export type PoliticianInput = z.infer<typeof politicianInputSchema>;

/** Sugestão feita por usuário comum: mesmo formato do cadastro do admin. */
export const suggestPoliticianSchema = politicianInputSchema;

const newPasswordSchema = z
  .string()
  .min(8, "A senha precisa ter pelo menos 8 caracteres")
  .max(128, "Senha longa demais");

export const forgotPasswordSchema = z.object({
  email: z.email("E-mail inválido").trim().toLowerCase().max(254),
});

export const resetPasswordSchema = z
  .object({
    token: z.string().regex(/^[A-Za-z0-9_-]{20,100}$/, "Link inválido"),
    password: newPasswordSchema,
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: "As senhas não conferem",
    path: ["confirmPassword"],
  });

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Informe a senha atual").max(128),
    password: newPasswordSchema,
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: "As senhas não conferem",
    path: ["confirmPassword"],
  })
  .refine((d) => d.password !== d.currentPassword, {
    message: "A nova senha precisa ser diferente da atual",
    path: ["password"],
  });

export const profileSchema = z.object({
  name: z
    .string()
    .trim()
    .max(80, "Nome muito longo")
    .refine((v) => v === "" || v.length >= 2, "Nome muito curto")
    .refine((v) => v === "" || /^[\p{L}\p{M}' .-]+$/u.test(v), "Use apenas letras, espaços, hífen, ponto ou apóstrofo")
    .transform((v) => v.replace(/\s+/g, " ") || undefined),
});
