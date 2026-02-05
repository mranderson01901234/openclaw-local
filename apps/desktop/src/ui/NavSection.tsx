import React, { CSSProperties } from 'react';
import { navSectionStyle, navSectionFirstStyle } from './styles';

export interface NavSectionProps {
  label: string;
  isFirst?: boolean;
  style?: CSSProperties;
}

export function NavSection({ label, isFirst = false, style }: NavSectionProps) {
  const baseStyle = isFirst ? navSectionFirstStyle : navSectionStyle;

  return (
    <div style={{ ...baseStyle, ...style }} role="presentation">
      {label}
    </div>
  );
}
