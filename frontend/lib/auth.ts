"use client";

import { STORAGE_KEYS, loadFromLocalStorage, saveToLocalStorage } from "@/lib/cyberme";

const AUTH_STORAGE_KEYS = {
  accounts: "cyberme_auth_accounts",
  session: "cyberme_auth_session",
  profiles: "cyberme_auth_profiles"
} as const;

const ACTIVE_CONVERSATION_KEY = "cyberme_active_conversation_id";

export type LocalAccount = {
  id: string;
  name: string;
  email: string;
  password: string;
  createdAt: string;
};

type AuthSession = {
  accountId: string;
};

type StoredProfileBundle = {
  questionnaireAnswers: unknown | null;
  personaSnapshot: unknown | null;
  cyberAvatar: unknown | null;
  activeConversationId: string | null;
};

function readAccounts() {
  return loadFromLocalStorage<LocalAccount[]>(AUTH_STORAGE_KEYS.accounts) ?? [];
}

function writeAccounts(accounts: LocalAccount[]) {
  saveToLocalStorage(AUTH_STORAGE_KEYS.accounts, accounts);
}

function readProfiles() {
  return loadFromLocalStorage<Record<string, StoredProfileBundle>>(AUTH_STORAGE_KEYS.profiles) ?? {};
}

function writeProfiles(profiles: Record<string, StoredProfileBundle>) {
  saveToLocalStorage(AUTH_STORAGE_KEYS.profiles, profiles);
}

function writeSession(session: AuthSession | null) {
  if (typeof window === "undefined") return;
  if (!session) {
    window.localStorage.removeItem(AUTH_STORAGE_KEYS.session);
    return;
  }
  saveToLocalStorage(AUTH_STORAGE_KEYS.session, session);
}

function clearLegacyProfile() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(STORAGE_KEYS.userId);
  window.localStorage.removeItem(STORAGE_KEYS.questionnaireAnswers);
  window.localStorage.removeItem(STORAGE_KEYS.personaSnapshot);
  window.localStorage.removeItem(STORAGE_KEYS.cyberAvatar);
  window.localStorage.removeItem(ACTIVE_CONVERSATION_KEY);
}

function restoreLegacyValue(key: string, value: unknown | null) {
  if (typeof window === "undefined") return;
  if (value === null || value === undefined) {
    window.localStorage.removeItem(key);
    return;
  }
  window.localStorage.setItem(key, JSON.stringify(value));
}

export function getCurrentSession() {
  return loadFromLocalStorage<AuthSession>(AUTH_STORAGE_KEYS.session);
}

export function getCurrentAccount() {
  const session = getCurrentSession();
  if (!session) return null;
  return readAccounts().find((account) => account.id === session.accountId) ?? null;
}

export function syncCurrentProfileToAccount(accountId: string) {
  if (typeof window === "undefined") return;
  const profiles = readProfiles();
  profiles[accountId] = {
    questionnaireAnswers: loadFromLocalStorage(STORAGE_KEYS.questionnaireAnswers),
    personaSnapshot: loadFromLocalStorage(STORAGE_KEYS.personaSnapshot),
    cyberAvatar: loadFromLocalStorage(STORAGE_KEYS.cyberAvatar),
    activeConversationId: window.localStorage.getItem(ACTIVE_CONVERSATION_KEY)
  };
  writeProfiles(profiles);
}

export function syncCurrentProfileToActiveAccount() {
  const session = getCurrentSession();
  if (!session) return;
  syncCurrentProfileToAccount(session.accountId);
}

export function hydrateProfileForAccount(accountId: string) {
  if (typeof window === "undefined") return;
  const profiles = readProfiles();
  const profile = profiles[accountId];

  clearLegacyProfile();
  window.localStorage.setItem(STORAGE_KEYS.userId, accountId);

  if (!profile) return;

  restoreLegacyValue(STORAGE_KEYS.questionnaireAnswers, profile.questionnaireAnswers);
  restoreLegacyValue(STORAGE_KEYS.personaSnapshot, profile.personaSnapshot);
  restoreLegacyValue(STORAGE_KEYS.cyberAvatar, profile.cyberAvatar);

  if (profile.activeConversationId) {
    window.localStorage.setItem(ACTIVE_CONVERSATION_KEY, profile.activeConversationId);
  }
}

export function registerLocalAccount(input: { name: string; email: string; password: string }) {
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  const password = input.password;

  if (!name || !email || !password) {
    throw new Error("请完整填写注册信息");
  }

  const accounts = readAccounts();
  if (accounts.some((account) => account.email === email)) {
    throw new Error("该邮箱已注册");
  }

  const account: LocalAccount = {
    id: `acct_${Date.now()}_${Math.random().toString(16).slice(2, 8)}`,
    name,
    email,
    password,
    createdAt: new Date().toISOString()
  };

  writeAccounts([...accounts, account]);
  writeSession({ accountId: account.id });
  hydrateProfileForAccount(account.id);
  return account;
}

export function loginLocalAccount(input: { email: string; password: string }) {
  const email = input.email.trim().toLowerCase();
  const password = input.password;
  const account = readAccounts().find((item) => item.email === email && item.password === password);

  if (!account) {
    throw new Error("邮箱或密码错误");
  }

  writeSession({ accountId: account.id });
  hydrateProfileForAccount(account.id);
  return account;
}

export function logoutLocalAccount() {
  const session = getCurrentSession();
  if (session) {
    syncCurrentProfileToAccount(session.accountId);
  }
  writeSession(null);
  clearLegacyProfile();
}
