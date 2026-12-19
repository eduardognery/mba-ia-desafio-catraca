export type ValidatedEventInput = {
  name: string;
  location: string;
  startsAt: Date;
  capacity: number;
  priceCents: number;
};

export type EventValidationResult =
  | { ok: true; value: ValidatedEventInput }
  | { ok: false; errors: Record<string, string> };

export function validateEventInput(input: unknown, now?: Date): EventValidationResult;
export function formatSaoPauloIso(value: Date | string): string;
