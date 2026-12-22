export type FerramentaActionState = {
  success: boolean;
  message: string;
  ferramentaId?: string;
  fieldErrors?: Record<string, string[]>;
};

export function flattenFieldErrors(
  issues: { path: PropertyKey[]; message: string }[],
): Record<string, string[]> {
  const errors: Record<string, string[]> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "form");
    if (!errors[key]) errors[key] = [];
    errors[key].push(issue.message);
  }
  return errors;
}
