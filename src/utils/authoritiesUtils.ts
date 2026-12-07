import { AuthorityEntry } from '../types';

export function parseAuthorityEntries(
  raw: unknown,
  fallback: AuthorityEntry[] = []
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

  return list
    .filter((item) => item && typeof item === 'object')
    .map((item: any, idx: number) => ({
      id: String(item.id || `auth_${idx}_${Math.random().toString(36).slice(2, 7)}`),
      name: String(item.name ?? '').trim(),
      role: String(item.role ?? '').trim(),
    }))
    .filter((item) => item.name.length > 0 || item.role.length > 0);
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
