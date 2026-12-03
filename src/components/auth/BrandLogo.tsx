import farmtryIcon from '@/assets/auth/farmtry-icon.png';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const sizeMap = {
  sm: 'h-5 w-5',
  md: 'h-8 w-8',
  lg: 'h-10 w-10',
};

export function BrandLogo({ size = 'md', className = '' }: BrandLogoProps) {
  return (
    <img
      src={farmtryIcon}
      alt="FarmTry logo"
      className={`inline-block shrink-0 object-contain ${sizeMap[size]} ${className}`}
    />
  );
}
