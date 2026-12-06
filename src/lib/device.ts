const KEY = "waterline:device";
let memoryId: string | null = null;

export function getDeviceId(): string {
  try {
    const stored = window.localStorage.getItem(KEY);
    if (stored) return stored;
    const id = crypto.randomUUID();
    window.localStorage.setItem(KEY, id);
    return id;
  } catch {
    memoryId ??= crypto.randomUUID();
    return memoryId;
  }
}
