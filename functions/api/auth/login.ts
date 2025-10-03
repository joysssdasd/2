import {
  parseBody,
  Schema,
  ValidationIssue,
} from "../../utils/validation";
import { authenticateUser } from "../../utils/auth";
import { errorResponse, jsonResponse } from "../../utils/responses";

interface LoginRequestBody {
  email: string;
  password: string;
}

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const buildIssues = (
  value: Record<string, unknown>,
): ValidationIssue[] => {
  const issues: ValidationIssue[] = [];

  if (typeof value.email !== "string" || !value.email.trim()) {
    issues.push({ path: ["email"], message: "Email is required." });
  } else if (!emailPattern.test(value.email.trim().toLowerCase())) {
    issues.push({ path: ["email"], message: "Email must be valid." });
  }

  if (typeof value.password !== "string" || !value.password.trim()) {
    issues.push({ path: ["password"], message: "Password is required." });
  }

  return issues;
};

const loginSchema: Schema<LoginRequestBody> = {
  safeParse(value) {
    if (!isPlainObject(value)) {
      return {
        success: false,
        error: [{ path: [], message: "Body must be a JSON object." }],
      };
    }

    const issues = buildIssues(value);

    if (issues.length) {
      return { success: false, error: issues };
    }

    return {
      success: true,
      data: {
        email: String(value.email).trim().toLowerCase(),
        password: String(value.password),
      },
    };
  },
};

export const onRequestPost = async ({
  request,
}: {
  request: Request;
}): Promise<Response> => {
  const result = await parseBody(request, loginSchema);

  if (!result.success) {
    return errorResponse(result.error, { status: 400 });
  }

  const authentication = await authenticateUser(
    result.data.email,
    result.data.password,
  );

  if (!authentication.success) {
    return errorResponse(
      {
        error: "invalid_credentials",
        details: { message: "Invalid email or password." },
      },
      { status: 401 },
    );
  }

  const { user, token } = authentication;

  return jsonResponse({
    token,
    user: {
      email: user.email,
      name: user.name,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    },
  });
};
