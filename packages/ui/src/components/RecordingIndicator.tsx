type RecordingStatus = 'idle' | 'connecting' | 'listening' | 'processing' | 'error';

interface RecordingIndicatorProps {
  status: RecordingStatus;
  elapsedSeconds: number;
  interimText: string;
  errorMessage: string | null;
  onToggle: () => void;
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const MicrophoneIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" className="w-8 h-8">
    <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z" />
    <path d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z" />
  </svg>
);

const SpinnerIcon = () => (
  <svg className="w-8 h-8 animate-spin" viewBox="0 0 24 24" fill="none">
    <circle
      className="opacity-25"
      cx="12"
      cy="12"
      r="10"
      stroke="currentColor"
      strokeWidth="4"
    />
    <path
      className="opacity-75"
      fill="currentColor"
      d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
    />
  </svg>
);

const ErrorIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" className="w-8 h-8">
    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z" />
  </svg>
);

export function RecordingIndicator({
  status,
  elapsedSeconds,
  interimText,
  errorMessage,
  onToggle,
}: RecordingIndicatorProps) {
  const buttonClasses: Record<RecordingStatus, string> = {
    idle: 'bg-gray-200 text-gray-600 hover:bg-gray-300 transition-colors',
    connecting: 'bg-yellow-400 text-white animate-pulse',
    listening: 'bg-red-500 text-white',
    processing: 'bg-blue-500 text-white',
    error: 'bg-white text-red-500 ring-4 ring-red-500',
  };

  const showTime = status === 'listening' || status === 'processing';

  return (
    <div className="flex flex-col items-center gap-3">
      <style>{`
        @keyframes sound-wave {
          0% { transform: scale(1); opacity: 0.6; }
          100% { transform: scale(2.2); opacity: 0; }
        }
        .sound-wave-ring {
          animation: sound-wave 1.5s ease-out infinite;
        }
        .sound-wave-ring-delayed {
          animation: sound-wave 1.5s ease-out 0.5s infinite;
        }
        .sound-wave-ring-delayed-2 {
          animation: sound-wave 1.5s ease-out 1s infinite;
        }
      `}</style>

      {/* Toggle button with optional wave rings */}
      <div className="relative flex items-center justify-center">
        {status === 'listening' && (
          <>
            <span className="sound-wave-ring absolute w-20 h-20 rounded-full border-2 border-red-400" />
            <span className="sound-wave-ring-delayed absolute w-20 h-20 rounded-full border-2 border-red-400" />
            <span className="sound-wave-ring-delayed-2 absolute w-20 h-20 rounded-full border-2 border-red-400" />
          </>
        )}
        <button
          type="button"
          onClick={onToggle}
          className={`relative z-10 w-20 h-20 rounded-full flex items-center justify-center cursor-pointer ${buttonClasses[status]}`}
          aria-label={status === 'idle' ? 'Start recording' : 'Stop recording'}
        >
          {status === 'processing' ? (
            <SpinnerIcon />
          ) : status === 'error' ? (
            <ErrorIcon />
          ) : (
            <MicrophoneIcon />
          )}
        </button>
      </div>

      {/* Elapsed time */}
      {showTime && (
        <span className="text-sm font-mono text-gray-700">
          {formatTime(elapsedSeconds)}
        </span>
      )}

      {/* Interim transcript text */}
      {status === 'listening' && interimText && (
        <p className="text-sm italic text-gray-500 max-w-xs text-center line-clamp-2">
          {interimText}
        </p>
      )}

      {/* Error banner */}
      {status === 'error' && errorMessage && (
        <div className="flex items-center gap-2 bg-red-50 border border-red-300 text-red-700 rounded-lg px-4 py-2 text-sm max-w-xs">
          <span className="flex-1">{errorMessage}</span>
          <button
            type="button"
            onClick={onToggle}
            className="text-red-400 hover:text-red-600 font-bold cursor-pointer"
            aria-label="Dismiss error"
          >
            &times;
          </button>
        </div>
      )}
    </div>
  );
}

export type { RecordingStatus, RecordingIndicatorProps };
