import { AuthorityEntry } from '../types';

export const DEFAULT_AUTHORITIES_CRSC_LIST: AuthorityEntry[] = [
  {
    id: 'crsc_coord',
    name: 'Mirian Barrocal Tardim Collete',
    role: 'Coordenadora da Coordenadoria de Reintegração Social e Cidadania (CRSC)',
  },
  {
    id: 'crsc_dpma',
    name: '[Nome a preencher]',
    role: 'Diretor(a) do Departamento de Penas e Medidas Alternativas (DPMA / CRSC)',
  },
  {
    id: 'crsc_daef',
    name: '[Nome a preencher]',
    role: 'Diretor(a) do Departamento de Atenção ao Egresso e Família (DAEF / CRSC)',
  },
  {
    id: 'crsc_cte',
    name: '[Nome a preencher]',
    role: 'Diretor(a) do Centro de Trabalho e Educação (CTE / CRSC)',
  },
  {
    id: 'crsc_cpma',
    name: '[Nome a preencher]',
    role: 'Diretor(a) Técnico(a) da Central de Penas e Medidas Alternativas (CPMA)',
  },
  {
    id: 'crsc_caef',
    name: '[Nome a preencher]',
    role: 'Diretor(a) Técnico(a) do Centro de Atendimento ao Egresso e Família (CAEF)',
  },
  {
    id: 'crsc_ecom',
    name: '[Nome a preencher]',
    role: 'Chefe / Representante da Equipe de Comunicação da CRSC (Ecom)',
  },
];

export const DEFAULT_AUTHORITIES_OFICIAL_LIST: AuthorityEntry[] = [
  {
    id: 'of_gov',
    name: 'Tarcísio de Freitas',
    role: 'Governador do Estado de São Paulo',
  },
  {
    id: 'of_sec_sap',
    name: 'Marcello Streifinger',
    role: 'Secretário de Estado da Administração Penitenciária (SAP)',
  },
  {
    id: 'of_sec_exec',
    name: 'Marco Antônio Severo Silva',
    role: 'Secretário Executivo da Administração Penitenciária',
  },
  {
    id: 'of_dg_pp',
    name: 'Rodrigo Santos Andrade',
    role: 'Diretor-Geral da Polícia Penal do Estado de São Paulo',
  },
  {
    id: 'of_dga_pp',
    name: 'Odirlei Arruda de Lima',
    role: 'Diretor-Geral Adjunto da Polícia Penal do Estado de São Paulo',
  },
  {
    id: 'of_coord_crsc',
    name: 'Mirian Barrocal Tardim Collete',
    role: 'Coordenadora da CRSC',
  },
  {
    id: 'of_prefeito',
    name: '[Nome a preencher]',
    role: 'Prefeito(a) Municipal',
  },
  {
    id: 'of_dir_unidade',
    name: '[Nome a preencher]',
    role: 'Diretor(a) Técnico(a) da Unidade Prisional',
  },
  {
    id: 'of_juiz_vec',
    name: '[Nome a preencher]',
    role: 'Juiz(a) Titular da Vara de Execuções Criminais',
  },
  {
    id: 'of_mp_def',
    name: '[Nome a preencher]',
    role: 'Representante do Ministério Público / Defensoria Pública',
  },
];

export function parseAuthorityEntries(
  raw: unknown,
  fallback: AuthorityEntry[]
): AuthorityEntry[] {
  let list: unknown = raw;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return fallback;
    try {
      list = JSON.parse(trimmed);
    } catch {
      return fallback;
    }
  }

  if (!Array.isArray(list)) {
    return fallback;
  }

  const normalized = list
    .filter((item) => item && typeof item === 'object')
    .map((item: any, idx: number) => ({
      id: String(item.id || `auth_${idx}_${Math.random().toString(36).slice(2, 7)}`),
      name: String(item.name ?? '').trim(),
      role: String(item.role ?? '').trim(),
    }))
    .filter((item) => item.name.length > 0 || item.role.length > 0);

  return normalized;
}

export function serializeAuthorityEntries(entries: AuthorityEntry[]): string {
  return JSON.stringify(entries);
}

export function formatAuthorityLine(entry: Pick<AuthorityEntry, 'name' | 'role'>): string {
  const cleanName = entry.name.trim();
  const cleanRole = entry.role.trim();
  if (cleanName && cleanRole) {
    return `${cleanName} – ${cleanRole}`;
  }
  return cleanName || cleanRole;
}
