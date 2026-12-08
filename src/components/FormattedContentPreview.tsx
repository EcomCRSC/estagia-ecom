import React from 'react';
import { FormatType } from '../types';
import { parseCerimonialDocument } from '../utils/cerimonialParser';

interface FormattedContentPreviewProps {
  text: string;
  formatType: FormatType;
  className?: string;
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

function renderCerimonialInline(text: string, forceBold = false): React.ReactNode[] {
  const normalized = text.replace(/\*\*MC(\s*[:–-])?\*\*/g, 'MC$1');
  const parts = normalized.split(/(\[[^\]]+\]|\*\*[^*]+\*\*|\*[^*]+\*|\bMC(?:\s*[:–-])?)/g);
  return parts.map((part, i) => {
    if (!part) return null;
    if (part.startsWith('[') && part.endsWith(']')) {
      return (
        <span
          key={i}
          className="text-[12px] italic uppercase text-[#B91C1C] font-normal tracking-wide"
        >
          {part.toUpperCase()}
        </span>
      );
    }
    if (/^MC(?:\s*[:–-])?$/.test(part)) {
      return (
        <strong key={i} className="font-bold text-[#4472C4]">
          {part}
        </strong>
      );
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length >= 4) {
      const inner = part.slice(2, -2);
      const subParts = inner.split(/(\[[^\]]+\])/g);
      return (
        <React.Fragment key={i}>
          {subParts.map((sp, j) => {
            if (!sp) return null;
            if (sp.startsWith('[') && sp.endsWith(']')) {
              return (
                <span
                  key={j}
                  className="text-[12px] italic uppercase text-[#B91C1C] font-normal tracking-wide"
                >
                  {sp.toUpperCase()}
                </span>
              );
            }
            return (
              <strong key={j} className="font-bold text-black">
                {sp}
              </strong>
            );
          })}
        </React.Fragment>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length >= 2) {
      return (
        <em key={i} className={`italic ${forceBold ? 'font-bold text-black' : ''}`}>
          {part.slice(1, -1)}
        </em>
      );
    }
    if (forceBold) {
      return (
        <strong key={i} className="font-bold text-black">
          {part}
        </strong>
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

  if (isCerimonial) {
    const { header, blocks } = parseCerimonialDocument(text);
    return (
      <div
        className={`text-[#1C1917] text-left ${className}`}
        style={{ fontFamily: 'Arial, sans-serif' }}
      >
        {/* Cabeçalho Centralizado (18pt / 14pt / 12pt) */}
        <div className="text-center space-y-1">
          <h1 className="text-[20px] font-bold text-black leading-[1.35]">
            {header.docTitle}
          </h1>
          {header.eventName && (
            <h2 className="text-[16px] font-bold text-black leading-[1.35]">
              {header.eventName}
            </h2>
          )}
          {header.dateTime && (
            <p className="text-[14px] font-bold text-black leading-[1.35]">
              {header.dateTime}
            </p>
          )}
        </div>

        {/* 1 linha em branco após o cabeçalho */}
        <div className="h-6" aria-hidden="true" />

        {/* Corpo do Roteiro de Cerimonial */}
        {blocks.map((block, index) => (
          <React.Fragment key={index}>
            {block.blankLinesBefore > 0 && (
              <div
                style={{ height: `${block.blankLinesBefore * 24}px` }}
                aria-hidden="true"
              />
            )}

            {block.kind === 'rubric' && (
              <p className="text-[12px] italic uppercase text-[#B91C1C] bg-red-50/50 border-l-2 border-[#B91C1C]/50 pl-3 pr-2 py-1 my-2 rounded-r text-left leading-[1.5]">
                {block.text.toUpperCase()}
              </p>
            )}

            {block.kind === 'heading' && (
              <h3 className="text-[16px] font-bold uppercase text-black text-left mt-2.5 mb-2 leading-[1.5]">
                {block.text}
              </h3>
            )}

            {block.kind === 'speaker_mc_line' && (
              <p className="text-[16px] font-bold text-[#4472C4] text-left mt-2.5 mb-1 leading-[1.5]">
                {block.text}
              </p>
            )}

            {block.kind === 'speaker_legacy' && (
              <p className="text-[16px] font-bold uppercase text-black text-left mt-2.5 mb-1 leading-[1.5]">
                {block.text}
              </p>
            )}

            {block.kind === 'authority_item' && (
              <p className="text-[16px] font-bold text-black text-left leading-[1.5]">
                {renderCerimonialInline(block.text, true)}
              </p>
            )}

            {block.kind === 'bullet' && (
              <div className="text-[16px] text-[#1C1917] text-left leading-[1.5] mb-2 pl-4 flex items-start gap-2">
                <span aria-hidden="true">•</span>
                <span>{renderCerimonialInline(block.text, false)}</span>
              </div>
            )}

            {block.kind === 'speech' && (
              <p className="text-[16px] text-[#1C1917] text-left leading-[1.5] mb-3">
                {renderCerimonialInline(block.text, false)}
              </p>
            )}
          </React.Fragment>
        ))}
      </div>
    );
  }

  const nonEmptyLines = text
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  return (
    <div
      className={`text-[#1C1917] text-justify ${className}`}
      style={{ fontFamily: 'Arial, sans-serif' }}
    >
      {nonEmptyLines.map((trimmed, index) => {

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

        const isAuthorSignatureLine =
          trimmed.includes('Equipe de Comunicação/CRSC') ||
          trimmed.includes('Equipe de Comunicação / CRSC') ||
          (index === 2 &&
            !trimmed.startsWith('#') &&
            !trimmed.startsWith('•') &&
            !trimmed.startsWith('- ') &&
            !trimmed.startsWith('* ') &&
            trimmed.length <= 100 &&
            !/[.!?:]$/.test(trimmed));

        if (isAuthorSignatureLine) {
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
