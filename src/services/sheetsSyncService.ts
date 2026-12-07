import {
  KnowledgeBase,
  Goal2027,
  PlanningRegistros2027,
  SupportRecord,
  PendingRequestItem,
  SystemUser,
  AuditLogEntry,
} from '../types';

export const DEFAULT_GAS_URL =
  'https://script.google.com/macros/s/AKfycbzkWsivnJ9r9oIEft3PPH70bAigw95o6P4knDthXRwb-KCQyq1dqubs_Ly8IwaCcXAU/exec';

export type SheetTabName =
  | 'Configuracoes'
  | 'Metas_2027'
  | 'Registros_2027'
  | 'Apontamentos'
  | 'Solicitacoes_Pendentes'
  | 'Solicitacoes_Arquivadas'
  | 'Usuarios'
  | 'Auditoria';

export interface SheetsSyncPayload {
  knowledgeBase?: KnowledgeBase;
  goals2027?: Goal2027[];
  registros2027?: PlanningRegistros2027;
  apontamentos?: SupportRecord[];
  solicitacoes?: PendingRequestItem[];
  solicitacoesArquivadas?: PendingRequestItem[];
  usuarios?: SystemUser[];
  auditoria?: AuditLogEntry[];
  syncedAt?: string;
}

function validateAppsScriptUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) {
    throw new Error('URL do Google Apps Script não configurada.');
  }
  if (!trimmed.startsWith('https://')) {
    throw new Error('A URL do Google Apps Script deve começar com https://');
  }
  return trimmed;
}

function tryParseJsonIfString(val: unknown): any {
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return undefined;
    try {
      return JSON.parse(trimmed);
    } catch {
      return undefined;
    }
  }
  return val;
}

/**
 * Fetches { config, metas, registros } from the Google Apps Script Web App via GET.
 */
export async function pullAllFromSheets(appsScriptUrl: string): Promise<SheetsSyncPayload> {
  const baseUrl = validateAppsScriptUrl(appsScriptUrl);
  const res = await fetch(baseUrl, {
    method: 'GET',
    redirect: 'follow',
  });

  if (!res.ok) {
    throw new Error(`Falha ao ler planilha (${res.status}). Verifique as permissões do Apps Script.`);
  }

  const text = await res.text();
  let parsed: any;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error(
      'Resposta inválida do Apps Script. Certifique-se de implantar como "App da Web" com acesso público.'
    );
  }

  if (parsed?.error) {
    throw new Error(String(parsed.error));
  }

  const rawConfig = tryParseJsonIfString(
    parsed?.config ?? parsed?.Configuracoes ?? parsed?.knowledgeBase
  );
  const rawMetas = tryParseJsonIfString(
    parsed?.metas ?? parsed?.Metas_2027 ?? parsed?.goals2027
  );
  const rawRegistros = tryParseJsonIfString(
    parsed?.registros ?? parsed?.Registros_2027 ?? parsed?.registros2027
  );
  const rawApontamentos = tryParseJsonIfString(
    parsed?.apontamentos ?? parsed?.Apontamentos
  );
  const rawSolicitacoes = tryParseJsonIfString(
    parsed?.solicitacoes ??
      parsed?.Solicitacoes_Pendentes ??
      parsed?.solicitacoes_pendentes
  );
  const rawSolicitacoesArquivadas = tryParseJsonIfString(
    parsed?.solicitacoesArquivadas ??
      parsed?.Solicitacoes_Arquivadas ??
      parsed?.solicitacoes_arquivadas
  );
  const rawUsuarios = tryParseJsonIfString(
    parsed?.usuarios ?? parsed?.Usuarios
  );
  const rawAuditoria = tryParseJsonIfString(
    parsed?.auditoria ?? parsed?.Auditoria
  );

  const knowledgeBase =
    rawConfig &&
    typeof rawConfig === 'object' &&
    !Array.isArray(rawConfig) &&
    Object.keys(rawConfig).length > 0
      ? (rawConfig as KnowledgeBase)
      : undefined;

  const goals2027 =
    Array.isArray(rawMetas) && rawMetas.length > 0 ? (rawMetas as Goal2027[]) : undefined;

  const registros2027 =
    rawRegistros &&
    typeof rawRegistros === 'object' &&
    !Array.isArray(rawRegistros) &&
    ('activities' in rawRegistros ||
      'quickDiary' in rawRegistros ||
      'extraordinaryDemands' in rawRegistros)
      ? (rawRegistros as PlanningRegistros2027)
      : undefined;

  const apontamentos = Array.isArray(rawApontamentos)
    ? (rawApontamentos as SupportRecord[])
    : undefined;

  const solicitacoes = Array.isArray(rawSolicitacoes)
    ? (rawSolicitacoes as PendingRequestItem[])
    : undefined;

  const solicitacoesArquivadas = Array.isArray(rawSolicitacoesArquivadas)
    ? (rawSolicitacoesArquivadas as PendingRequestItem[])
    : undefined;

  const usuarios = Array.isArray(rawUsuarios)
    ? (rawUsuarios as SystemUser[])
    : undefined;

  const auditoria = Array.isArray(rawAuditoria)
    ? (rawAuditoria as AuditLogEntry[])
    : undefined;

  return {
    knowledgeBase,
    goals2027,
    registros2027,
    apontamentos,
    solicitacoes,
    solicitacoesArquivadas,
    usuarios,
    auditoria,
    syncedAt: parsed?.syncedAt || new Date().toISOString(),
  };
}

/**
 * Sends a partial update mapped to { config?, metas?, registros?, apontamentos?, solicitacoes?, solicitacoesArquivadas?, usuarios?, auditoria? } via POST (text/plain;charset=utf-8).
 */
export async function pushTabToSheets(
  appsScriptUrl: string,
  tab: SheetTabName,
  data: unknown
): Promise<void> {
  const url = validateAppsScriptUrl(appsScriptUrl);
  const bodyPayload: Record<string, unknown> = {};
  if (tab === 'Configuracoes') bodyPayload.config = data;
  if (tab === 'Metas_2027') bodyPayload.metas = data;
  if (tab === 'Registros_2027') bodyPayload.registros = data;
  if (tab === 'Apontamentos') bodyPayload.apontamentos = data;
  if (tab === 'Solicitacoes_Pendentes') bodyPayload.solicitacoes = data;
  if (tab === 'Solicitacoes_Arquivadas') bodyPayload.solicitacoesArquivadas = data;
  if (tab === 'Usuarios') bodyPayload.usuarios = data;
  if (tab === 'Auditoria') bodyPayload.auditoria = data;

  const res = await fetch(url, {
    method: 'POST',
    redirect: 'follow',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify(bodyPayload),
  });

  if (!res.ok) {
    throw new Error(`Erro ao enviar aba ${tab} (${res.status}).`);
  }

  const text = await res.text();
  try {
    const parsed = JSON.parse(text);
    if (parsed?.error) {
      throw new Error(String(parsed.error));
    }
  } catch (err: any) {
    if (err?.message && !err.message.includes('JSON')) {
      throw err;
    }
  }
}

/**
 * Pushes { config, metas, registros } together via POST using text/plain;charset=utf-8
 * to avoid CORS preflight rejections on Google Apps Script Web Apps.
 */
export async function pushAllToSheets(
  appsScriptUrl: string,
  payload: {
    knowledgeBase: KnowledgeBase;
    goals2027: Goal2027[];
    registros2027: PlanningRegistros2027;
    apontamentos?: SupportRecord[];
    solicitacoes?: PendingRequestItem[];
    solicitacoesArquivadas?: PendingRequestItem[];
    usuarios?: SystemUser[];
    auditoria?: AuditLogEntry[];
  }
): Promise<void> {
  const url = validateAppsScriptUrl(appsScriptUrl);
  const res = await fetch(url, {
    method: 'POST',
    redirect: 'follow',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify({
      config: payload.knowledgeBase,
      metas: payload.goals2027,
      registros: payload.registros2027,
      apontamentos: payload.apontamentos ?? [],
      solicitacoes: payload.solicitacoes ?? [],
      solicitacoesArquivadas: payload.solicitacoesArquivadas ?? [],
      usuarios: payload.usuarios ?? [],
      auditoria: payload.auditoria ?? [],
    }),
  });

  if (!res.ok) {
    throw new Error(`Erro ao sincronizar planilha (${res.status}).`);
  }

  const text = await res.text();
  try {
    const parsed = JSON.parse(text);
    if (parsed?.error) {
      throw new Error(String(parsed.error));
    }
  } catch (err: any) {
    if (err?.message && !err.message.includes('JSON')) {
      throw err;
    }
  }
}

export const GOOGLE_APPS_SCRIPT_TEMPLATE = `// Cole este código em Extensões > Apps Script na sua planilha Google Sheets
// Depois clique em Implantar > Nova implantação > App da Web (Qualquer pessoa)

function getOrCreateSheet(ss, name) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    sheet.getRange('A1:C1').setValues([['chave', 'json_payload', 'atualizado_em']]);
  }
  return sheet;
}

function readTabJson(ss, name) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) return null;
  var val = sheet.getRange('B2').getValue();
  if (!val) return null;
  try { return JSON.parse(val); } catch (e) { return null; }
}

function writeTabJson(ss, name, data) {
  var sheet = getOrCreateSheet(ss, name);
  sheet.getRange('A1:C1').setValues([['chave', 'json_payload', 'atualizado_em']]);
  sheet.getRange('A2:C2').setValues([[name, JSON.stringify(data), new Date().toISOString()]]);
}

function doGet(e) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var payload = {
    config: readTabJson(ss, 'Configuracoes') || {},
    metas: readTabJson(ss, 'Metas_2027') || [],
    registros: readTabJson(ss, 'Registros_2027') || {},
    apontamentos: readTabJson(ss, 'Apontamentos') || [],
    solicitacoes: readTabJson(ss, 'Solicitacoes_Pendentes') || [],
    solicitacoesArquivadas: readTabJson(ss, 'Solicitacoes_Arquivadas') || [],
    usuarios: readTabJson(ss, 'Usuarios') || [],
    auditoria: readTabJson(ss, 'Auditoria') || [],
    syncedAt: new Date().toISOString()
  };
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var body = JSON.parse(e.postData.contents);
  if (body.config !== undefined) writeTabJson(ss, 'Configuracoes', body.config);
  if (body.metas !== undefined) writeTabJson(ss, 'Metas_2027', body.metas);
  if (body.registros !== undefined) writeTabJson(ss, 'Registros_2027', body.registros);
  if (body.apontamentos !== undefined) writeTabJson(ss, 'Apontamentos', body.apontamentos);
  if (body.solicitacoes !== undefined) writeTabJson(ss, 'Solicitacoes_Pendentes', body.solicitacoes);
  if (body.solicitacoesArquivadas !== undefined) writeTabJson(ss, 'Solicitacoes_Arquivadas', body.solicitacoesArquivadas);
  if (body.usuarios !== undefined) writeTabJson(ss, 'Usuarios', body.usuarios);
  if (body.auditoria !== undefined) writeTabJson(ss, 'Auditoria', body.auditoria);
  return ContentService
    .createTextOutput(JSON.stringify({ ok: true, syncedAt: new Date().toISOString() }))
    .setMimeType(ContentService.MimeType.JSON);
}`;
