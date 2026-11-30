import React, { useState, useEffect, useRef } from 'react';

export interface NumericInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> {
  value: number;
  onValueChange: (value: number) => void;
  min?: number;
  max?: number;
}

/**
 * Clean integer input that never leaves a sticky defaulted "0" when the user types.
 * Displays an empty input with a subtle placeholder when the numeric value is 0,
 * clears any leading zero immediately on input, and supports full deletion while editing.
 */
export const NumericInput: React.FC<NumericInputProps> = ({
  value,
  onValueChange,
  min = 0,
  max,
  placeholder,
  onFocus,
  onBlur,
  ...rest
}) => {
  const formatForDisplay = (num: number): string => {
    if (!Number.isFinite(num) || num === 0) return '';
    return String(Math.trunc(num));
  };

  const [displayValue, setDisplayValue] = useState<string>(() => formatForDisplay(value));
  const isFocusedRef = useRef(false);

  useEffect(() => {
    const currentParsed = displayValue === '' ? 0 : parseInt(displayValue, 10);
    if (!isFocusedRef.current) {
      setDisplayValue(formatForDisplay(value));
    } else if (value !== currentParsed) {
      setDisplayValue(formatForDisplay(value));
    }
  }, [value]);

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    isFocusedRef.current = true;
    if (displayValue === '0') {
      setDisplayValue('');
    }
    onFocus?.(e);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let digits = e.target.value.replace(/[^\d]/g, '');
    // Strip leading zeros whenever another digit is present (e.g. "05" -> "5")
    digits = digits.replace(/^0+(?=\d)/, '');

    if (digits === '') {
      setDisplayValue('');
      onValueChange(0);
      return;
    }

    // If user types a single "0", allow clearing cleanly on next digit or blur
    if (digits === '0') {
      setDisplayValue('');
      onValueChange(0);
      return;
    }

    let parsed = parseInt(digits, 10);
    if (Number.isNaN(parsed)) {
      setDisplayValue('');
      onValueChange(0);
      return;
    }

    if (max !== undefined && parsed > max) {
      parsed = max;
      digits = String(max);
    }

    setDisplayValue(digits);
    onValueChange(parsed);
  };

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    isFocusedRef.current = false;

    if (displayValue === '' || displayValue === '0') {
      setDisplayValue('');
      if (min > 0) {
        onValueChange(min);
        setDisplayValue(String(min));
      } else {
        onValueChange(0);
      }
    } else {
      let parsed = parseInt(displayValue, 10);
      if (Number.isNaN(parsed)) parsed = 0;
      if (min !== undefined && parsed < min) parsed = min;
      if (max !== undefined && parsed > max) parsed = max;
      setDisplayValue(formatForDisplay(parsed));
      onValueChange(parsed);
    }

    onBlur?.(e);
  };

  return (
    <input
      {...rest}
      type="text"
      inputMode="numeric"
      pattern="[0-9]*"
      value={displayValue}
      placeholder={placeholder ?? '0'}
      onFocus={handleFocus}
      onChange={handleChange}
      onBlur={handleBlur}
    />
  );
};
