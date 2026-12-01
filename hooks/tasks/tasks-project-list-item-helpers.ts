export function parseProjectSchedule(
  extraData: string | null,
): { reminderOption?: string; repeatOption?: string } | null {
  if (!extraData) return null;
  try {
    const parsed = JSON.parse(extraData) as {
      schedule?: { reminderOption?: string; repeatOption?: string };
    };
    return parsed.schedule ?? null;
  } catch {
    return null;
  }
}
