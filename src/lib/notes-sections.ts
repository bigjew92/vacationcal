export type NotesSectionId = 'access' | 'checkout' | 'supplies' | 'house_info' | 'notes';

export const DEFAULT_NOTES_SECTION_ORDER: NotesSectionId[] = [
  'access',
  'checkout',
  'supplies',
  'house_info',
  'notes',
];

export const NOTES_SECTION_LABELS: Record<NotesSectionId, string> = {
  access: 'Wi-Fi & Door lock code',
  checkout: 'Checkout checklist',
  supplies: 'Supplies & shopping',
  house_info: 'House info',
  notes: 'Maintenance & general notes',
};

export function parseNotesSectionOrder(raw?: string | null): NotesSectionId[] {
  const valid = new Set<NotesSectionId>(DEFAULT_NOTES_SECTION_ORDER);
  const result: NotesSectionId[] = [];
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (typeof item === 'string' && valid.has(item as NotesSectionId) && !result.includes(item as NotesSectionId)) {
            result.push(item as NotesSectionId);
          }
        }
      }
    } catch {
      // Ignore malformed JSON and fall back to default order.
    }
  }
  for (const id of DEFAULT_NOTES_SECTION_ORDER) {
    if (!result.includes(id)) result.push(id);
  }
  return result;
}
