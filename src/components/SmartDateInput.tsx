import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { formatBrDateInput } from '../utils/dateUtils';
import { MONTH_NAMES_PT } from '../constants/defaultPlanning2027';

interface SmartDateInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  id?: string;
  ariaLabel?: string;
  className?: string;
  inputClassName?: string;
}

const WEEKDAY_LABELS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

function parseBrDate(br: string): { day: number; month: number; year: number } | null {
  const m = br.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return null;
  const day = Number(m[1]);
  const month = Number(m[2]);
  const year = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31 || year < 1900 || year > 2100) {
    return null;
  }
  return { day, month, year };
}

function formatPartsToBr(day: number, month: number, year: number): string {
  return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;
}

/**
 * Dual-mode date input:
 * 1) Automatic DD/MM/AAAA masking while typing digits.
 * 2) Clickable Calendar icon opening a visual Calendar Popover via Portal (works inside modals & iframes).
 */
export const SmartDateInput: React.FC<SmartDateInputProps> = ({
  value,
  onChange,
  placeholder = 'DD/MM/AAAA',
  required = false,
  id,
  ariaLabel = 'Data (DD/MM/AAAA)',
  className = '',
  inputClassName = '',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const triggerBtnRef = useRef<HTMLButtonElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const parsedCurrent = parseBrDate(value);
  const today = new Date();
  const [viewMonth, setViewMonth] = useState<number>(
    parsedCurrent ? parsedCurrent.month : today.getMonth() + 1
  );
  const [viewYear, setViewYear] = useState<number>(
    parsedCurrent ? parsedCurrent.year : today.getFullYear()
  );
  const [coords, setCoords] = useState<{ top: number; left: number; openAbove: boolean }>({
    top: 0,
    left: 0,
    openAbove: false,
  });

  const updatePopoverPosition = useCallback(() => {
    const btn = containerRef.current || triggerBtnRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const popoverHeight = 295;
    const popoverWidth = 264;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openAbove = spaceBelow < popoverHeight && rect.top > popoverHeight;
    const top = openAbove ? rect.top - popoverHeight - 6 : rect.bottom + 6;
    const left = Math.max(
      8,
      Math.min(rect.left, window.innerWidth - popoverWidth - 8)
    );
    setCoords({ top, left, openAbove });
  }, []);

  const handleToggleCalendar = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isOpen) {
      const p = parseBrDate(value);
      if (p) {
        setViewMonth(p.month);
        setViewYear(p.year);
      } else {
        const now = new Date();
        setViewMonth(now.getMonth() + 1);
        setViewYear(now.getFullYear());
      }
      updatePopoverPosition();
      setIsOpen(true);
    } else {
      setIsOpen(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;

    const handleOutsideClick = (ev: MouseEvent) => {
      const target = ev.target as Node;
      if (
        popoverRef.current?.contains(target) ||
        containerRef.current?.contains(target)
      ) {
        return;
      }
      setIsOpen(false);
    };

    const handleKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        setIsOpen(false);
      }
    };

    const handleScrollOrResize = () => {
      updatePopoverPosition();
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
    };
  }, [isOpen, updatePopoverPosition]);

  const handleTextChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    if (!raw.trim()) {
      onChange('');
      return;
    }
    onChange(formatBrDateInput(raw));
  };

  const handlePrevMonth = () => {
    if (viewMonth === 1) {
      setViewMonth(12);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 12) {
      setViewMonth(1);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleSelectDay = (day: number) => {
    onChange(formatPartsToBr(day, viewMonth, viewYear));
    setIsOpen(false);
  };

  const handleSelectToday = () => {
    const now = new Date();
    onChange(formatPartsToBr(now.getDate(), now.getMonth() + 1, now.getFullYear()));
    setIsOpen(false);
  };

  const handleClear = () => {
    onChange('');
    setIsOpen(false);
  };

  // Compute calendar grid days
  const firstDayOfWeek = new Date(viewYear, viewMonth - 1, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth, 0).getDate();
  const leadingBlanks = Array.from({ length: firstDayOfWeek }, (_, i) => i);
  const monthDays = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  return (
    <div ref={containerRef} className={`relative flex items-center ${className}`}>
      <button
        ref={triggerBtnRef}
        type="button"
        onClick={handleToggleCalendar}
        title="Abrir calendário"
        aria-label="Abrir seletor visual de data"
        aria-expanded={isOpen}
        className={`absolute left-1.5 z-10 p-1 rounded transition-colors cursor-pointer flex items-center justify-center ${
          isOpen
            ? 'bg-[#4C1D24] text-white'
            : 'text-[#854D0E] hover:bg-[#FBF7EE] hover:text-[#4C1D24]'
        }`}
      >
        <Calendar size={14} strokeWidth={1.75} />
      </button>

      <input
        id={id}
        type="text"
        inputMode="numeric"
        maxLength={10}
        required={required}
        value={value}
        onChange={handleTextChange}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className={`w-full pl-8 pr-2.5 py-2.5 text-xs font-mono text-[#1C1917] bg-white border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E] ${inputClassName}`}
      />

      {isOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            onClick={(e) => e.stopPropagation()}
            style={{ top: `${coords.top}px`, left: `${coords.left}px` }}
            className="fixed z-[100] w-[264px] bg-white rounded-xl border border-[#E7E5E4] shadow-xl p-3 space-y-2.5 select-none"
            role="dialog"
            aria-label="Selecionar data"
          >
            {/* Month / Year Navigation */}
            <div className="flex items-center justify-between gap-1 pb-2 border-b border-[#E7E5E4]">
              <button
                type="button"
                onClick={handlePrevMonth}
                className="p-1 rounded-md text-[#57534E] hover:text-[#4C1D24] hover:bg-[#F8F7F6] cursor-pointer"
                aria-label="Mês anterior"
              >
                <ChevronLeft className="w-4 h-4" strokeWidth={1.75} />
              </button>

              <div className="text-xs font-semibold text-[#1C1917]">
                {MONTH_NAMES_PT[viewMonth - 1]} {viewYear}
              </div>

              <button
                type="button"
                onClick={handleNextMonth}
                className="p-1 rounded-md text-[#57534E] hover:text-[#4C1D24] hover:bg-[#F8F7F6] cursor-pointer"
                aria-label="Próximo mês"
              >
                <ChevronRight className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>

            {/* Weekday Header */}
            <div className="grid grid-cols-7 gap-1 text-center">
              {WEEKDAY_LABELS.map((wd, idx) => (
                <span
                  key={idx}
                  className="text-[10px] font-semibold text-[#57534E] py-0.5"
                >
                  {wd}
                </span>
              ))}
            </div>

            {/* Day Grid */}
            <div className="grid grid-cols-7 gap-1 text-center">
              {leadingBlanks.map((b) => (
                <span key={`blank_${b}`} className="h-7" />
              ))}

              {monthDays.map((day) => {
                const isSelected =
                  parsedCurrent?.day === day &&
                  parsedCurrent?.month === viewMonth &&
                  parsedCurrent?.year === viewYear;
                const isToday =
                  today.getDate() === day &&
                  today.getMonth() + 1 === viewMonth &&
                  today.getFullYear() === viewYear;

                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => handleSelectDay(day)}
                    className={`h-7 rounded-md text-xs font-mono tabular-nums transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#4C1D24] text-white font-semibold'
                        : isToday
                        ? 'border border-[#854D0E] bg-[#FBF7EE] text-[#4C1D24] font-semibold hover:bg-[#F3E9D2]'
                        : 'text-[#1C1917] hover:bg-[#F8F7F6]'
                    }`}
                  >
                    {day}
                  </button>
                );
              })}
            </div>

            {/* Footer Quick Actions */}
            <div className="pt-2 border-t border-[#E7E5E4] flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleClear}
                className="px-2.5 py-1 rounded text-[11px] font-medium text-[#57534E] hover:text-[#991B1B] hover:bg-red-50 cursor-pointer"
              >
                Limpar
              </button>
              <button
                type="button"
                onClick={handleSelectToday}
                className="px-2.5 py-1 rounded text-[11px] font-semibold bg-[#FBF7EE] text-[#4C1D24] border border-[#854D0E]/40 hover:bg-[#F3E9D2] cursor-pointer"
              >
                Hoje
              </button>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
