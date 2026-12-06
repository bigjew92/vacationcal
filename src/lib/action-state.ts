export type ActionState = { ok?: boolean; error?: string; message?: string; secret?: string };
export const initialState: ActionState = {};

export function str(fd: FormData, key: string, max = 2000): string {
  const v = fd.get(key);
  return typeof v === 'string' ? v.trim().slice(0, max) : '';
}
