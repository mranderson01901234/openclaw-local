import React, { useState, CSSProperties, SelectHTMLAttributes } from 'react';
import { selectStyle, selectFocusStyle, selectDisabledStyle } from './styles';

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'style'> {
  options: SelectOption[];
  style?: CSSProperties;
}

export function Select({
  options,
  disabled = false,
  style,
  ...rest
}: SelectProps) {
  const [isFocused, setIsFocused] = useState(false);

  const computedStyle: CSSProperties = {
    ...selectStyle,
    ...(isFocused ? selectFocusStyle : {}),
    ...(disabled ? selectDisabledStyle : {}),
    ...style,
  };

  return (
    <select
      style={computedStyle}
      disabled={disabled}
      onFocus={() => setIsFocused(true)}
      onBlur={() => setIsFocused(false)}
      {...rest}
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}
