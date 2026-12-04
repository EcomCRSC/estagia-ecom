import React, { useRef } from 'react';
import { Calendar } from 'lucide-react';
import {
  formatBrDateInput,
  brDateToIsoInput,
  isoInputToBrDate,
} from '../utils/dateUtils';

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

/**
 * Dual-mode date input:
 * 1) Automatic DD/MM/AAAA masking while typing digits.
 * 2) Clickable Calendar button opening the visual date picker.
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
  const nativePickerRef = useRef<HTMLInputElement>(null);

  const handleTextChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    if (!raw.trim()) {
      onChange('');
      return;
    }
    onChange(formatBrDateInput(raw));
  };

  const handleOpenPicker = () => {
    const el = nativePickerRef.current;
    if (!el) return;
    if (typeof (el as any).showPicker === 'function') {
      try {
        (el as any).showPicker();
        return;
      } catch {
        // Fallback to focus/click below
      }
    }
    el.focus();
    el.click();
  };

  const handleNativeDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const iso = e.target.value;
    if (!iso) {
      onChange('');
      return;
    }
    const formatted = isoInputToBrDate(iso);
    if (formatted) {
      onChange(formatted);
    }
  };

  const isoValue = brDateToIsoInput(value);

  return (
    <div className={`relative flex items-center ${className}`}>
      <button
        type="button"
        onClick={handleOpenPicker}
        title="Abrir calendário"
        aria-label="Abrir seletor visual de data"
        className="absolute left-1.5 z-10 p-1 rounded text-[#854D0E] hover:bg-[#FBF7EE] hover:text-[#4C1D24] transition-colors cursor-pointer flex items-center justify-center"
      >
        <Calendar size={14} strokeWidth={1.75} />
      </button>

      <input
        ref={nativePickerRef}
        type="date"
        value={isoValue}
        onChange={handleNativeDateChange}
        tabIndex={-1}
        aria-hidden="true"
        className="sr-only pointer-events-none"
      />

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
    </div>
  );
};
