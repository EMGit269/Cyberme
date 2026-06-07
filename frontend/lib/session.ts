import type { CyberAvatar, PersonaSnapshot } from "@/lib/cyberme";
import { STORAGE_KEYS, loadFromLocalStorage, saveToLocalStorage } from "@/lib/cyberme";

const ACTIVE_CONVERSATION_KEY = "cyberme_active_conversation_id";

export function getStoredPersona() {
  return loadFromLocalStorage<PersonaSnapshot>(STORAGE_KEYS.personaSnapshot);
}

export function getStoredAvatar() {
  return loadFromLocalStorage<CyberAvatar>(STORAGE_KEYS.cyberAvatar);
}

export function getActiveConversationId() {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(ACTIVE_CONVERSATION_KEY);
}

export function setActiveConversationId(conversationId: string) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(ACTIVE_CONVERSATION_KEY, conversationId);
}

export function clearActiveConversationId() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(ACTIVE_CONVERSATION_KEY);
}

export function buildConversationSeed() {
  const persona = getStoredPersona();
  const avatar = getStoredAvatar();
  if (!persona || !avatar) return null;

  const displayName =
    avatar.display_name
    || persona.basic_identity.avatar_name
    || persona.basic_identity.nickname
    || "CyberMe";
  const friendId = persona.user_id.replace(/\D/g, "").slice(-8).padStart(8, "0");

  return {
    friendId,
    label: displayName,
    name: displayName,
    avatar: displayName.slice(0, 1).toUpperCase(),
    avatarName: persona.basic_identity.avatar_name || avatar.display_name || "",
    statusText: avatar.status_line || "已同步你的赛博分身",
    persona,
    avatarProfile: avatar
  };
}

export function persistAvatarProfile<T>(key: string, value: T) {
  saveToLocalStorage(key, value);
}
