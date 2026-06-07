import { AchievementWithUnlockInfo, tryDropAchievement } from "@/lib/achievements";
import { CyberAvatar, PersonaSnapshot, loadFromLocalStorage, saveToLocalStorage } from "@/lib/cyberme";
import { DailyStory, JournalEntry, TodayContext } from "@/lib/cybermeApi";

export const DAILY_JOURNALS_KEY = "cyberme_daily_journals";
export const MEMORY_ARCHIVE_KEY = "cyberme_memory_archive";
export const CITY_DEX_KEY = "cyberme_city_dex";
export const ROUTE_HISTORY_KEY = "cyberme_route_history";

export type JournalMode = "early" | "normal";
export type JournalPlaceType = "cafe" | "bookstore" | "riverside" | "hidden_alley" | "night_view";

export type JournalWaypoint = {
  placeId: string;
  name: string;
  type: JournalPlaceType;
  order: number;
  lat: number;
  lng: number;
  moodTag: string;
  image: string;
  imagePrompt: string;
  diaryText: string;
  collectible: boolean;
};

export type JournalRoute = {
  routeId: string;
  city: string;
  mood: string;
  summary: string;
  waypoints: JournalWaypoint[];
};

export type DailyJournal = {
  journalId: string;
  userId: string;
  personaId: string;
  avatarId: string;
  date: string;
  mode: JournalMode;
  city: string;
  overviewText: string;
  route: JournalRoute;
  collectedPlaces: string[];
  unlockedCityDexPlaces: string[];
  unlockedAchievements: number[];
  savedToHistory: boolean;
  createdAt: string;
  updatedAt: string;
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

export type RouteHistoryItem = {
  journalId: string;
  date: string;
  city: string;
  mood: string;
  summary: string;
  mode: JournalMode;
  waypoints: Array<{
    placeId: string;
    name: string;
    type: JournalPlaceType;
    moodTag: string;
  }>;
  collectedCount: number;
  cityDexCount: number;
  achievementCount: number;
  savedAt: string;
};

const baseWaypoints: Array<Omit<JournalWaypoint, "placeId" | "lat" | "lng" | "imagePrompt" | "diaryText"> & { latOffset: number; lngOffset: number }> = [
  { order: 1, name: "河边咖啡馆", type: "cafe", moodTag: "恢复", image: "/journal-placeholders/cafe.png", collectible: true, latOffset: 0.001, lngOffset: 0.002 },
  { order: 2, name: "转角书店", type: "bookstore", moodTag: "安静", image: "/journal-placeholders/bookstore.png", collectible: true, latOffset: 0.004, lngOffset: 0.006 },
  { order: 3, name: "河边步道", type: "riverside", moodTag: "放空", image: "/journal-placeholders/riverside.png", collectible: true, latOffset: 0.008, lngOffset: 0.004 },
  { order: 4, name: "小巷便利店", type: "hidden_alley", moodTag: "意外", image: "/journal-placeholders/hidden_alley.png", collectible: true, latOffset: 0.011, lngOffset: 0.009 },
  { order: 5, name: "天桥夜景点", type: "night_view", moodTag: "发光", image: "/journal-placeholders/night_view.png", collectible: true, latOffset: 0.014, lngOffset: 0.013 }
];

export function getTodayDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function loadDailyJournals() {
  return loadFromLocalStorage<DailyJournal[]>(DAILY_JOURNALS_KEY) ?? [];
}

export function loadTodayJournal(date = getTodayDateKey()) {
  return loadDailyJournals().find((journal) => journal.date === date) ?? null;
}

export function saveTodayJournal(journal: DailyJournal) {
  const journals = loadDailyJournals();
  const nextJournal = { ...journal, updatedAt: new Date().toISOString() };
  const next = journals.some((item) => item.journalId === journal.journalId)
    ? journals.map((item) => (item.journalId === journal.journalId ? nextJournal : item))
    : [nextJournal, ...journals];
  saveToLocalStorage(DAILY_JOURNALS_KEY, next);
  return nextJournal;
}

export function generateTodayRoute(personaSnapshot: PersonaSnapshot | null, cyberAvatar: CyberAvatar, todayContext: TodayContext): JournalRoute {
  const city = todayContext.city || personaSnapshot?.city_bias.base_city || "墨尔本";
  const baseLat = city.includes("上海") ? 31.2304 : city.includes("东京") ? 35.6762 : -37.8136;
  const baseLng = city.includes("上海") ? 121.4737 : city.includes("东京") ? 139.6503 : 144.9631;
  const mood = personaSnapshot?.tone_style.emotional_temperature === "mysterious" ? "夜色但有光" : "安静但有光";

  const waypoints = baseWaypoints.map((point) => {
    const placeId = `${todayContext.date}_${point.type}_${point.order}`;
    const waypointBase = {
      ...point,
      placeId,
      lat: Number((baseLat + point.latOffset).toFixed(6)),
      lng: Number((baseLng + point.lngOffset).toFixed(6))
    };
    const imagePrompt = generatePlaceImagePrompt(waypointBase, cyberAvatar, personaSnapshot);

    return {
      ...waypointBase,
      imagePrompt,
      diaryText: generateWaypointDiaryText(waypointBase, cyberAvatar, personaSnapshot, city)
    };
  });

  return {
    routeId: `route_${todayContext.date}_${cyberAvatar.avatar_id}`,
    city,
    mood,
    summary: `${city} · 河边咖啡馆 -> 转角书店 -> 河边步道 -> 小巷便利店 -> 天桥夜景点`,
    waypoints
  };
}

export function generateDailyJournal(
  personaSnapshot: PersonaSnapshot | null,
  cyberAvatar: CyberAvatar,
  todayContext: TodayContext,
  mode: JournalMode
): DailyJournal {
  const route = generateTodayRoute(personaSnapshot, cyberAvatar, todayContext);
  const userId = personaSnapshot?.user_id ?? cyberAvatar.user_id ?? "mock_user";
  const personaId = personaSnapshot?.persona_id ?? cyberAvatar.persona_id ?? "mock_persona";
  const now = new Date().toISOString();

  return {
    journalId: `journal_${todayContext.date}_${userId}`,
    userId,
    personaId,
    avatarId: cyberAvatar.avatar_id,
    date: todayContext.date,
    mode,
    city: route.city,
    overviewText: generateJournalOverviewText(personaSnapshot, cyberAvatar, route, mode),
    route,
    collectedPlaces: [],
    unlockedCityDexPlaces: [],
    unlockedAchievements: [],
    savedToHistory: false,
    createdAt: now,
    updatedAt: now
  };
}

export function getOrCreateTodayJournal(
  personaSnapshot: PersonaSnapshot | null,
  cyberAvatar: CyberAvatar,
  todayContext: TodayContext,
  mode: JournalMode
) {
  const existing = loadTodayJournal(todayContext.date);
  if (existing) return existing;
  return saveTodayJournal(generateDailyJournal(personaSnapshot, cyberAvatar, todayContext, mode));
}

export function generatePlaceImagePrompt(waypoint: Pick<JournalWaypoint, "name" | "type" | "moodTag">, cyberAvatar: CyberAvatar, personaSnapshot: PersonaSnapshot | null) {
  const city = personaSnapshot?.city_bias.base_city || "the user's city";
  return `Pixel art mobile app scene, ${cyberAvatar.archetype_name} CyberMe at ${waypoint.name} in ${city}, mood ${waypoint.moodTag}, warm yellow UI lighting, city diary postcard, no text, 1:1 composition.`;
}

export function generatePlaceImage(waypoint: JournalWaypoint) {
  return waypoint.image || "/journal-placeholders/default_place.png";
}

export function getMemoryArchive() {
  return loadFromLocalStorage<MemoryArchiveItem[]>(MEMORY_ARCHIVE_KEY) ?? [];
}

export function hasCollectedPlace(placeId: string) {
  return getMemoryArchive().some((item) => item.placeId === placeId);
}

export function collectPlaceToMemoryArchive(waypoint: JournalWaypoint, journal: DailyJournal) {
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

export function hasUnlockedCityDexPlace(placeId: string) {
  return getCityDex().some((item) => item.placeId === placeId);
}

export function unlockCityDexPlace(waypoint: JournalWaypoint, journal: DailyJournal) {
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

export function getRouteHistory() {
  return loadFromLocalStorage<RouteHistoryItem[]>(ROUTE_HISTORY_KEY) ?? [];
}

export function getRouteHistoryByDate(date: string) {
  return getRouteHistory().find((item) => item.date === date) ?? null;
}

export function saveRouteToHistory(journal: DailyJournal) {
  const history = getRouteHistory();
  const existing = history.find((item) => item.journalId === journal.journalId);
  if (existing) return { item: existing, created: false };

  const item: RouteHistoryItem = {
    journalId: journal.journalId,
    date: journal.date,
    city: journal.city,
    mood: journal.route.mood,
    summary: journal.route.summary,
    mode: journal.mode,
    waypoints: journal.route.waypoints.map((point) => ({
      placeId: point.placeId,
      name: point.name,
      type: point.type,
      moodTag: point.moodTag
    })),
    collectedCount: journal.collectedPlaces.length,
    cityDexCount: journal.unlockedCityDexPlaces.length,
    achievementCount: journal.unlockedAchievements.length,
    savedAt: new Date().toISOString()
  };
  saveToLocalStorage(ROUTE_HISTORY_KEY, [item, ...history]);
  return { item, created: true };
}

export function markJournalPlaceCollected(journal: DailyJournal, placeId: string) {
  return saveTodayJournal({
    ...journal,
    collectedPlaces: Array.from(new Set([...journal.collectedPlaces, placeId]))
  });
}

export function markJournalCityDexUnlocked(journal: DailyJournal, placeId: string) {
  return saveTodayJournal({
    ...journal,
    unlockedCityDexPlaces: Array.from(new Set([...journal.unlockedCityDexPlaces, placeId]))
  });
}

export function markJournalAchievement(journal: DailyJournal, achievementId: number) {
  return saveTodayJournal({
    ...journal,
    unlockedAchievements: Array.from(new Set([...journal.unlockedAchievements, achievementId]))
  });
}

export function markJournalSavedToHistory(journal: DailyJournal) {
  return saveTodayJournal({ ...journal, savedToHistory: true });
}

export function tryDropAchievementFromWaypoint(
  journal: DailyJournal,
  waypoint: JournalWaypoint,
  personaSnapshot: PersonaSnapshot | null
): AchievementWithUnlockInfo | null {
  if (journal.unlockedAchievements.length > 0) return null;

  const dailyStory: DailyStory = {
    story_id: journal.route.routeId,
    date: journal.date,
    mood: journal.route.mood,
    theme: "每日探索后日志",
    keywords: [waypoint.moodTag, waypoint.type, journal.city],
    current_place: waypoint.name,
    next_place: journal.route.waypoints[waypoint.order]?.name ?? "今晚的终点",
    waypoints: journal.route.waypoints.map((point) => ({ name: point.name, type: point.type })),
    progress: { current: waypoint.order, total: journal.route.waypoints.length },
    story_summary: journal.overviewText
  };

  const journalEntry: JournalEntry = {
    journal_id: journal.journalId,
    date: journal.date,
    mood: journal.route.mood,
    route_summary: journal.route.summary,
    content: waypoint.diaryText
  };

  return tryDropAchievement(dailyStory, journalEntry, personaSnapshot);
}

function generateJournalOverviewText(
  personaSnapshot: PersonaSnapshot | null,
  cyberAvatar: CyberAvatar,
  route: JournalRoute,
  mode: JournalMode
) {
  const nickname = personaSnapshot?.basic_identity.nickname || "你";
  const ending = mode === "early" ? "这是一份提前收尾的城市记录，路线还带着一点未完待续。" : "夜晚已经把路线收好，可以开始慢慢回看。";
  return `${cyberAvatar.display_name} 今天在 ${route.city} 替${nickname}走过 5 个地点：咖啡、书页、河风、小巷和夜景。${ending} 每一个地点都会留下一个小片段，可以收藏进记忆档案，也会点亮城市图鉴。`;
}

function generateWaypointDiaryText(
  waypoint: Pick<JournalWaypoint, "name" | "type" | "moodTag" | "order">,
  cyberAvatar: CyberAvatar,
  personaSnapshot: PersonaSnapshot | null,
  city: string
) {
  const voice = personaSnapshot?.tone_style.voice;
  const lines: Record<JournalPlaceType, string> = {
    cafe: `我在${city}的${waypoint.name}停下来，杯口有一点热气。今天的精神电量像被慢慢充回来了，我把这份“${waypoint.moodTag}”先替你收好。`,
    bookstore: `转角处的书店很安静，灯光落在书脊上，像一排小小的坐标。${cyberAvatar.display_name}在这里读到一点适合今晚的缓慢。`,
    riverside: `河边的风把白天吹薄了一点。路灯连成一条线，我沿着它走，心里出现了一块可以短暂放空的地方。`,
    hidden_alley: `小巷便利店亮着，像城市偷偷留给晚归者的补给点。我本来只是路过，却遇到了一点不在计划里的意外感。`,
    night_view: `天桥上可以看到远处的光。今晚的城市没有大声说话，只是把霓虹和车流摊开，等我替你看完。`
  };

  if (voice === "humorous") {
    return `${lines[waypoint.type]} 今日备注：城市没有发任务说明，但我大概完成了一个隐藏支线。`;
  }
  if (voice === "poetic") {
    return `${lines[waypoint.type]} 这一站像一枚小小的发光标本，被夹进了今晚的日志里。`;
  }
  return lines[waypoint.type];
}
