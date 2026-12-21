import React from 'react';

export const BRAND_LOGO_SRC =
  '/assets/aistudio/file_00000000fcf0820e8c306e4f11590ff8_a1f4562e.png';

interface BrandLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  onDark?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BrandLogoProps['size']>, string> = {
  xs: 'h-6 w-auto',
  sm: 'h-8 sm:h-9 w-auto',
  md: 'h-9 sm:h-10 w-auto',
  lg: 'h-12 sm:h-14 w-auto',
};

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'md',
  onDark = false,
  className = '',
}) => {
  const img = (
    <img
      src={BRAND_LOGO_SRC}
      alt="Recebaí — Suas entregas, sempre conectadas!"
      referrerPolicy="no-referrer"
      className={`${SIZE_CLASSES[size]} object-contain select-none shrink-0 ${
        onDark ? '' : className
      }`}
    />
  );

  if (onDark) {
    return (
      <span
        className={`inline-flex items-center justify-center bg-white rounded-xl shadow-sm shrink-0 ${
          size === 'lg' ? 'px-3.5 py-2' : 'px-2.5 py-1'
        } ${className}`}
      >
        {img}
      </span>
    );
  }

  return img;
};
