export class UserFacingError extends Error {
  constructor(viMessage: string) {
    super(viMessage);
    this.name = "UserFacingError";
  }
}

export function resolveUserErrorMessage(error: unknown, fallbackVi: string): string {
  if (error instanceof UserFacingError) {
    return error.message;
  }
  return fallbackVi;
}

export async function buildApiResponseError(
  res: Response,
  endpoint: string,
  fallbackVi: string
): Promise<UserFacingError> {
  let payload: { error?: string; debug?: string } = {};
  try {
    payload = await res.json();
  } catch {
    // Response body is not valid JSON
  }

  console.error(
    `[API Error] ${res.status} ${endpoint}:`,
    payload.debug || payload.error || res.statusText
  );

  return new UserFacingError(payload.error || fallbackVi);
}