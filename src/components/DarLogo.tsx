import { useDarSettings } from '../context/SettingsContext';

interface DarLogoProps {
  compact?: boolean;
  overrideName?: string;
  overrideLogoDataUrl?: string | null;
}

export function DarLogo({
  compact = false,
  overrideName,
  overrideLogoDataUrl,
}: DarLogoProps) {
  const { settings } = useDarSettings();

  const resolvedName = overrideName ?? settings.darName;
  const resolvedLogoUrl =
    overrideLogoDataUrl !== undefined
      ? overrideLogoDataUrl
      : settings.logoDataUrl;

  return (
    <div className="flex items-center gap-3 select-none">
      {/* Unified Dar Al-Arqam logo (renders uploaded custom logo or default vector emblem) */}
      <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FAF2DF] border border-[#C69A42]/45 overflow-hidden">
        {resolvedLogoUrl ? (
          <img
            src={resolvedLogoUrl}
            alt={`شعار ${resolvedName}`}
            className="h-full w-full object-contain p-1"
          />
        ) : (
          <svg
            viewBox="0 0 48 48"
            className="h-8 w-8"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            {/* Outer Islamic arch */}
            <path
              d="M24 5C17.5 9.5 11 15 11 23V37H37V23C37 15 30.5 9.5 24 5Z"
              stroke="#07552F"
              strokeWidth="2.2"
              fill="#FFFFFF"
            />
            {/* Inner gold arch accent */}
            <path
              d="M24 8.5C19 12 14 16.5 14 23V34H34V23C34 16.5 29 12 24 8.5Z"
              stroke="#C69A42"
              strokeWidth="1.2"
            />
            {/* Dome & minaret silhouette */}
            <path
              d="M24 12.5C20.8 14.8 18.5 17.5 18.5 21H29.5C29.5 17.5 27.2 14.8 24 12.5Z"
              fill="#07552F"
            />
            <line
              x1="24"
              y1="10"
              x2="24"
              y2="12.5"
              stroke="#C69A42"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            {/* Open Quran pages */}
            <path
              d="M14.5 27.5C17.5 26.2 21 26.6 24 28.5C27 26.6 30.5 26.2 33.5 27.5V34.5C30.5 33.2 27 33.6 24 35.2C21 33.6 17.5 33.2 14.5 34.5V27.5Z"
              fill="#07552F"
              stroke="#C69A42"
              strokeWidth="1.1"
              strokeLinejoin="round"
            />
            <line
              x1="24"
              y1="28.5"
              x2="24"
              y2="35.2"
              stroke="#FAF2DF"
              strokeWidth="1.2"
            />
          </svg>
        )}
      </div>

      {!compact && (
        <div className="min-w-0">
          <p className="text-lg font-extrabold leading-tight text-[#07552F] whitespace-nowrap truncate max-w-[160px]">
            {resolvedName}
          </p>
          <p className="text-xs font-medium text-[#967023] whitespace-nowrap">
            لتحفيظ القرآن الكريم
          </p>
        </div>
      )}
    </div>
  );
}
