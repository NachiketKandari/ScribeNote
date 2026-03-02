import React from "react";
import { PostItNote } from "./PostItNote";
import type { PostItNoteProps } from "./PostItNote";

interface PostItGridProps {
  notes: Array<PostItNoteProps & { id: string }>;
  onPin: (id: string) => void;
  onCopy: (id: string, content: string) => void;
  onColorChange: (id: string, color: string) => void;
  onDelete: (id: string) => void;
}

export function PostItGrid({
  notes,
  onPin,
  onCopy,
  onColorChange,
  onDelete,
}: PostItGridProps) {
  if (notes.length === 0) {
    return (
      <div className="flex items-center justify-center py-20 text-gray-400 text-sm">
        No notes yet. Start recording to create your first note.
      </div>
    );
  }

  const sorted = [...notes].sort((a, b) => {
    // Pinned first
    if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
    // Then by createdAt descending
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-4">
      {sorted.map((note) => (
        <PostItNote
          key={note.id}
          {...note}
          onPin={onPin}
          onCopy={onCopy}
          onColorChange={onColorChange}
          onDelete={onDelete}
        />
      ))}
    </div>
  );
}

export type { PostItGridProps };
