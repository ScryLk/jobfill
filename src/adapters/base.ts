import type { ProfileFieldKey } from '@/types';

export interface ATSAdapter {
  name: string;
  matches(hostname: string, url: string): boolean;
  detectForm(doc: Document): HTMLFormElement | HTMLElement[] | null;
  fieldMappings?: Record<string, ProfileFieldKey>;
  quirks?: {
    waitFor?: string;
    multiStep?: boolean;
    requiresScroll?: boolean;
    shadowDom?: boolean;
    eventStrategy?: 'react' | 'vue' | 'angular' | 'native';
  };
  extractJobDescription?(doc: Document): string | null;
  onBeforeFill?(form: HTMLFormElement): Promise<void>;
  onAfterFill?(form: HTMLFormElement): Promise<void>;
}
