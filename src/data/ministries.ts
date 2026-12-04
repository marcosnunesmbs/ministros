// Ministérios do governo Lula 3, com Justiça e Segurança Pública como pastas separadas (39 no total).
// Revise contra https://www.gov.br/planalto/pt-br/conheca-a-presidencia/ministros caso a estrutura mude.

export type MinistryArea =
  | "Núcleo do governo"
  | "Economia e gestão"
  | "Infraestrutura e produção"
  | "Social"
  | "Direitos e cidadania"
  | "Estado e soberania";

export interface Ministry {
  slug: string;
  name: string;
  area: MinistryArea;
}

export const MINISTRY_AREAS: MinistryArea[] = [
  "Núcleo do governo",
  "Economia e gestão",
  "Infraestrutura e produção",
  "Social",
  "Direitos e cidadania",
  "Estado e soberania",
];

export const MINISTRIES: Ministry[] = [
  // Núcleo do governo
  { slug: "casa-civil", name: "Casa Civil", area: "Núcleo do governo" },
  { slug: "secretaria-geral", name: "Secretaria-Geral da Presidência", area: "Núcleo do governo" },
  { slug: "relacoes-institucionais", name: "Secretaria de Relações Institucionais", area: "Núcleo do governo" },
  { slug: "secom", name: "Secretaria de Comunicação Social", area: "Núcleo do governo" },
  { slug: "gsi", name: "Gabinete de Segurança Institucional", area: "Núcleo do governo" },
  { slug: "agu", name: "Advocacia-Geral da União", area: "Núcleo do governo" },
  { slug: "cgu", name: "Controladoria-Geral da União", area: "Núcleo do governo" },

  // Economia e gestão
  { slug: "fazenda", name: "Fazenda", area: "Economia e gestão" },
  { slug: "planejamento", name: "Planejamento e Orçamento", area: "Economia e gestão" },
  { slug: "gestao", name: "Gestão e Inovação em Serviços Públicos", area: "Economia e gestão" },
  { slug: "mdic", name: "Desenvolvimento, Indústria, Comércio e Serviços", area: "Economia e gestão" },
  { slug: "empreendedorismo", name: "Empreendedorismo, Microempresa e Empresa de Pequeno Porte", area: "Economia e gestão" },
  { slug: "trabalho", name: "Trabalho e Emprego", area: "Economia e gestão" },
  { slug: "previdencia", name: "Previdência Social", area: "Economia e gestão" },

  // Infraestrutura e produção
  { slug: "agricultura", name: "Agricultura e Pecuária", area: "Infraestrutura e produção" },
  { slug: "desenvolvimento-agrario", name: "Desenvolvimento Agrário e Agricultura Familiar", area: "Infraestrutura e produção" },
  { slug: "pesca", name: "Pesca e Aquicultura", area: "Infraestrutura e produção" },
  { slug: "minas-energia", name: "Minas e Energia", area: "Infraestrutura e produção" },
  { slug: "transportes", name: "Transportes", area: "Infraestrutura e produção" },
  { slug: "portos-aeroportos", name: "Portos e Aeroportos", area: "Infraestrutura e produção" },
  { slug: "cidades", name: "Cidades", area: "Infraestrutura e produção" },
  { slug: "integracao", name: "Integração e Desenvolvimento Regional", area: "Infraestrutura e produção" },
  { slug: "comunicacoes", name: "Comunicações", area: "Infraestrutura e produção" },
  { slug: "ciencia-tecnologia", name: "Ciência, Tecnologia e Inovação", area: "Infraestrutura e produção" },
  { slug: "meio-ambiente", name: "Meio Ambiente e Mudança do Clima", area: "Infraestrutura e produção" },
  { slug: "turismo", name: "Turismo", area: "Infraestrutura e produção" },

  // Social
  { slug: "educacao", name: "Educação", area: "Social" },
  { slug: "saude", name: "Saúde", area: "Social" },
  { slug: "desenvolvimento-social", name: "Desenvolvimento e Assistência Social, Família e Combate à Fome", area: "Social" },
  { slug: "cultura", name: "Cultura", area: "Social" },
  { slug: "esporte", name: "Esporte", area: "Social" },

  // Direitos e cidadania
  { slug: "direitos-humanos", name: "Direitos Humanos e Cidadania", area: "Direitos e cidadania" },
  { slug: "mulheres", name: "Mulheres", area: "Direitos e cidadania" },
  { slug: "igualdade-racial", name: "Igualdade Racial", area: "Direitos e cidadania" },
  { slug: "povos-indigenas", name: "Povos Indígenas", area: "Direitos e cidadania" },

  // Estado e soberania
  // O slug "justica" foi mantido: escolhas antigas de "Justiça e Segurança Pública" passam a valer para Justiça.
  { slug: "justica", name: "Justiça", area: "Estado e soberania" },
  { slug: "seguranca-publica", name: "Segurança Pública", area: "Estado e soberania" },
  { slug: "defesa", name: "Defesa", area: "Estado e soberania" },
  { slug: "relacoes-exteriores", name: "Relações Exteriores", area: "Estado e soberania" },
];

export const MINISTRY_BY_SLUG: Record<string, Ministry> = Object.fromEntries(
  MINISTRIES.map((m) => [m.slug, m]),
);

export function isMinistrySlug(slug: string): boolean {
  return Object.prototype.hasOwnProperty.call(MINISTRY_BY_SLUG, slug);
}
