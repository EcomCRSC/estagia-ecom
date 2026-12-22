import {
  AuditLogCategory,
  AuditLogEntry,
  AuthorityEntry,
  KnowledgeBase,
  KnowledgeRuleFieldKey,
} from '../types';
import {
  parseAuthorityEntries,
  serializeAuthorityEntries,
} from '../utils/authoritiesUtils';

export interface KnowledgeRuleFieldOption {
  key: KnowledgeRuleFieldKey;
  label: string;
  shortDesc: string;
}

export const KNOWLEDGE_RULE_FIELDS: KnowledgeRuleFieldOption[] = [
  {
    key: 'manual_geral',
    label: 'Manual Geral de Redação Institucional',
    shortDesc: 'Diretrizes globais, tom de voz, impessoalidade, LGPD e nomenclatura geral.',
  },
  {
    key: 'noticia_manual',
    label: 'Notícias — Manual Específico',
    shortDesc: 'Lide, pirâmide invertida, atribuição de falas e legendas de fotos.',
  },
  {
    key: 'noticia_formatacao',
    label: 'Notícias — Formatação Padrão',
    shortDesc: 'Fontes, tamanhos, alinhamento, estrutura de título, linha-fina e assinatura.',
  },
  {
    key: 'release_manual',
    label: 'Releases — Manual Específico',
    shortDesc: 'Critérios de pauta para imprensa, gancho e bloco de serviço.',
  },
  {
    key: 'release_formatacao',
    label: 'Releases — Formatação Padrão',
    shortDesc: 'Layout padrão para envio à imprensa e estrutura visual do documento.',
  },
  {
    key: 'cerimonial_manual',
    label: 'Cerimonial — Manual Específico',
    shortDesc: 'Sequência ritualística, abertura, composição de mesa e ordem de falas.',
  },
  {
    key: 'cerimonial_formatacao',
    label: 'Cerimonial — Formatação Padrão',
    shortDesc: 'Formatação de púlpito, marcação MC:, rubricas e espaçamentos.',
  },
  {
    key: 'arte_manual',
    label: 'Artes / Design — Manual Específico',
    shortDesc: 'Paleta de apoio, estilo gráfico, proibições e redação para peças.',
  },
  {
    key: 'arte_formatacao',
    label: 'Artes / Design — Formatação Padrão',
    shortDesc: 'Régua de logos, hierarquia de brasões, sangria, CMYK/RGB e dimensões.',
  },
  {
    key: 'autoridades_crsc',
    label: 'Autoridades da CRSC',
    shortDesc: 'Titulares, coordenadoria, departamentos e cargos internos da CRSC.',
  },
  {
    key: 'autoridades_oficial',
    label: 'Autoridades Externas (PPESP/SAP)',
    shortDesc: 'Cargos e titulares da Polícia Penal SP, SAP, Judiciário e parceiros.',
  },
  {
    key: 'legislacao_geral',
    label: 'Legislação e Normas',
    shortDesc: 'Decretos de precedência, LEP, LGPD, LAI e resoluções oficiais.',
  },
];

export const KNOWLEDGE_RULE_FIELD_MAP: Record<
  KnowledgeRuleFieldKey,
  KnowledgeRuleFieldOption
> = KNOWLEDGE_RULE_FIELDS.reduce((acc, item) => {
  acc[item.key] = item;
  return acc;
}, {} as Record<KnowledgeRuleFieldKey, KnowledgeRuleFieldOption>);

export function isValidKnowledgeRuleFieldKey(
  value: unknown
): value is KnowledgeRuleFieldKey {
  return typeof value === 'string' && value in KNOWLEDGE_RULE_FIELD_MAP;
}

export function getKnowledgeRuleFieldLabel(key: KnowledgeRuleFieldKey): string {
  return KNOWLEDGE_RULE_FIELD_MAP[key]?.label || key;
}

function parseAuthorityRuleLines(rawText: string): AuthorityEntry[] {
  const lines = rawText
    .split('\n')
    .map((l) => l.replace(/^[-•*]\s*/, '').trim())
    .filter(Boolean);

  return lines.map((line, idx) => {
    // Support patterns: "Nome – Cargo", "Nome - Cargo", "Cargo: Nome"
    let name = '';
    let role = '';

    if (line.includes('–')) {
      const parts = line.split('–').map((p) => p.trim());
      name = parts[0] || '';
      role = parts.slice(1).join(' – ').trim();
    } else if (line.includes(' — ')) {
      const parts = line.split(' — ').map((p) => p.trim());
      name = parts[0] || '';
      role = parts.slice(1).join(' — ').trim();
    } else if (line.includes(' - ')) {
      const parts = line.split(' - ').map((p) => p.trim());
      name = parts[0] || '';
      role = parts.slice(1).join(' - ').trim();
    } else if (line.includes(':')) {
      const parts = line.split(':').map((p) => p.trim());
      role = parts[0] || '';
      name = parts.slice(1).join(': ').trim();
    } else {
      role = line;
    }

    return {
      id: `auth_ai_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      name,
      role,
    };
  });
}

function mergeAuthorityTextIntoList(
  existingSerialized: string | undefined,
  formattedText: string
): string {
  const existing = parseAuthorityEntries(existingSerialized, []);
  const incoming = parseAuthorityRuleLines(formattedText);
  if (incoming.length === 0) return serializeAuthorityEntries(existing);

  const next = [...existing];
  for (const entry of incoming) {
    const cleanRole = entry.role.trim().toLowerCase();
    const cleanName = entry.name.trim().toLowerCase();

    const matchIdx = next.findIndex((curr) => {
      const cRole = curr.role.trim().toLowerCase();
      const cName = curr.name.trim().toLowerCase();
      if (cleanRole && cRole && cleanRole === cRole) return true;
      if (cleanName && cName && cleanName === cName && !cleanRole) return true;
      return false;
    });

    if (matchIdx !== -1) {
      next[matchIdx] = {
        ...next[matchIdx],
        name: entry.name.trim() || next[matchIdx].name,
        role: entry.role.trim() || next[matchIdx].role,
      };
    } else {
      next.push(entry);
    }
  }

  return serializeAuthorityEntries(next);
}

function appendTextBlock(current: string | undefined, addition: string): string {
  const cleanAdd = addition.trim();
  if (!cleanAdd) return current || '';
  const cleanCurr = (current || '').trimEnd();
  return cleanCurr ? `${cleanCurr}\n\n${cleanAdd}` : cleanAdd;
}

/**
 * Appends a curated rule into the target KnowledgeBase field without deleting previous content,
 * keeping mirrored flat/nested properties synchronized.
 */
export function applyKnowledgeRuleToBase(
  kb: KnowledgeBase,
  fieldKey: KnowledgeRuleFieldKey,
  formattedText: string
): KnowledgeBase {
  const cleanText = formattedText.trim();
  if (!cleanText) return kb;

  switch (fieldKey) {
    case 'manual_geral': {
      const nextVal = appendTextBlock(kb.manual_geral ?? kb.generalRules, cleanText);
      return { ...kb, manual_geral: nextVal, generalRules: nextVal };
    }
    case 'noticia_manual': {
      const nextVal = appendTextBlock(kb.noticia_manual ?? kb.noticia.rules, cleanText);
      return {
        ...kb,
        noticia_manual: nextVal,
        noticia: { ...kb.noticia, rules: nextVal },
      };
    }
    case 'noticia_formatacao': {
      const nextVal = appendTextBlock(
        kb.noticia_formatacao ?? kb.noticia.formatting,
        cleanText
      );
      return {
        ...kb,
        noticia_formatacao: nextVal,
        noticia: { ...kb.noticia, formatting: nextVal },
      };
    }
    case 'release_manual': {
      const nextVal = appendTextBlock(kb.release_manual ?? kb.release.rules, cleanText);
      return {
        ...kb,
        release_manual: nextVal,
        release: { ...kb.release, rules: nextVal },
      };
    }
    case 'release_formatacao': {
      const nextVal = appendTextBlock(
        kb.release_formatacao ?? kb.release.formatting,
        cleanText
      );
      return {
        ...kb,
        release_formatacao: nextVal,
        release: { ...kb.release, formatting: nextVal },
      };
    }
    case 'cerimonial_manual': {
      const nextVal = appendTextBlock(
        kb.cerimonial_manual ?? kb.cerimonial.rules,
        cleanText
      );
      return {
        ...kb,
        cerimonial_manual: nextVal,
        cerimonial: { ...kb.cerimonial, rules: nextVal },
      };
    }
    case 'cerimonial_formatacao': {
      const nextVal = appendTextBlock(
        kb.cerimonial_formatacao ?? kb.cerimonial.formatting,
        cleanText
      );
      return {
        ...kb,
        cerimonial_formatacao: nextVal,
        cerimonial: { ...kb.cerimonial, formatting: nextVal },
      };
    }
    case 'arte_manual': {
      const nextVal = appendTextBlock(kb.arte_manual, cleanText);
      return { ...kb, arte_manual: nextVal };
    }
    case 'arte_formatacao': {
      const nextVal = appendTextBlock(kb.arte_formatacao ?? kb.arte_decretos, cleanText);
      return { ...kb, arte_formatacao: nextVal, arte_decretos: nextVal };
    }
    case 'autoridades_crsc': {
      return {
        ...kb,
        autoridades_crsc: mergeAuthorityTextIntoList(kb.autoridades_crsc, cleanText),
      };
    }
    case 'autoridades_oficial': {
      return {
        ...kb,
        autoridades_oficial: mergeAuthorityTextIntoList(kb.autoridades_oficial, cleanText),
      };
    }
    case 'legislacao_geral': {
      const nextVal = appendTextBlock(kb.legislacao_geral, cleanText);
      return {
        ...kb,
        legislacao_geral: nextVal,
        noticia: { ...kb.noticia, legislation: nextVal },
        release: { ...kb.release, legislation: nextVal },
        cerimonial: { ...kb.cerimonial, legislation: nextVal },
      };
    }
    default:
      return kb;
  }
}

/**
 * Classifies an audit entry into one of the 4 global filter categories,
 * supporting both newly tagged entries and legacy untagged rows.
 */
export function inferAuditCategory(
  entry: Pick<AuditLogEntry, 'acao' | 'categoria' | 'dadosExcluidos'>
): AuditLogCategory {
  if (entry.categoria) return entry.categoria;

  const lower = (entry.acao || '').toLowerCase();
  if (
    entry.dadosExcluidos ||
    lower.includes('exclusão') ||
    lower.includes('exclusao') ||
    lower.includes('exclu')
  ) {
    return 'exclusoes';
  }
  if (
    lower.includes('base de conhecimento') ||
    lower.includes('regra') ||
    lower.includes('sugestão de regra') ||
    lower.includes('usuário') ||
    lower.includes('usuario') ||
    lower.includes('acesso') ||
    lower.includes('perfil') ||
    lower.includes('autoridade') ||
    lower.includes('apontamento') ||
    lower.includes('suporte') ||
    lower.includes('restauração de item')
  ) {
    return 'base_usuarios';
  }
  if (
    /\bia\b/.test(lower) ||
    lower.includes('geração') ||
    lower.includes('geracao') ||
    lower.includes('briefing') ||
    lower.includes('direção criativa') ||
    lower.includes('classificação') ||
    lower.includes('exportação') ||
    lower.includes('exportacao') ||
    lower.includes('relatório') ||
    lower.includes('relatorio')
  ) {
    return 'ia';
  }
  return 'solicitacoes_metas';
}
