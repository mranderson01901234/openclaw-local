import React, { useState, CSSProperties, ReactNode } from 'react';
import { getNavItemStyle } from './styles';

export interface NavItemProps {
  label: ReactNode;
  active?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  style?: CSSProperties;
}

export function NavItem({
  label,
  active = false,
  disabled = false,
  onClick,
  style,
}: NavItemProps) {
  const [isHovered, setIsHovered] = useState(false);

  const navStyle = {
    ...getNavItemStyle({ active, disabled, isHovered }),
    ...style,
  };

  const handleClick = () => {
    if (!disabled && onClick) {
      onClick();
    }
  };

  return (
    <button
      type="button"
      style={navStyle}
      onClick={handleClick}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      disabled={disabled}
      aria-current={active ? 'page' : undefined}
    >
      {label}
    </button>
  );
}
