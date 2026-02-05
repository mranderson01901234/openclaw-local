import React, { useState, CSSProperties, ReactNode, ButtonHTMLAttributes } from 'react';
import { getButtonStyle, ButtonVariant } from './styles';

export interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'style'> {
  variant?: ButtonVariant;
  children: ReactNode;
  style?: CSSProperties;
}

export function Button({
  variant = 'secondary',
  children,
  disabled = false,
  style,
  ...rest
}: ButtonProps) {
  const [isHovered, setIsHovered] = useState(false);

  const buttonStyle = {
    ...getButtonStyle(variant, isHovered, disabled),
    ...style,
  };

  return (
    <button
      type="button"
      style={buttonStyle}
      disabled={disabled}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      {...rest}
    >
      {children}
    </button>
  );
}
