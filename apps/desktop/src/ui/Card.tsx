import React, { useState, CSSProperties, ReactNode, KeyboardEvent } from 'react';
import { getCardStyle } from './styles';

export interface CardProps {
  children: ReactNode;
  selectable?: boolean;
  selected?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  style?: CSSProperties;
}

export function Card({
  children,
  selectable = false,
  selected = false,
  disabled = false,
  onClick,
  style,
}: CardProps) {
  const [isHovered, setIsHovered] = useState(false);

  const cardStyle = {
    ...getCardStyle({ selectable, selected, disabled, isHovered }),
    ...style,
  };

  const handleClick = () => {
    if (!disabled && onClick) {
      onClick();
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if ((e.key === 'Enter' || e.key === ' ') && !disabled && onClick) {
      e.preventDefault();
      onClick();
    }
  };

  if (selectable) {
    return (
      <div
        style={cardStyle}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-pressed={selected}
        aria-disabled={disabled}
      >
        {children}
      </div>
    );
  }

  return <div style={cardStyle}>{children}</div>;
}
