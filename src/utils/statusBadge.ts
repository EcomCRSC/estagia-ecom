import { ActionStatus, ValidationStatus } from '../types';

export type AnyInstitutionalStatus =
  | ActionStatus
  | ValidationStatus
  | 'Iniciado'
  | 'Concluído'
  | 'Publicado'
  | 'Pendente'
  | 'Impedimento';

/**
 * Normalizes legacy "Aguardando Aprovação ..." strings to standardized "Aguardando".
 */
export function normalizeActionStatus(rawStatus: string | undefined): ActionStatus {
  const s = (rawStatus || '').trim();
  const lower = s.toLowerCase();
  if (lower.includes('aguardando')) return 'Aguardando';
  if (lower === 'em andamento') return 'Em andamento';
  if (lower === 'concluída' || lower === 'concluida' || lower === 'concluído') return 'Concluída';
  if (lower === 'atrasada' || lower === 'atrasado') return 'Atrasada';
  return 'Não iniciada';
}

export function normalizeValidationStatus(rawStatus: string | undefined): ValidationStatus {
  const s = (rawStatus || '').trim();
  const lower = s.toLowerCase();
  if (lower.includes('aguardando')) return 'Aguardando';
  if (lower === 'em execução' || lower === 'em execucao') return 'Em Execução';
  return 'Publicado/Concluído';
}

/**
 * Returns institutional pill badge Tailwind classes for all action, validation, and diary statuses.
 */
export function getStatusBadgeClasses(status: string): string {
  const normalized = status.trim().toLowerCase();

  if (
    normalized === 'concluída' ||
    normalized === 'concluído' ||
    normalized === 'publicado' ||
    normalized === 'publicado/concluído'
  ) {
    return 'bg-emerald-50 text-emerald-800 border-emerald-200';
  }

  if (normalized === 'aguardando' || normalized.includes('aguardando')) {
    return 'bg-amber-50 text-amber-800 border-amber-300';
  }

  if (
    normalized === 'em andamento' ||
    normalized === 'iniciado' ||
    normalized === 'em execução' ||
    normalized === 'em execucao' ||
    normalized === 'em análise' ||
    normalized === 'em analise'
  ) {
    return 'bg-sky-50 text-sky-800 border-sky-200';
  }

  if (
    normalized === 'atrasada' ||
    normalized === 'atrasado' ||
    normalized === 'pendente' ||
    normalized === 'impedimento'
  ) {
    return 'bg-red-50 text-red-800 border-red-200';
  }

  // Não iniciada (default neutral)
  return 'bg-stone-100 text-stone-700 border-stone-300';
}

export function getStatusDotClass(status: string): string {
  const normalized = status.trim().toLowerCase();

  if (
    normalized === 'concluída' ||
    normalized === 'concluído' ||
    normalized === 'publicado' ||
    normalized === 'publicado/concluído'
  ) {
    return 'bg-emerald-600';
  }

  if (normalized === 'aguardando' || normalized.includes('aguardando')) {
    return 'bg-amber-600';
  }

  if (
    normalized === 'em andamento' ||
    normalized === 'iniciado' ||
    normalized === 'em execução' ||
    normalized === 'em execucao' ||
    normalized === 'em análise' ||
    normalized === 'em analise'
  ) {
    return 'bg-sky-600';
  }

  if (
    normalized === 'atrasada' ||
    normalized === 'atrasado' ||
    normalized === 'pendente' ||
    normalized === 'impedimento'
  ) {
    return 'bg-red-600';
  }

  return 'bg-stone-500';
}
