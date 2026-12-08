import type { ObjectId } from "mongodb";

export interface UserDoc {
  _id: ObjectId;
  email: string;
  passwordHash: string;
  /** Nome de exibição, preenchido em "Minha conta". */
  name?: string;
  /** Sessões emitidas antes disso deixam de valer (troca/redefinição de senha). */
  passwordChangedAt?: Date;
  /** Sessões emitidas antes disso deixam de valer ("encerrar sessões" no admin). */
  sessionsRevokedAt?: Date;
  /** Conta bloqueada pelo admin: não entra nem mantém sessão. */
  blockedAt?: Date;
  lastLoginAt?: Date;
  /** Quando aceitou os Termos de uso e a Política de privacidade, e qual versão (ver src/lib/legal.ts). */
  termsAcceptedAt?: Date;
  termsVersion?: string;
  /** Todos os aceites registrados, do mais antigo ao mais recente (prova do consentimento por versão). */
  termsAcceptances?: { version: string; acceptedAt: Date; via: "cadastro" | "conta" | "email" }[];
  /** Último aviso por e-mail de atualização dos termos: para qual versão, quando foi enviado e se o link foi aberto. */
  termsNotice?: { version: string; sentAt: Date; openedAt?: Date };
  /** Quando o e-mail de boas-vindas foi enviado (ausente = ainda não recebeu). */
  welcomeEmailSentAt?: Date;
  createdAt: Date;
  updatedAt?: Date;
}

export interface PasswordResetDoc {
  _id: ObjectId;
  userId: ObjectId;
  /** SHA-256 do token; o token em si só existe no link enviado por e-mail. */
  tokenHash: string;
  expiresAt: Date;
  usedAt?: Date;
  createdAt: Date;
}

/** seed = catálogo inicial, admin = cadastrado no painel, user = sugerido por usuário */
export type PoliticianSource = "seed" | "admin" | "user";

export interface PoliticianDoc {
  _id: ObjectId;
  name: string;
  normalizedName: string;
  party?: string;
  uf?: string;
  photoUrl?: string;
  source: PoliticianSource;
  /** Cargo atual quando importada de dados abertos (ex.: "Deputado(a) federal"). */
  office?: string;
  /** Origem nos dados abertos (ex.: "camara:204534", "senado:5672"). */
  externalRef?: string;
  createdBy?: ObjectId;
  createdAt: Date;
  updatedAt?: Date;
  /** Nomes normalizados de figuras que foram mescladas nesta (a busca e o cadastro caem aqui). */
  aliases?: string[];
}

export interface TeamDoc {
  _id: ObjectId;
  userId: ObjectId;
  shareId: string;
  isPublic: boolean;
  picks: Record<string, ObjectId>;
  createdAt: Date;
  updatedAt: Date;
}

/** Versão serializável de um político, segura para enviar ao client. */
export interface PoliticianDTO {
  id: string;
  name: string;
  party?: string;
  uf?: string;
  photoUrl?: string;
  source: PoliticianSource;
  office?: string;
}

export function toPoliticianDTO(p: PoliticianDoc): PoliticianDTO {
  return {
    id: p._id.toHexString(),
    name: p.name,
    party: p.party,
    uf: p.uf,
    photoUrl: p.photoUrl,
    source: p.source,
    ...(p.office ? { office: p.office } : {}),
  };
}
