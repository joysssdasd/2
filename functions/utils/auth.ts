export interface UserRecord {
  email: string;
  passwordHash: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

export interface SessionRecord {
  token: string;
  email: string;
  createdAt: string;
  expiresAt: string;
}

export type RegisterResult =
  | { success: true; user: UserRecord }
  | { success: false; reason: "email_taken" };

export type AuthenticateResult =
  | { success: true; token: string; user: UserRecord }
  | { success: false; reason: "invalid_credentials" };

export type SessionLookupResult =
  | { success: true; user: UserRecord; session: SessionRecord }
  | { success: false };

export type UpdateProfileResult =
  | { success: true; user: UserRecord }
  | { success: false };

const SESSION_TTL_MS = 1000 * 60 * 60 * 24; // 24 hours

interface AuthStore {
  users: Map<string, UserRecord>;
  sessions: Map<string, SessionRecord>;
}

const getAuthStore = (): AuthStore => {
  const globalObject = globalThis as typeof globalThis & {
    __EDGEONE_AUTH_STORE__?: AuthStore;
  };

  if (!globalObject.__EDGEONE_AUTH_STORE__) {
    globalObject.__EDGEONE_AUTH_STORE__ = {
      users: new Map<string, UserRecord>(),
      sessions: new Map<string, SessionRecord>(),
    };
  }

  return globalObject.__EDGEONE_AUTH_STORE__;
};

const getCrypto = (): Crypto => {
  if (!globalThis.crypto || !globalThis.crypto.subtle) {
    throw new Error("Crypto APIs are not available in this environment.");
  }

  return globalThis.crypto;
};

const toHex = (buffer: ArrayBuffer): string => {
  const bytes = new Uint8Array(buffer);
  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
};

const hashPassword = async (password: string): Promise<string> => {
  const encoder = new TextEncoder();
  const digest = await getCrypto().subtle.digest(
    "SHA-256",
    encoder.encode(password),
  );

  return toHex(digest);
};

const generateToken = (): string => {
  const bytes = new Uint8Array(32);
  getCrypto().getRandomValues(bytes);

  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
};

const normalizeEmail = (email: string): string => email.trim().toLowerCase();

export const registerUser = async (
  email: string,
  password: string,
  name: string,
): Promise<RegisterResult> => {
  const store = getAuthStore();
  const normalizedEmail = normalizeEmail(email);

  if (store.users.has(normalizedEmail)) {
    return { success: false, reason: "email_taken" };
  }

  const passwordHash = await hashPassword(password);
  const now = new Date().toISOString();
  const user: UserRecord = {
    email: normalizedEmail,
    passwordHash,
    name,
    createdAt: now,
    updatedAt: now,
  };

  store.users.set(normalizedEmail, user);

  return { success: true, user };
};

const cleanupExpiredSessions = (store: AuthStore) => {
  const now = Date.now();
  for (const [token, session] of store.sessions.entries()) {
    if (new Date(session.expiresAt).getTime() <= now) {
      store.sessions.delete(token);
    }
  }
};

export const authenticateUser = async (
  email: string,
  password: string,
): Promise<AuthenticateResult> => {
  const store = getAuthStore();
  cleanupExpiredSessions(store);

  const normalizedEmail = normalizeEmail(email);
  const user = store.users.get(normalizedEmail);

  if (!user) {
    return { success: false, reason: "invalid_credentials" };
  }

  const passwordHash = await hashPassword(password);
  if (passwordHash !== user.passwordHash) {
    return { success: false, reason: "invalid_credentials" };
  }

  const token = generateToken();
  const now = Date.now();
  const session: SessionRecord = {
    token,
    email: normalizedEmail,
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + SESSION_TTL_MS).toISOString(),
  };

  store.sessions.set(token, session);

  return { success: true, token, user };
};

export const getSessionUser = (
  token: string,
): SessionLookupResult => {
  const store = getAuthStore();
  cleanupExpiredSessions(store);

  const session = store.sessions.get(token);

  if (!session) {
    return { success: false };
  }

  if (new Date(session.expiresAt).getTime() <= Date.now()) {
    store.sessions.delete(token);
    return { success: false };
  }

  const user = store.users.get(session.email);

  if (!user) {
    store.sessions.delete(token);
    return { success: false };
  }

  return { success: true, user, session };
};

export const updateUserProfile = (
  email: string,
  updates: { name?: string },
): UpdateProfileResult => {
  const store = getAuthStore();
  const user = store.users.get(normalizeEmail(email));

  if (!user) {
    return { success: false };
  }

  const now = new Date().toISOString();
  const nextUser: UserRecord = {
    ...user,
    name: updates.name ?? user.name,
    updatedAt: now,
  };

  store.users.set(nextUser.email, nextUser);

  return { success: true, user: nextUser };
};
