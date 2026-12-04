export interface CerimonialHeaderData {
  docTitle: string;
  eventName?: string;
  dateTime?: string;
  bodyStartIndex: number;
}

export type CerimonialBlockKind =
  | 'rubric'
  | 'heading'
  | 'speaker_mc_line'
  | 'speaker_legacy'
  | 'authority_item'
  | 'bullet'
  | 'speech';

export interface CerimonialParsedBlock {
  kind: CerimonialBlockKind;
  text: string;
  /** Number of empty paragraphs to insert BEFORE this block */
  blankLinesBefore: number;
}

const stripHeadingMarkdown = (raw: string): string =>
  raw
    .replace(/^#{1,3}\s+/, '')
    .replace(/^\*+|\*+$/g, '')
    .trim();

export function isStandaloneBracketRubric(trimmed: string): boolean {
  const clean = trimmed.replace(/^(\*\*|\*)+|(\*\*|\*)+$/g, '').trim();
  if (!clean.startsWith('[') || !clean.endsWith(']')) return false;
  const stripped = clean.replace(/\[[^\]]+\]/g, '').replace(/[\s\-–—·.,;:]+/g, '');
  return stripped.length === 0;
}

export function isCerimonialSpeakerCue(trimmed: string): boolean {
  const clean = trimmed.replace(/\*\*/g, '').trim();
  if (/^MC(?:\s*[:–-])?$/.test(clean)) return true;
  if (/^[A-ZÀ-Ú0-9\s/().-]{3,45}:$/.test(clean)) return true;
  if (/^(MESTRE DE CERIMÔNIAS|CERIMONIALISTA|LOCUTOR|APRESENTADOR)\s*:/i.test(clean)) {
    return true;
  }
  return false;
}

function startsWithMC(trimmed: string): boolean {
  const clean = trimmed.replace(/^\*+/, '').trim();
  return /^MC(?:\s*[:–-]|\s|$)/.test(clean);
}

function triggersAuthorityList(trimmed: string): boolean {
  return /COMPOSI[ÇC][ÃA]O|DISPOSITIVO\s+DE\s+HONRA|MESA\s+DIRETIVA|MESA\s+SOLENE|CHAMADA\s+(?:NOMINAL|D[AE]S?\s+AUTORIDADES)|AUTORIDADES\s+(?:PRESENTES|CONFIRMADAS|PREVISTAS)|CONVIDAMOS\s+(?:AS\s+SEGUINTES\s+AUTORIDADES|PARA\s+(?:COMP[ÔO]R|PRESIDIR|INTEGRAR))/i.test(
    trimmed
  );
}

function looksLikeAuthorityLine(trimmed: string): boolean {
  if (isStandaloneBracketRubric(trimmed) || startsWithMC(trimmed) || isCerimonialSpeakerCue(trimmed)) {
    return false;
  }
  if (/^#{1,3}\s+/.test(trimmed)) return false;
  if (trimmed.startsWith('• ') || trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
    return true;
  }
  if (/^\*\*[^*]+\*\*[;.,]?$/.test(trimmed)) return true;
  return /^(?:O|A|Os|As)?\s*(?:Excelent[íi]ssim[oa]|Ilustr[íi]ssim[oa]|Merit[íi]ssim[oa]|Senhor(?:a)?|Dr\.?|Dra\.?|Doutor(?:a)?|Coordenador(?:a)?|Secret[áa]ri[oa]|Subsecret[áa]ri[oa]|Prefeit[oa]|Vice-Prefeit[oa]|Governador(?:a)?|Juiz(?:a)?|Desembargador(?:a)?|Promotor(?:a)?|Procurador(?:a)?|Defensor(?:a)?|Diretor(?:a)?|Policial\s+Penal|Delegad[oa]|Comandante|Coronel|Representante|Presidente|Deputad[oa]|Vereador(?:a)?|Reitor(?:a)?|Provedor(?:a)?)/i.test(
    trimmed.replace(/^["“]+/, '').replace(/\*\*/g, '').trim()
  );
}

function looksLikeDateTimeLine(raw: string): boolean {
  const clean = stripHeadingMarkdown(raw);
  return /\d{1,2}\s+de\s+[a-zç]+\s+de\s+\d{4}|\d{2}\/\d{2}\/\d{4}|\b\d{1,2}h(?:\d{2})?\b/i.test(
    clean
  );
}

export function parseCerimonialDocument(rawText: string): {
  header: CerimonialHeaderData;
  blocks: CerimonialParsedBlock[];
} {
  const nonEmpty = rawText
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const header: CerimonialHeaderData = {
    docTitle: 'ROTEIRO DO MESTRE DE CERIMÔNIAS',
    bodyStartIndex: 0,
  };

  if (nonEmpty.length > 0) {
    const firstClean = stripHeadingMarkdown(nonEmpty[0]);
    const hasDocTitleLine = /^ROTEIRO\s+(?:DO\s+MESTRE\s+DE\s+CERIM[ÔO]NIAS|OFICIAL\s+DE\s+CERIMONIAL|DE\s+CERIMONIAL)/i.test(
      firstClean
    );

    if (hasDocTitleLine) {
      header.docTitle = 'ROTEIRO DO MESTRE DE CERIMÔNIAS';
      let idx = 1;

      if (
        idx < nonEmpty.length &&
        !isStandaloneBracketRubric(nonEmpty[idx]) &&
        !startsWithMC(nonEmpty[idx]) &&
        !isCerimonialSpeakerCue(nonEmpty[idx])
      ) {
        header.eventName = stripHeadingMarkdown(nonEmpty[idx]);
        idx++;
      }

      if (
        idx < nonEmpty.length &&
        !isStandaloneBracketRubric(nonEmpty[idx]) &&
        !startsWithMC(nonEmpty[idx]) &&
        !isCerimonialSpeakerCue(nonEmpty[idx]) &&
        (looksLikeDateTimeLine(nonEmpty[idx]) ||
          nonEmpty[idx].startsWith('### ') ||
          stripHeadingMarkdown(nonEmpty[idx]).length <= 90)
      ) {
        header.dateTime = stripHeadingMarkdown(nonEmpty[idx]);
        idx++;
      }

      header.bodyStartIndex = idx;
    } else if (
      nonEmpty[0].startsWith('# ') &&
      !isStandaloneBracketRubric(nonEmpty[0]) &&
      !startsWithMC(nonEmpty[0])
    ) {
      header.eventName = firstClean;
      let idx = 1;
      if (idx < nonEmpty.length && looksLikeDateTimeLine(nonEmpty[idx])) {
        header.dateTime = stripHeadingMarkdown(nonEmpty[idx]);
        idx++;
      }
      header.bodyStartIndex = idx;
    }
  }

  const blocks: CerimonialParsedBlock[] = [];
  let inAuthorityList = false;
  let lastBlockKind: CerimonialBlockKind | null = null;

  for (let i = header.bodyStartIndex; i < nonEmpty.length; i++) {
    const trimmed = nonEmpty[i];

    // 1. Standalone Rubrica [COLCHETES]
    if (isStandaloneBracketRubric(trimmed)) {
      const cleanRubric = trimmed
        .replace(/^(\*\*|\*)+|(\*\*|\*)+$/g, '')
        .trim()
        .toUpperCase();
      blocks.push({
        kind: 'rubric',
        text: cleanRubric,
        blankLinesBefore: 0,
      });
      inAuthorityList = triggersAuthorityList(cleanRubric);
      lastBlockKind = 'rubric';
      continue;
    }

    // 2. Headings (# / ## / ###) inside body
    if (/^#{1,3}\s+/.test(trimmed)) {
      const headingText = stripHeadingMarkdown(trimmed).toUpperCase();
      blocks.push({
        kind: 'heading',
        text: headingText,
        blankLinesBefore: 0,
      });
      inAuthorityList = triggersAuthorityList(headingText);
      lastBlockKind = 'heading';
      continue;
    }

    // 3. Standalone MC or legacy speaker cue
    if (isCerimonialSpeakerCue(trimmed)) {
      const cleanCue = trimmed.replace(/\*\*/g, '').trim();
      const isMc = /^MC(?:\s*[:–-])?$/.test(cleanCue);
      blocks.push({
        kind: isMc ? 'speaker_mc_line' : 'speaker_legacy',
        text: isMc ? cleanCue : cleanCue.toUpperCase(),
        blankLinesBefore: 0,
      });
      if (isMc) {
        // Keep authority list state if the rubric right above triggered it
      } else {
        inAuthorityList = false;
      }
      lastBlockKind = isMc ? 'speaker_mc_line' : 'speaker_legacy';
      continue;
    }

    // 4. Authority list items (2 blank lines between consecutive authorities)
    if (inAuthorityList && looksLikeAuthorityLine(trimmed)) {
      const cleanAuthority = trimmed
        .replace(/^[•\-*]\s+/, '')
        .replace(/^\*\*|\*\*$/g, '')
        .trim();
      blocks.push({
        kind: 'authority_item',
        text: cleanAuthority,
        blankLinesBefore: lastBlockKind === 'authority_item' ? 2 : 0,
      });
      lastBlockKind = 'authority_item';
      continue;
    }

    // Check if an MC speech line introduces an authority list
    if (startsWithMC(trimmed)) {
      const triggersNext = triggersAuthorityList(trimmed);
      inAuthorityList = triggersNext;
      blocks.push({
        kind: 'speech',
        text: trimmed,
        blankLinesBefore: 0,
      });
      lastBlockKind = 'speech';
      continue;
    }

    // Non-authority bullet item
    if (trimmed.startsWith('• ') || trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      inAuthorityList = false;
      blocks.push({
        kind: 'bullet',
        text: trimmed.replace(/^[•\-*]\s+/, ''),
        blankLinesBefore: 0,
      });
      lastBlockKind = 'bullet';
      continue;
    }

    // Regular speech paragraph
    inAuthorityList = triggersAuthorityList(trimmed);
    blocks.push({
      kind: 'speech',
      text: trimmed,
      blankLinesBefore: 0,
    });
    lastBlockKind = 'speech';
  }

  return { header, blocks };
}
