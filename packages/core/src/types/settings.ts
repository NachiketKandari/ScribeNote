export interface AppSettings {
  deepgramApiKey: string;
  deepgramModel: string;
  deepgramLanguage: string;
  selectedAudioDevice: string;
  hotkey: string;
  autoPaste: boolean;
  theme: 'light' | 'dark';
}

export const DEFAULT_SETTINGS: AppSettings = {
  deepgramApiKey: '',
  deepgramModel: 'nova-2',
  deepgramLanguage: 'en',
  selectedAudioDevice: '',
  hotkey: 'CommandOrControl+Shift+Space',
  autoPaste: true,
  theme: 'light',
};
