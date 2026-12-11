import type { SiteFontKey } from '@/types';
import { SITE_FONTS } from '@/lib/site-design';

interface Props {
  siteId: string;
  fontKey: SiteFontKey;
  onChange: (key: SiteFontKey) => void;
}

export function FontSelector({ siteId, fontKey, onChange }: Props) {
  return (
    <select
      className="font-selector"
      value={fontKey}
      aria-label="Site font"
      onChange={(e: React.ChangeEvent<HTMLSelectElement>) => {
        onChange(e.target.value as SiteFontKey);
      }}
    >
      {SITE_FONTS.map((font) => (
        <option key={font.key} value={font.key}>
          {font.label}
        </option>
      ))}
    </select>
  );
}
