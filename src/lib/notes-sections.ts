export type NotesSectionId = 'access' | 'contacts' | 'arrival' | 'checkout' | 'supplies' | 'house_info' | 'notes';

export const DEFAULT_NOTES_SECTION_ORDER: NotesSectionId[] = [
  'access',
  'checkout',
  'arrival',
  'supplies',
  'contacts',
  'house_info',
  'notes',
];

export const NOTES_SECTION_LABELS: Record<NotesSectionId, string> = {
  access: 'Wi-Fi & Door lock code',
  checkout: 'Checkout checklist',
  arrival: 'Arrival checklist',
  supplies: 'Supplies & shopping',
  contacts: 'Emergency & local contacts',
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

export function parseHiddenSections(raw?: string | null): NotesSectionId[] {
  const valid = new Set<NotesSectionId>(DEFAULT_NOTES_SECTION_ORDER);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((id): id is NotesSectionId => typeof id === 'string' && valid.has(id as NotesSectionId));
    }
  } catch {
    // Ignore malformed JSON.
  }
  return [];
}
