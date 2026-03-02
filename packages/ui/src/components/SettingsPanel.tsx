import { useState, useEffect } from "react";

interface SettingsPanelProps {
  isOpen: boolean;
  onClose: () => void;
  // Current values
  apiKey: string;
  model: string;
  language: string;
  selectedDevice: string;
  availableDevices: string[];
  hotkey: string;
  autoPaste: boolean;
  theme: "light" | "dark";
  // Callbacks
  onApiKeyChange: (key: string) => void;
  onModelChange: (model: string) => void;
  onLanguageChange: (language: string) => void;
  onDeviceChange: (device: string) => void;
  onHotkeyChange: (hotkey: string) => void;
  onAutoPasteChange: (enabled: boolean) => void;
  onThemeChange: (theme: "light" | "dark") => void;
}

const MODEL_OPTIONS = [
  { value: "nova-2", label: "Nova 2" },
  { value: "nova", label: "Nova" },
  { value: "enhanced", label: "Enhanced" },
  { value: "base", label: "Base" },
];

const LANGUAGE_OPTIONS = [
  { value: "en", label: "English" },
  { value: "es", label: "Spanish" },
  { value: "fr", label: "French" },
  { value: "de", label: "German" },
  { value: "pt", label: "Portuguese" },
  { value: "ja", label: "Japanese" },
  { value: "zh", label: "Chinese" },
  { value: "ko", label: "Korean" },
];

export function SettingsPanel({
  isOpen,
  onClose,
  apiKey,
  model,
  language,
  selectedDevice,
  availableDevices,
  hotkey,
  autoPaste,
  theme,
  onApiKeyChange,
  onModelChange,
  onLanguageChange,
  onDeviceChange,
  onHotkeyChange,
  onAutoPasteChange,
  onThemeChange,
}: SettingsPanelProps) {
  const [showApiKey, setShowApiKey] = useState(false);
  const [visible, setVisible] = useState(false);

  // Animate panel in after mount when isOpen becomes true
  useEffect(() => {
    if (isOpen) {
      // Small delay so the browser paints the off-screen state first
      const id = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(id);
    }
    setVisible(false);
  }, [isOpen]);

  if (!isOpen) return null;

  const isDark = theme === "dark";
  const panelBg = isDark ? "bg-gray-900 text-gray-100" : "bg-white text-gray-900";
  const sectionTitle = isDark ? "text-gray-300" : "text-gray-600";
  const inputClasses = isDark
    ? "w-full rounded-md border border-gray-700 bg-gray-800 px-3 py-2 text-sm text-gray-100 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
    : "w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500";
  const divider = isDark ? "border-gray-700" : "border-gray-200";

  return (
    <>
      {/* Backdrop */}
      <div
        className={`fixed inset-0 z-40 bg-black/50 transition-opacity duration-300 ${visible ? "opacity-100" : "opacity-0"}`}
        onClick={onClose}
      />

      {/* Panel */}
      <div
        className={`fixed right-0 top-0 z-50 h-full w-80 ${panelBg} shadow-xl transition-transform duration-300 ease-in-out ${visible ? "translate-x-0" : "translate-x-full"}`}
      >
        {/* Header */}
        <div className={`flex items-center justify-between border-b ${divider} px-4 py-3`}>
          <h2 className="text-lg font-semibold">Settings</h2>
          <button
            onClick={onClose}
            className="rounded-md p-1 hover:bg-gray-200 dark:hover:bg-gray-700"
            aria-label="Close settings"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-5 w-5"
              viewBox="0 0 20 20"
              fill="currentColor"
            >
              <path
                fillRule="evenodd"
                d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                clipRule="evenodd"
              />
            </svg>
          </button>
        </div>

        {/* Scrollable content */}
        <div className="overflow-y-auto h-[calc(100%-52px)] px-4 py-4 space-y-6">
          {/* API Configuration */}
          <section>
            <h3 className={`mb-3 text-xs font-semibold uppercase tracking-wider ${sectionTitle}`}>
              API Configuration
            </h3>
            <div className="space-y-3">
              {/* API Key */}
              <div>
                <label className="mb-1 block text-sm font-medium">API Key</label>
                <div className="relative">
                  <input
                    type={showApiKey ? "text" : "password"}
                    value={apiKey}
                    onChange={(e) => onApiKeyChange(e.target.value)}
                    className={inputClasses}
                    placeholder="Enter API key"
                  />
                  <button
                    type="button"
                    onClick={() => setShowApiKey(!showApiKey)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    aria-label={showApiKey ? "Hide API key" : "Show API key"}
                  >
                    {showApiKey ? (
                      // Eye-off icon
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        className="h-4 w-4"
                        viewBox="0 0 20 20"
                        fill="currentColor"
                      >
                        <path
                          fillRule="evenodd"
                          d="M3.707 2.293a1 1 0 00-1.414 1.414l14 14a1 1 0 001.414-1.414l-1.473-1.473A10.014 10.014 0 0019.542 10C18.268 5.943 14.478 3 10 3a9.958 9.958 0 00-4.512 1.074l-1.78-1.781zm4.261 4.26l1.514 1.515a2.003 2.003 0 012.45 2.45l1.514 1.514a4 4 0 00-5.478-5.478z"
                          clipRule="evenodd"
                        />
                        <path d="M12.454 16.697L9.75 13.992a4 4 0 01-3.742-3.741L2.335 6.578A9.98 9.98 0 00.458 10c1.274 4.057 5.065 7 9.542 7 .847 0 1.669-.105 2.454-.303z" />
                      </svg>
                    ) : (
                      // Eye icon
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        className="h-4 w-4"
                        viewBox="0 0 20 20"
                        fill="currentColor"
                      >
                        <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
                        <path
                          fillRule="evenodd"
                          d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z"
                          clipRule="evenodd"
                        />
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              {/* Model */}
              <div>
                <label className="mb-1 block text-sm font-medium">Model</label>
                <select
                  value={model}
                  onChange={(e) => onModelChange(e.target.value)}
                  className={inputClasses}
                >
                  {MODEL_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Language */}
              <div>
                <label className="mb-1 block text-sm font-medium">Language</label>
                <select
                  value={language}
                  onChange={(e) => onLanguageChange(e.target.value)}
                  className={inputClasses}
                >
                  {LANGUAGE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          <hr className={divider} />

          {/* Audio */}
          <section>
            <h3 className={`mb-3 text-xs font-semibold uppercase tracking-wider ${sectionTitle}`}>
              Audio
            </h3>
            <div>
              <label className="mb-1 block text-sm font-medium">Device</label>
              <select
                value={selectedDevice}
                onChange={(e) => onDeviceChange(e.target.value)}
                className={inputClasses}
              >
                {availableDevices.map((device) => (
                  <option key={device} value={device}>
                    {device}
                  </option>
                ))}
              </select>
            </div>
          </section>

          <hr className={divider} />

          {/* Hotkey */}
          <section>
            <h3 className={`mb-3 text-xs font-semibold uppercase tracking-wider ${sectionTitle}`}>
              Hotkey
            </h3>
            <div className="flex items-center gap-3">
              <kbd
                className={`rounded-md border px-3 py-1.5 font-mono text-sm ${isDark ? "border-gray-600 bg-gray-800" : "border-gray-300 bg-gray-100"}`}
              >
                {hotkey}
              </kbd>
              <button
                onClick={() => onHotkeyChange("CmdOrCtrl+Shift+S")}
                className="rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
              >
                Record New Shortcut
              </button>
            </div>
          </section>

          <hr className={divider} />

          {/* Behavior */}
          <section>
            <h3 className={`mb-3 text-xs font-semibold uppercase tracking-wider ${sectionTitle}`}>
              Behavior
            </h3>
            <div className="space-y-4">
              {/* Auto-paste toggle */}
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium">Auto-paste</label>
                <button
                  role="switch"
                  aria-checked={autoPaste}
                  onClick={() => onAutoPasteChange(!autoPaste)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 ${autoPaste ? "bg-blue-600" : "bg-gray-300"}`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow ring-0 transition-transform duration-200 ease-in-out ${autoPaste ? "translate-x-5" : "translate-x-0"}`}
                  />
                </button>
              </div>

              {/* Theme toggle */}
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium">Theme</label>
                <button
                  role="switch"
                  aria-checked={isDark}
                  onClick={() => onThemeChange(isDark ? "light" : "dark")}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 ${isDark ? "bg-blue-600" : "bg-gray-300"}`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow ring-0 transition-transform duration-200 ease-in-out ${isDark ? "translate-x-5" : "translate-x-0"}`}
                  />
                </button>
                <span className="ml-2 text-xs text-gray-500">
                  {isDark ? "Dark" : "Light"}
                </span>
              </div>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
