import type { AchievementWithUnlockInfo } from "@/lib/achievements";
import type { DailyStory, JournalEntry } from "@/lib/cybermeApi";
import type { CyberAvatar, PersonaSnapshot } from "@/lib/cyberme";
import { loadFromLocalStorage, saveToLocalStorage } from "@/lib/cyberme";

export const DAILY_JOURNALS_KEY = "cyberme_daily_journals_v2";
export const MEMORY_ARCHIVE_KEY = "cyberme_memory_archive";
export const CITY_DEX_KEY = "cyberme_city_dex";

export type JournalPlaceType =
  | "cafe"
  | "bookstore"
  | "riverside"
  | "hidden_alley"
  | "night_view"
  | "route_point";

export type JournalWaypoint = {
  placeId: string;
  name: string;
  type: JournalPlaceType;
  order: number;
  longitude: number;
  latitude: number;
  moodTag: string;
  image: string;
  imagePrompt: string;
  diaryText: string;
  collectible: boolean;
};

export type DailyJournalState = {
  journalId: string;
  date: string;
  city: string;
  mood: string;
  virtualName: string;
  overviewText: string;
  routeSummary: string;
  waypoints: JournalWaypoint[];
  collectedPlaces: string[];
  unlockedCityDexPlaces: string[];
  unlockedAchievements: number[];
  completedAt: string | null;
};

export type MemoryArchiveItem = {
  placeId: string;
  name: string;
  type: JournalPlaceType;
  city: string;
  date: string;
  moodTag: string;
  diaryText: string;
  image: string;
  imagePrompt: string;
  journalId: string;
  collectedAt: string;
};

export type CityDexItem = {
  placeId: string;
  name: string;
  type: JournalPlaceType;
  city: string;
  firstUnlockedAt: string;
  lastVisitedAt: string;
  visitCount: number;
  moodTags: string[];
  image: string;
};

export function loadDailyJournals() {
  return loadFromLocalStorage<DailyJournalState[]>(DAILY_JOURNALS_KEY) ?? [];
}

export function loadDailyJournal(date: string) {
  return loadDailyJournals().find((journal) => journal.date === date) ?? null;
}

export function saveDailyJournal(journal: DailyJournalState) {
  const journals = loadDailyJournals();
  const next = journals.some((item) => item.date === journal.date)
    ? journals.map((item) => (item.date === journal.date ? journal : item))
    : [journal, ...journals];
  saveToLocalStorage(DAILY_JOURNALS_KEY, next);
  return journal;
}

export function buildDailyJournalState(params: {
  journal: JournalEntry;
  story: DailyStory;
  avatar: CyberAvatar;
  persona: PersonaSnapshot | null;
}) {
  const { journal, story, avatar, persona } = params;
  const existing = loadDailyJournal(journal.date);
  const city = journal.city || persona?.city_bias.base_city || persona?.basic_identity.base_city || "城市探索";
  const virtualName = journal.virtual_name || avatar.display_name || persona?.basic_identity.avatar_name || "CyberMe";
  const waypointSource = journal.route_points.length
    ? journal.route_points.map((point, index) => ({
        name: point.name,
        type: inferPlaceType(point.type, point.name),
        longitude: point.longitude,
        latitude: point.latitude,
        order: index + 1
      }))
    : story.waypoints.map((point, index) => ({
        name: point.name,
        type: inferPlaceType(point.type, point.name),
        longitude: 121.47 + index * 0.01,
        latitude: 31.23 + index * 0.008,
        order: index + 1
      }));

  const waypoints = waypointSource
    .filter((point) => isReviewableWaypoint(point.name))
    .map((point, index) => {
    const order = index + 1;
    const moodTag = getMoodTag(point.type, order);
    return {
      placeId: `${journal.date}_${order}_${slugify(point.name)}`,
      name: point.name,
      type: point.type,
      order,
      longitude: point.longitude,
      latitude: point.latitude,
      moodTag,
      image: "/achievements/placeholder.svg",
      imagePrompt: generatePlaceImagePrompt(point.name, point.type, moodTag, avatar, persona, city),
      diaryText: generateWaypointDiaryText(point.name, point.type, moodTag, avatar, persona, city),
      collectible: true
    } satisfies JournalWaypoint;
  });

  return saveDailyJournal({
    journalId: journal.journal_id,
    date: journal.date,
    city,
    mood: journal.mood,
    virtualName,
    overviewText: journal.content,
    routeSummary: journal.route_summary,
    waypoints,
    collectedPlaces: existing?.collectedPlaces ?? [],
    unlockedCityDexPlaces: existing?.unlockedCityDexPlaces ?? [],
    unlockedAchievements: existing?.unlockedAchievements ?? [],
    completedAt: existing?.completedAt ?? null
  });
}

function isReviewableWaypoint(name: string) {
  const normalized = name.trim().replace(/\s+/g, "");
  return !["我的当前位置", "当前位置", "当前定位", "起点"].includes(normalized);
}

export function markJournalPlaceCollected(journal: DailyJournalState, placeId: string) {
  return saveDailyJournal({
    ...journal,
    collectedPlaces: Array.from(new Set([...journal.collectedPlaces, placeId]))
  });
}

export function markJournalCityDexUnlocked(journal: DailyJournalState, placeId: string) {
  return saveDailyJournal({
    ...journal,
    unlockedCityDexPlaces: Array.from(new Set([...journal.unlockedCityDexPlaces, placeId]))
  });
}

export function markJournalAchievement(journal: DailyJournalState, achievement: AchievementWithUnlockInfo | null) {
  if (!achievement) return journal;
  return saveDailyJournal({
    ...journal,
    unlockedAchievements: Array.from(new Set([...journal.unlockedAchievements, achievement.id]))
  });
}

export function markJournalCompleted(journal: DailyJournalState) {
  return saveDailyJournal({
    ...journal,
    completedAt: journal.completedAt || new Date().toISOString()
  });
}

export function getMemoryArchive() {
  return loadFromLocalStorage<MemoryArchiveItem[]>(MEMORY_ARCHIVE_KEY) ?? [];
}

export function collectPlaceToMemoryArchive(waypoint: JournalWaypoint, journal: DailyJournalState) {
  const archive = getMemoryArchive();
  const existing = archive.find((item) => item.placeId === waypoint.placeId);
  if (existing) return { item: existing, created: false };

  const item: MemoryArchiveItem = {
    placeId: waypoint.placeId,
    name: waypoint.name,
    type: waypoint.type,
    city: journal.city,
    date: journal.date,
    moodTag: waypoint.moodTag,
    diaryText: waypoint.diaryText,
    image: waypoint.image,
    imagePrompt: waypoint.imagePrompt,
    journalId: journal.journalId,
    collectedAt: new Date().toISOString()
  };
  saveToLocalStorage(MEMORY_ARCHIVE_KEY, [item, ...archive]);
  return { item, created: true };
}

export function getCityDex() {
  return loadFromLocalStorage<CityDexItem[]>(CITY_DEX_KEY) ?? [];
}

export function unlockCityDexPlace(waypoint: JournalWaypoint, journal: DailyJournalState) {
  const dex = getCityDex();
  const now = new Date().toISOString();
  const existing = dex.find((item) => item.placeId === waypoint.placeId);

  if (existing) {
    const nextItem: CityDexItem = {
      ...existing,
      lastVisitedAt: now,
      visitCount: existing.visitCount + 1,
      moodTags: Array.from(new Set([...existing.moodTags, waypoint.moodTag]))
    };
    saveToLocalStorage(CITY_DEX_KEY, dex.map((item) => (item.placeId === waypoint.placeId ? nextItem : item)));
    return { item: nextItem, created: false };
  }

  const item: CityDexItem = {
    placeId: waypoint.placeId,
    name: waypoint.name,
    type: waypoint.type,
    city: journal.city,
    firstUnlockedAt: now,
    lastVisitedAt: now,
    visitCount: 1,
    moodTags: [waypoint.moodTag],
    image: waypoint.image
  };
  saveToLocalStorage(CITY_DEX_KEY, [item, ...dex]);
  return { item, created: true };
}

export function placeTypeLabel(type: JournalPlaceType) {
  const labels: Record<JournalPlaceType, string> = {
    cafe: "咖啡馆",
    bookstore: "书店",
    riverside: "河边",
    hidden_alley: "小巷",
    night_view: "夜景",
    route_point: "路线地点"
  };
  return labels[type];
}

function inferPlaceType(type: string | undefined, name: string): JournalPlaceType {
  const normalized = (type || "").toLowerCase();
  const loweredName = name.toLowerCase();

  if (normalized.includes("cafe") || normalized.includes("coffee") || name.includes("咖啡")) return "cafe";
  if (normalized.includes("book") || name.includes("书")) return "bookstore";
  if (normalized.includes("river") || normalized.includes("walk") || name.includes("河") || name.includes("湖")) return "riverside";
  if (normalized.includes("alley") || normalized.includes("hidden") || name.includes("巷")) return "hidden_alley";
  if (normalized.includes("night") || normalized.includes("view") || name.includes("夜")) return "night_view";
  if (loweredName.includes("cafe")) return "cafe";
  return "route_point";
}

function getMoodTag(type: JournalPlaceType, order: number) {
  const map: Record<JournalPlaceType, string> = {
    cafe: "恢复",
    bookstore: "安静",
    riverside: "放空",
    hidden_alley: "意外",
    night_view: "发光",
    route_point: order % 2 === 0 ? "流动" : "驻足"
  };
  return map[type];
}

function generatePlaceImagePrompt(
  name: string,
  type: JournalPlaceType,
  moodTag: string,
  cyberAvatar: CyberAvatar,
  personaSnapshot: PersonaSnapshot | null,
  city: string
) {
  const preferred = personaSnapshot?.city_bias.preferred_places.slice(0, 3).join(", ") || "city details";
  return `Pixel art travel card, ${cyberAvatar.archetype_name} CyberMe at ${name} in ${city}, ${type} setting, mood ${moodTag}, warm yellow app UI, postcard snapshot, hints of ${preferred}, no text.`;
}

function generateWaypointDiaryText(
  name: string,
  type: JournalPlaceType,
  moodTag: string,
  cyberAvatar: CyberAvatar,
  personaSnapshot: PersonaSnapshot | null,
  city: string
) {
  const voice = personaSnapshot?.tone_style.voice;
  const lines: Record<JournalPlaceType, string> = {
    cafe: `我在 ${city} 的 ${name} 停下来，杯口有一点热气。今天的精神电量像被慢慢充回来了，我把这份“${moodTag}”先替你收好。`,
    bookstore: `${name} 的灯光落在书脊上，像一排小小的坐标。${cyberAvatar.display_name} 在这里读到了一点适合今晚的安静。`,
    riverside: `${name} 的风把白天吹薄了一点。路灯和水面连成了一条线，我沿着它走，像在替你整理情绪。`,
    hidden_alley: `${name} 像城市偷偷留给晚归者的补给点。我本来只是路过，却遇到了一点不在计划里的意外感。`,
    night_view: `${name} 能看到远处发亮的部分。今晚的城市没有大声说话，只是把霓虹和车流摊开，等我替你看完。`,
    route_point: `我在 ${city} 的 ${name} 停留了一会儿。它没有特别喧闹，但把一种“${moodTag}”的感觉留在了今晚。`
  };

  if (voice === "poetic") {
    return `${lines[type]} 这一站像一枚小小的发光标本，被夹进了今晚的日志里。`;
  }

  if (voice === "humorous") {
    return `${lines[type]} 今日备注：这座城市没发任务说明，但我大概还是完成了一条隐藏支线。`;
  }

  return lines[type];
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
