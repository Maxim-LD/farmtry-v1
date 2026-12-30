import { useRef, type ClipboardEvent, type KeyboardEvent } from 'react';

interface OtpInputProps {
  value: string;
  onChange: (value: string) => void;
  variant?: 'verify' | 'reset';
  disabled?: boolean;
}

export function OtpInput({
  value,
  onChange,
  variant = 'verify',
  disabled = false,
}: OtpInputProps) {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] ?? '');

  const focusIndex = (index: number) => {
    const clamped = Math.max(0, Math.min(5, index));
    inputRefs.current[clamped]?.focus();
    inputRefs.current[clamped]?.select();
  };

  const handleChange = (index: number, raw: string) => {
    const clean = raw.replace(/\D/g, '');
    if (!clean) {
      const next = [...digits];
      next[index] = '';
      onChange(next.join(''));
      return;
    }

    if (clean.length > 1) {
      const next = [...digits];
      for (let offset = 0; offset < clean.length && index + offset < 6; offset += 1) {
        next[index + offset] = clean[offset];
      }
      onChange(next.join(''));
      focusIndex(Math.min(5, index + clean.length));
      return;
    }

    const next = [...digits];
    next[index] = clean;
    onChange(next.join(''));
    if (index < 5) {
      focusIndex(index + 1);
    }
  };

  const handleKeyDown = (index: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (digits[index]) {
        const next = [...digits];
        next[index] = '';
        onChange(next.join(''));
      } else if (index > 0) {
        const next = [...digits];
        next[index - 1] = '';
        onChange(next.join(''));
        focusIndex(index - 1);
      }
      e.preventDefault();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      focusIndex(index - 1);
    } else if (e.key === 'ArrowRight' && index < 5) {
      e.preventDefault();
      focusIndex(index + 1);
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    onChange(pasted);
    focusIndex(Math.min(5, pasted.length));
  };

  return (
    <div className="grid grid-cols-6 gap-2.5 sm:gap-3.5">
      {digits.map((digit, index) => {
        const isFilled = Boolean(digit);
        const boxClass =
          variant === 'verify'
            ? `h-14 sm:h-16 rounded-xl font-heading text-2xl font-bold text-center transition-all focus:outline-none ${
                isFilled
                  ? 'bg-white text-[#191c19] shadow-[0_0_0_2px_rgba(30,77,43,0.4),0_1px_2px_0_rgba(0,0,0,0.05)]'
                  : 'bg-[#f3f4ef] text-[#191c19] shadow-xs focus:bg-white focus:shadow-[0_0_0_2px_#023616,0_1px_2px_0_rgba(0,0,0,0.05)]'
              }`
            : `h-12 sm:h-14 rounded-lg border font-sans text-xl font-bold text-center transition-all focus:outline-none ${
                isFilled
                  ? 'border-brand-primary bg-[#f9faf4] text-slate-900 shadow-[0_0_0_2px_rgba(30,77,43,0.2),0_1px_2px_0_rgba(0,0,0,0.05)]'
                  : 'border-slate-300 bg-white text-slate-900 shadow-xs focus:border-brand-primary focus:bg-[#f9faf4] focus:shadow-[0_0_0_2px_rgba(30,77,43,0.2)]'
              }`;

        return (
          <input
            key={index}
            ref={(el) => {
              inputRefs.current[index] = el;
            }}
            type="text"
            inputMode="numeric"
            autoComplete={index === 0 ? 'one-time-code' : 'off'}
            maxLength={6}
            disabled={disabled}
            value={digit}
            placeholder="•"
            aria-label={`Verification digit ${index + 1}`}
            onChange={(e) => handleChange(index, e.target.value)}
            onKeyDown={(e) => handleKeyDown(index, e)}
            onPaste={handlePaste}
            className={`${boxClass} placeholder:text-slate-300`}
          />
        );
      })}
    </div>
  );
}
