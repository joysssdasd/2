import {
  parseBody,
  Schema,
  ValidationIssue,
} from "../../utils/validation";
import { authenticateUser, registerUser } from "../../utils/auth";
import { errorResponse, jsonResponse } from "../../utils/responses";

interface RegisterRequestBody {
  email: string;
  password: string;
  name: string;
}

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const validate = (value: Record<string, unknown>): ValidationIssue[] => {
  const issues: ValidationIssue[] = [];

  if (typeof value.email !== "string" || !value.email.trim()) {
    issues.push({ path: ["email"], message: "Email is required." });
  } else if (!emailPattern.test(value.email.trim().toLowerCase())) {
    issues.push({ path: ["email"], message: "Email must be valid." });
  }

  if (typeof value.password !== "string" || value.password.length < 8) {
    issues.push({ path: ["password"], message: "Password must be at least 8 characters long." });
  }

  if (typeof value.name !== "string" || !value.name.trim()) {
    issues.push({ path: ["name"], message: "Name is required." });
  }

  return issues;
};

const registerSchema: Schema<RegisterRequestBody> = {
  safeParse(value) {
    if (!isPlainObject(value)) {
      return {
        success: false,
        error: [{ path: [], message: "Body must be a JSON object." }],
      };
    }

    const issues = validate(value);

    if (issues.length) {
      return { success: false, error: issues };
    }

    return {
      success: true,
      data: {
        email: String(value.email).trim().toLowerCase(),
        password: String(value.password),
        name: String(value.name).trim(),
      },
    };
  },
};

export const onRequestPost = async ({
  request,
}: {
  request: Request;
}): Promise<Response> => {
  const result = await parseBody(request, registerSchema);

  if (!result.success) {
    return errorResponse(result.error, { status: 400 });
  }

  const registration = await registerUser(
    result.data.email,
    result.data.password,
    result.data.name,
  );

  if (!registration.success) {
    return errorResponse(
      {
        error: "email_taken",
        details: {
          message: "A user with this email already exists.",
        },
      },
      { status: 409 },
    );
  }

  const authentication = await authenticateUser(
    result.data.email,
    result.data.password,
  );

  if (!authentication.success) {
    return jsonResponse(
      {
        message: "Registration completed but automatic sign-in failed.",
      },
      { status: 201 },
    );
  }

  const { user } = registration;

  return jsonResponse(
    {
      message: "Registration successful.",
      token: authentication.token,
      user: {
        email: user.email,
        name: user.name,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      },
    },
    { status: 201 },
  );
};
