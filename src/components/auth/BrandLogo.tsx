import farmtryLogo from '@/assets/auth/farmtry-logo.png';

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
    <span className={`relative inline-block shrink-0 overflow-hidden ${sizeMap[size]} ${className}`}>
      <img
        src={farmtryLogo}
        alt="FarmTry logo"
        className="pointer-events-none absolute left-[-122.13%] top-[-31.45%] h-[186.18%] w-[309.05%] max-w-none"
      />
    </span>
  );
}
