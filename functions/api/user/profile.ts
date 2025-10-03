import {
  parseBody,
  Schema,
  ValidationIssue,
} from "../../utils/validation";
import { getSessionUser, updateUserProfile } from "../../utils/auth";
import { errorResponse, jsonResponse } from "../../utils/responses";

interface ProfileUpdateRequest {
  name: string;
}

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const profileSchema: Schema<ProfileUpdateRequest> = {
  safeParse(value) {
    if (!isPlainObject(value)) {
      return {
        success: false,
        error: [{ path: [], message: "Body must be a JSON object." }],
      };
    }

    const issues: ValidationIssue[] = [];

    if (typeof value.name !== "string" || !value.name.trim()) {
      issues.push({ path: ["name"], message: "Name is required." });
    }

    if (issues.length) {
      return { success: false, error: issues };
    }

    return {
      success: true,
      data: {
        name: String(value.name).trim(),
      },
    };
  },
};

const getBearerToken = (request: Request): string | null => {
  const authorization = request.headers.get("authorization");

  if (!authorization) {
    return null;
  }

  const match = authorization.match(/^Bearer\s+(.+)$/i);

  if (!match) {
    return null;
  }

  return match[1].trim();
};

const requireSession = (
  request: Request,
): ReturnType<typeof getSessionUser> => {
  const token = getBearerToken(request);

  if (!token) {
    return { success: false };
  }

  return getSessionUser(token);
};

export const onRequestGet = async ({
  request,
}: {
  request: Request;
}): Promise<Response> => {
  const session = requireSession(request);

  if (!session.success) {
    return errorResponse(
      { error: "unauthorized", details: { message: "Authentication required." } },
      { status: 401 },
    );
  }

  const { user } = session;

  return jsonResponse({
    user: {
      email: user.email,
      name: user.name,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    },
  });
};

export const onRequestPost = async ({
  request,
}: {
  request: Request;
}): Promise<Response> => {
  const session = requireSession(request);

  if (!session.success) {
    return errorResponse(
      { error: "unauthorized", details: { message: "Authentication required." } },
      { status: 401 },
    );
  }

  const result = await parseBody(request, profileSchema);

  if (!result.success) {
    return errorResponse(result.error, { status: 400 });
  }

  const update = updateUserProfile(session.user.email, {
    name: result.data.name,
  });

  if (!update.success) {
    return errorResponse(
      { error: "profile_update_failed", details: { message: "Unable to update profile." } },
      { status: 500 },
    );
  }

  return jsonResponse({
    message: "Profile updated.",
    user: {
      email: update.user.email,
      name: update.user.name,
      createdAt: update.user.createdAt,
      updatedAt: update.user.updatedAt,
    },
  });
};
