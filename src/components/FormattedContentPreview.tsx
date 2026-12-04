import React from 'react';
import { FormatType } from '../types';

interface FormattedContentPreviewProps {
  text: string;
  formatType: FormatType;
  className?: string;
}

function isStandaloneBracketRubric(trimmed: string): boolean {
  const clean = trimmed.replace(/^(\*\*|\*)+|(\*\*|\*)+$/g, '').trim();
  if (!clean.startsWith('[') || !clean.endsWith(']')) return false;
  const stripped = clean.replace(/\[[^\]]+\]/g, '').replace(/[\s\-–—·.,;:]+/g, '');
  return stripped.length === 0;
}

function isCerimonialSpeakerCue(trimmed: string): boolean {
  const clean = trimmed.replace(/\*\*/g, '').trim();
  if (/^[A-ZÀ-Ú0-9\s/().-]{3,45}:$/.test(clean)) return true;
  if (/^(MESTRE DE CERIMÔNIAS|CERIMONIALISTA|LOCUTOR|APRESENTADOR)\s*:/i.test(clean)) {
    return true;
  }
  return false;
}

function isStandaloneItalicLine(trimmed: string): boolean {
  return (
    trimmed.startsWith('*') &&
    !trimmed.startsWith('**') &&
    !trimmed.startsWith('* ') &&
    trimmed.endsWith('*') &&
    trimmed.length > 2 &&
    !trimmed.slice(1, -1).includes('*')
  );
}

function renderStandardInline(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length >= 4) {
      return (
        <strong key={i} className="font-bold text-black">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length >= 2) {
      return (
        <em key={i} className="italic">
          {part.slice(1, -1)}
        </em>
      );
    }
    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}

function renderCerimonialInline(text: string): React.ReactNode[] {
  const parts = text.split(/(\[[^\]]+\]|\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('[') && part.endsWith(']')) {
      return (
        <span
          key={i}
          className="text-[14px] italic uppercase text-[#B91C1C] font-normal tracking-wide"
        >
          {part.toUpperCase()}
        </span>
      );
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length >= 4) {
      return (
        <strong key={i} className="font-bold text-black">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length >= 2) {
      return (
        <em key={i} className="italic">
          {part.slice(1, -1)}
        </em>
      );
    }
    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}

export const FormattedContentPreview: React.FC<FormattedContentPreviewProps> = ({
  text,
  formatType,
  className = '',
}) => {
  const isCerimonial = formatType === 'cerimonial';
  const nonEmptyLines = text
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  return (
    <div
      className={`text-[#1C1917] ${
        isCerimonial ? 'text-left' : 'text-justify'
      } ${className}`}
      style={{ fontFamily: 'Arial, sans-serif' }}
    >
      {nonEmptyLines.map((trimmed, index) => {
        // =====================================================================
        // PRÉVIA CERIMONIAL
        // =====================================================================
        if (isCerimonial) {
          if (isStandaloneBracketRubric(trimmed)) {
            const cleanRubric = trimmed
              .replace(/^(\*\*|\*)+|(\*\*|\*)+$/g, '')
              .trim()
              .toUpperCase();
            return (
              <p
                key={index}
                className="text-[14px] italic uppercase text-[#B91C1C] bg-red-50/50 border-l-2 border-[#B91C1C]/50 pl-3 pr-2 py-1.5 my-2.5 rounded-r text-left leading-[1.5]"
              >
                {cleanRubric}
              </p>
            );
          }

          if (/^#{1,3}\s+/.test(trimmed)) {
            const clean = trimmed
              .replace(/^#{1,3}\s+/, '')
              .replace(/^\*\*|\*\*$/g, '')
              .trim()
              .toUpperCase();
            return (
              <h1
                key={index}
                className="text-[18px] font-bold uppercase text-black text-left mb-3 mt-1 leading-[1.4]"
              >
                {clean}
              </h1>
            );
          }

          if (isCerimonialSpeakerCue(trimmed)) {
            return (
              <p
                key={index}
                className="text-[16px] font-bold uppercase text-black text-left mt-3 mb-1.5 leading-[1.5]"
              >
                {trimmed.replace(/\*\*/g, '')}
              </p>
            );
          }

          if (
            trimmed.startsWith('• ') ||
            trimmed.startsWith('- ') ||
            trimmed.startsWith('* ')
          ) {
            const bulletText = trimmed.replace(/^[•\-*]\s+/, '');
            return (
              <div
                key={index}
                className="text-[16px] text-[#1C1917] text-left leading-[1.5] mb-2.5 pl-4 flex items-start gap-2"
              >
                <span aria-hidden="true">•</span>
                <span>{renderCerimonialInline(bulletText)}</span>
              </div>
            );
          }

          return (
            <p
              key={index}
              className="text-[16px] text-[#1C1917] text-left leading-[1.5] mb-3.5"
            >
              {renderCerimonialInline(trimmed)}
            </p>
          );
        }

        // =====================================================================
        // PRÉVIA NOTÍCIA OU RELEASE
        // =====================================================================
        if (trimmed.startsWith('# ')) {
          const clean = trimmed.replace(/^#\s+/, '').replace(/^\*\*|\*\*$/g, '').trim();
          return (
            <h1
              key={index}
              className="text-[17px] font-bold text-black text-left mb-2 leading-[1.25]"
            >
              {clean}
            </h1>
          );
        }

        if (isStandaloneItalicLine(trimmed) || (index === 1 && trimmed.startsWith('## '))) {
          const clean = trimmed
            .replace(/^##\s+/, '')
            .replace(/^[\*_]+|[\*_]+$/g, '')
            .trim();
          return (
            <p
              key={index}
              className="text-[14px] italic text-[#1C1917] text-justify mb-3.5 leading-[1.35]"
            >
              {clean}
            </p>
          );
        }

        if (trimmed.startsWith('## ') || trimmed.startsWith('### ')) {
          const clean = trimmed
            .replace(/^#{2,3}\s+/, '')
            .replace(/^\*\*|\*\*$/g, '')
            .trim();
          return (
            <h2
              key={index}
              className="text-[14px] font-bold text-black text-left mt-3.5 mb-1.5 leading-[1.3]"
            >
              {clean}
            </h2>
          );
        }

        if (
          trimmed.includes('Equipe de Comunicação/CRSC') ||
          trimmed.includes('Equipe de Comunicação / CRSC')
        ) {
          return (
            <p
              key={index}
              className="text-[14px] font-bold text-black text-justify mb-2.5 leading-[1.35]"
            >
              {trimmed.replace(/^\*\*|\*\*$/g, '').trim()}
            </p>
          );
        }

        if (
          trimmed.startsWith('• ') ||
          trimmed.startsWith('- ') ||
          trimmed.startsWith('* ')
        ) {
          const bulletText = trimmed.replace(/^[•\-*]\s+/, '');
          return (
            <div
              key={index}
              className="text-[14px] text-[#1C1917] text-justify leading-[1.35] mb-2 pl-4 flex items-start gap-2"
            >
              <span aria-hidden="true">•</span>
              <span>{renderStandardInline(bulletText)}</span>
            </div>
          );
        }

        return (
          <p
            key={index}
            className="text-[14px] text-[#1C1917] text-justify leading-[1.35] mb-2.5"
          >
            {renderStandardInline(trimmed)}
          </p>
        );
      })}
    </div>
  );
};
