import React, { CSSProperties, ReactNode } from 'react';
import { getBadgeStyle, BadgeVariant } from './styles';

export interface BadgeProps {
  variant: BadgeVariant;
  children: ReactNode;
  style?: CSSProperties;
}

export function Badge({ variant, children, style }: BadgeProps) {
  const badgeStyle = {
    ...getBadgeStyle(variant),
    ...style,
  };

  return <span style={badgeStyle}>{children}</span>;
}
