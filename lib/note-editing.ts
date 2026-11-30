export const NOTE_MAX_LENGTH = 100000;

// Clipboard replacement must honor the same limit as typing into the textarea.
export function replaceNoteSelection(body: string, start: number, end: number, text: string) {
  const from = Math.max(0, Math.min(body.length, start));
  const to = Math.max(from, Math.min(body.length, end));
  const room = Math.max(0, NOTE_MAX_LENGTH - (body.length - (to - from)));
  const inserted = text.replace(/\r\n?/g, "\n").slice(0, room);
  return { body: body.slice(0, from) + inserted + body.slice(to), caret: from + inserted.length };
}
