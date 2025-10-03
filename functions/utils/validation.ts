export type ValidationIssue = {
  path: Array<string | number>;
  message: string;
  code?: string;
};

export type ValidationErrorDetails = {
  message?: string;
  issues?: ValidationIssue[];
  [key: string]: unknown;
};

export type ValidationErrorPayload = {
  error: "invalid_json" | "validation_error";
  details: ValidationErrorDetails;
};

export type ValidationSuccess<T> = { success: true; data: T };
export type ValidationFailure = { success: false; error: ValidationErrorPayload };
export type ValidationResult<T> = ValidationSuccess<T> | ValidationFailure;

export interface Schema<T> {
  safeParse(value: unknown):
    | { success: true; data: T }
    | { success: false; error: ValidationIssue[] | ValidationErrorPayload };
}

export class BodyParsingError extends Error {
  readonly details: ValidationErrorDetails;

  constructor(message: string, details: ValidationErrorDetails = {}) {
    super(message);
    this.name = "BodyParsingError";
    this.details = { message, ...details };
  }
}

export const INVALID_JSON_ERROR = "invalid_json" as const;
export const VALIDATION_ERROR = "validation_error" as const;

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isValidationIssue = (value: unknown): value is ValidationIssue =>
  isPlainObject(value) &&
  Array.isArray(value.path) &&
  value.path.every(
    (segment) =>
      typeof segment === "string" || typeof segment === "number",
  ) &&
  typeof value.message === "string";

const isValidationErrorPayload = (
  value: unknown,
): value is ValidationErrorPayload =>
  isPlainObject(value) &&
  (value.error === INVALID_JSON_ERROR || value.error === VALIDATION_ERROR) &&
  (value.details === undefined || isPlainObject(value.details));

export const formatValidationError = (
  error: unknown,
): ValidationErrorPayload => {
  if (isValidationErrorPayload(error)) {
    return error;
  }

  if (error instanceof BodyParsingError) {
    return {
      error: INVALID_JSON_ERROR,
      details: error.details,
    };
  }

  if (error instanceof SyntaxError) {
    return {
      error: INVALID_JSON_ERROR,
      details: { message: error.message },
    };
  }

  if (isPlainObject(error) && Array.isArray(error.issues)) {
    const issues = error.issues.filter(isValidationIssue);
    if (issues.length) {
      return {
        error: VALIDATION_ERROR,
        details: { issues },
      };
    }
  }

  if (Array.isArray(error) && error.every(isValidationIssue)) {
    return {
      error: VALIDATION_ERROR,
      details: { issues: error },
    };
  }

  const message =
    error instanceof Error ? error.message : "Invalid request body.";

  return {
    error: VALIDATION_ERROR,
    details: { message },
  };
};

export const parseBody = async <T>(
  request: Request,
  schema: Schema<T>,
): Promise<ValidationResult<T>> => {
  let payload: unknown;

  try {
    payload = await request.json();
  } catch (error) {
    if (error instanceof SyntaxError) {
      const parsingError = new BodyParsingError(
        "Request body contains invalid JSON.",
        { message: "Request body contains invalid JSON." },
      );

      return {
        success: false,
        error: formatValidationError(parsingError),
      };
    }

    throw error;
  }

  const validationResult = schema.safeParse(payload);

  if (!validationResult.success) {
    return {
      success: false,
      error: formatValidationError(validationResult.error),
    };
  }

  return {
    success: true,
    data: validationResult.data,
  };
};
