import { ACHIEVEMENTS, Achievement, AchievementRarity } from "@/data/achievements";
import { JournalEntry, DailyStory } from "@/lib/cybermeApi";
import { PersonaSnapshot, loadFromLocalStorage, saveToLocalStorage } from "@/lib/cyberme";

export const ACHIEVEMENTS_STORAGE_KEY = "cyberme_unlocked_achievements";
export const DROP_RATE = 0.5;

export type UnlockedAchievementRecord = {
  achievementId: number;
  unlockedAt: string;
  unlockedDate: string;
  source: string;
  dailyStoryId?: string;
  journalId?: string;
};

export type AchievementWithUnlockInfo = Achievement & {
  unlocked: UnlockedAchievementRecord | null;
};

const rarityWeights: Array<{ rarity: AchievementRarity; weight: number }> = [
  { rarity: "bronze", weight: 70 },
  { rarity: "silver", weight: 20 },
  { rarity: "gold", weight: 8 },
  { rarity: "prismatic", weight: 2 }
];

const downgradeOrder: AchievementRarity[] = ["bronze", "silver", "gold", "prismatic"];

export function getLocalDate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getUnlockedAchievements(): UnlockedAchievementRecord[] {
  return loadFromLocalStorage<UnlockedAchievementRecord[]>(ACHIEVEMENTS_STORAGE_KEY) ?? [];
}

export function saveUnlockedAchievement(record: UnlockedAchievementRecord) {
  const unlocked = getUnlockedAchievements();
  if (unlocked.some((item) => item.achievementId === record.achievementId)) return unlocked;
  const next = [...unlocked, record];
  saveToLocalStorage(ACHIEVEMENTS_STORAGE_KEY, next);
  return next;
}

export function hasUnlockedAchievement(achievementId: number) {
  return getUnlockedAchievements().some((record) => record.achievementId === achievementId);
}

export function hasDroppedAchievementToday(date = getLocalDate()) {
  return getUnlockedAchievements().some((record) => record.unlockedDate === date);
}

export function getLockedAchievementsByRarity(rarity: AchievementRarity) {
  const unlockedIds = new Set(getUnlockedAchievements().map((record) => record.achievementId));
  return ACHIEVEMENTS.filter((achievement) => achievement.rarity === rarity && !unlockedIds.has(achievement.id));
}

export function weightedRandomRarity(): AchievementRarity {
  const totalWeight = rarityWeights.reduce((sum, item) => sum + item.weight, 0);
  let cursor = Math.random() * totalWeight;

  for (const item of rarityWeights) {
    cursor -= item.weight;
    if (cursor <= 0) return item.rarity;
  }

  return "bronze";
}

export function pickRandomLockedAchievement(rarity: AchievementRarity): Achievement | null {
  const locked = getLockedAchievementsByRarity(rarity);
  if (!locked.length) return null;
  return locked[Math.floor(Math.random() * locked.length)];
}

export function getAchievementWithUnlockInfo(achievement: Achievement): AchievementWithUnlockInfo {
  const unlocked = getUnlockedAchievements().find((record) => record.achievementId === achievement.id) ?? null;
  return {
    ...achievement,
    unlocked
  };
}

export function getAllAchievementsWithUnlockInfo(): AchievementWithUnlockInfo[] {
  return ACHIEVEMENTS.map(getAchievementWithUnlockInfo);
}

export function getTodayDroppedAchievement(date = getLocalDate()): AchievementWithUnlockInfo | null {
  const record = getUnlockedAchievements().find((item) => item.unlockedDate === date);
  if (!record) return null;
  const achievement = ACHIEVEMENTS.find((item) => item.id === record.achievementId);
  return achievement ? { ...achievement, unlocked: record } : null;
}

export function getAchievementStats() {
  const unlocked = getUnlockedAchievements();
  const unlockedIds = new Set(unlocked.map((record) => record.achievementId));
  const byRarity = (rarity: AchievementRarity) =>
    ACHIEVEMENTS.filter((achievement) => achievement.rarity === rarity && unlockedIds.has(achievement.id)).length;

  return {
    total: ACHIEVEMENTS.length,
    unlocked: unlocked.length,
    prismatic: byRarity("prismatic"),
    gold: byRarity("gold"),
    silver: byRarity("silver"),
    bronze: byRarity("bronze")
  };
}

function pickAvailableAchievement(preferredRarity: AchievementRarity) {
  const direct = pickRandomLockedAchievement(preferredRarity);
  if (direct) return direct;

  const ordered = [preferredRarity, ...downgradeOrder.filter((rarity) => rarity !== preferredRarity)];
  for (const rarity of ordered) {
    const candidate = pickRandomLockedAchievement(rarity);
    if (candidate) return candidate;
  }

  return null;
}

export function tryDropAchievement(
  dailyStory: DailyStory,
  journal: JournalEntry,
  personaSnapshot: PersonaSnapshot | null
): AchievementWithUnlockInfo | null {
  const today = getLocalDate();
  const existingTodayDrop = getTodayDroppedAchievement(today);
  if (existingTodayDrop) return existingTodayDrop;

  if (getUnlockedAchievements().length >= ACHIEVEMENTS.length) return null;
  if (Math.random() > DROP_RATE) return null;

  const selectedRarity = weightedRandomRarity();
  const candidate = pickAvailableAchievement(selectedRarity);
  if (!candidate) return null;

  const record: UnlockedAchievementRecord = {
    achievementId: candidate.id,
    unlockedAt: new Date().toISOString(),
    unlockedDate: today,
    source: personaSnapshot ? "daily_journal" : "mock_daily_journal",
    dailyStoryId: dailyStory.story_id,
    journalId: journal.journal_id
  };

  saveUnlockedAchievement(record);
  return {
    ...candidate,
    unlocked: record
  };
}
