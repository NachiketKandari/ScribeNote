import React, { useState } from "react";

interface PostItNoteProps {
  id: string;
  title: string;
  content: string;
  color: string;
  wordCount: number;
  durationMs: number;
  createdAt: string;
  isPinned: boolean;
  onPin: (id: string) => void;
  onCopy: (id: string, content: string) => void;
  onColorChange: (id: string, color: string) => void;
  onDelete: (id: string) => void;
}

const COLOR_MAP: Record<string, string> = {
  yellow: "bg-yellow-200",
  blue: "bg-blue-200",
  green: "bg-green-200",
  pink: "bg-pink-200",
  purple: "bg-purple-200",
  orange: "bg-orange-200",
};

const COLOR_HEX: Record<string, string> = {
  yellow: "#fef08a",
  blue: "#bfdbfe",
  green: "#bbf7d0",
  pink: "#fbcfe8",
  purple: "#e9d5ff",
  orange: "#fed7aa",
};

const COLOR_NAMES = Object.keys(COLOR_MAP);

function hashId(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) | 0;
  }
  return hash;
}

function getRotation(id: string): number {
  const h = hashId(id);
  // Map to range -2 to 2
  return ((((h % 400) + 400) % 400) / 100) - 2;
}

function formatDuration(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function formatRelativeTime(dateStr: string): string {
  const now = Date.now();
  const then = new Date(dateStr).getTime();
  const diffMs = now - then;

  if (diffMs < 0) return "just now";

  const seconds = Math.floor(diffMs / 1000);
  if (seconds < 60) return "just now";

  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;

  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;

  const months = Math.floor(days / 30);
  return `${months}mo ago`;
}

export function PostItNote({
  id,
  title,
  content,
  color,
  wordCount,
  durationMs,
  createdAt,
  isPinned,
  onPin,
  onCopy,
  onColorChange,
  onDelete,
}: PostItNoteProps) {
  const [showColorPicker, setShowColorPicker] = useState(false);
  const rotation = getRotation(id);
  const bgClass = COLOR_MAP[color] ?? COLOR_MAP.yellow;

  return (
    <div
      className={`${bgClass} rounded-lg shadow-md p-4 flex flex-col gap-2 transition-shadow hover:shadow-lg`}
      style={{ transform: `rotate(${rotation}deg)` }}
    >
      <h3 className="font-semibold text-sm text-gray-800 truncate">{title}</h3>

      <p className="text-xs text-gray-700 line-clamp-4 flex-1 whitespace-pre-wrap">
        {content}
      </p>

      <div className="flex items-center justify-between text-[10px] text-gray-500 mt-1">
        <span>{wordCount} words</span>
        <span>{formatDuration(durationMs)}</span>
        <span>{formatRelativeTime(createdAt)}</span>
      </div>

      <div className="flex items-center gap-1 pt-1 border-t border-black/10 relative">
        <button
          type="button"
          onClick={() => onPin(id)}
          className="p-1 rounded hover:bg-black/10 text-gray-600"
          title={isPinned ? "Unpin" : "Pin"}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 20 20"
            fill="currentColor"
            className={`w-4 h-4 ${isPinned ? "text-gray-900" : ""}`}
          >
            <path d="M10.75 2.75a.75.75 0 00-1.5 0v8.614L6.295 8.235a.75.75 0 10-1.09 1.03l4.25 4.5a.75.75 0 001.09 0l4.25-4.5a.75.75 0 00-1.09-1.03l-2.955 3.129V2.75z" />
          </svg>
        </button>

        <button
          type="button"
          onClick={() => onCopy(id, content)}
          className="p-1 rounded hover:bg-black/10 text-gray-600"
          title="Copy"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 20 20"
            fill="currentColor"
            className="w-4 h-4"
          >
            <path d="M7 3.5A1.5 1.5 0 018.5 2h3.879a1.5 1.5 0 011.06.44l3.122 3.12A1.5 1.5 0 0117 6.622V12.5a1.5 1.5 0 01-1.5 1.5h-1v-3.379a3 3 0 00-.879-2.121L10.5 5.379A3 3 0 008.379 4.5H7v-1z" />
            <path d="M4.5 6A1.5 1.5 0 003 7.5v9A1.5 1.5 0 004.5 18h7a1.5 1.5 0 001.5-1.5v-5.879a1.5 1.5 0 00-.44-1.06L9.44 6.439A1.5 1.5 0 008.378 6H4.5z" />
          </svg>
        </button>

        <div className="relative">
          <button
            type="button"
            onClick={() => setShowColorPicker((v) => !v)}
            className="p-1 rounded hover:bg-black/10 text-gray-600"
            title="Change color"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="w-4 h-4"
            >
              <path
                fillRule="evenodd"
                d="M3.5 2A1.5 1.5 0 002 3.5v13A1.5 1.5 0 003.5 18h13a1.5 1.5 0 001.5-1.5V7.621a1.5 1.5 0 00-.44-1.06l-4.12-4.122A1.5 1.5 0 0012.378 2H3.5z"
                clipRule="evenodd"
              />
            </svg>
          </button>
          {showColorPicker && (
            <div className="absolute bottom-full left-0 mb-1 flex gap-1 bg-white rounded-lg shadow-lg p-2 z-10">
              {COLOR_NAMES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    onColorChange(id, c);
                    setShowColorPicker(false);
                  }}
                  className={`w-5 h-5 rounded-full border-2 ${
                    c === color ? "border-gray-800" : "border-transparent"
                  }`}
                  style={{ backgroundColor: COLOR_HEX[c] }}
                  title={c}
                />
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => onDelete(id)}
          className="p-1 rounded hover:bg-black/10 text-gray-600 ml-auto"
          title="Delete"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 20 20"
            fill="currentColor"
            className="w-4 h-4"
          >
            <path
              fillRule="evenodd"
              d="M8.75 1A2.75 2.75 0 006 3.75v.443c-.795.077-1.584.176-2.365.298a.75.75 0 10.23 1.482l.149-.022.841 10.518A2.75 2.75 0 007.596 19h4.807a2.75 2.75 0 002.742-2.53l.841-10.52.149.023a.75.75 0 00.23-1.482A41.03 41.03 0 0014 4.193V3.75A2.75 2.75 0 0011.25 1h-2.5zM10 4c.84 0 1.673.025 2.5.075V3.75c0-.69-.56-1.25-1.25-1.25h-2.5c-.69 0-1.25.56-1.25 1.25v.325C8.327 4.025 9.16 4 10 4zM8.58 7.72a.75.75 0 00-1.5.06l.3 7.5a.75.75 0 101.5-.06l-.3-7.5zm4.34.06a.75.75 0 10-1.5-.06l-.3 7.5a.75.75 0 101.5.06l.3-7.5z"
              clipRule="evenodd"
            />
          </svg>
        </button>
      </div>
    </div>
  );
}

export type { PostItNoteProps };
