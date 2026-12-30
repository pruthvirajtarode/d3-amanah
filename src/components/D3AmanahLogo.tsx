import React from 'react';

interface D3AmanahLogoProps {
  variant?: 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

/**
 * Official Daredevil Digital ribbon mark paired with clean D3 | AMANAH lockup.
 * Matches Sir's confirmed D3 Services brand logo across light and dark surfaces.
 */
export const D3AmanahLogo: React.FC<D3AmanahLogoProps> = ({
  variant = 'light',
  size = 'md',
  className = '',
}) => {
  const isDark = variant === 'dark';
  const markHeight = size === 'lg' ? 'h-12 sm:h-14' : size === 'sm' ? 'h-7' : 'h-9';
  const dividerHeight = size === 'lg' ? 'h-10 sm:h-11' : size === 'sm' ? 'h-6' : 'h-7';
  const titleSize =
    size === 'lg' ? 'text-2xl sm:text-3xl' : size === 'sm' ? 'text-sm' : 'text-lg';
  const subSize = size === 'lg' ? 'text-xs' : size === 'sm' ? 'text-[9px]' : 'text-[10px]';

  return (
    <div className={`inline-flex items-center gap-3 select-none ${className}`}>
      <img
        src="/d3-ribbon-mark.png"
        alt="Daredevil Digital D3"
        className={`${markHeight} w-auto object-contain shrink-0`}
      />
      <div
        className={`w-[1.5px] ${dividerHeight} shrink-0 ${
          isDark ? 'bg-white/30' : 'bg-slate-300'
        }`}
      />
      <div className="leading-none text-left">
        <div
          className={`font-heading font-extrabold tracking-[0.08em] ${titleSize} ${
            isDark ? 'text-white' : 'text-[#0D113E]'
          }`}
        >
          AMANAH
        </div>
        <div
          className={`font-medium mt-1 ${subSize} ${
            isDark ? 'text-white/70' : 'text-slate-500'
          }`}
        >
          by Daredevil Digital
        </div>
      </div>
    </div>
  );
};
