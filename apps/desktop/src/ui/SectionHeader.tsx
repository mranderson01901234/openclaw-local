import React, { CSSProperties } from 'react';
import { sectionHeaderTitleStyle, sectionHeaderDescriptionStyle } from './styles';

export interface SectionHeaderProps {
  title: string;
  description?: string;
  style?: CSSProperties;
}

export function SectionHeader({ title, description, style }: SectionHeaderProps) {
  return (
    <div style={style}>
      <h2 style={sectionHeaderTitleStyle}>{title}</h2>
      {description && <p style={sectionHeaderDescriptionStyle}>{description}</p>}
    </div>
  );
}
