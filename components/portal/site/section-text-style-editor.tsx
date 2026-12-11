'use client';

import type { SectionTextStyleKey } from '@/types';
import { SECTION_TEXT_STYLE_KEYS } from '@/lib/site-design';
import type { ReactNode } from 'react';


interface SectionTextStyleEditorProps {
  siteId: string;
  textStyle?: Partial<Record<SectionTextStyleKey, string>>;
  onChange: (textStyle: Partial<Record<SectionTextStyleKey, string>>) => void;
  children?: ReactNode;
}

export function SectionTextStyleEditor({
  textStyle,
  onChange,
  children,
}: SectionTextStyleEditorProps) {
  return (
    <div className="section-text-style-editor">
      <h2>Section Text Style</h2>
      {SECTION_TEXT_STYLE_KEYS.map((key) => (
        <div key={key} className="section-text-style-editor__field">
          <label>
            {key}
          </label>
          <input
            type="text"
            value={textStyle?.[key] ?? ''}
            onChange={(e) => {
              const next: Partial<Record<SectionTextStyleKey, string>> = { ...textStyle };
              next[key] = e.target.value;
              onChange(next);
            }}
          />
        </div>
      ))}
      {children}
    </div>
  );
}
