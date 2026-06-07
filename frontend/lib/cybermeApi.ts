import type { CyberAvatar, PersonaSnapshot } from "@/lib/cyberme";
import { STORAGE_KEYS, loadFromLocalStorage, saveToLocalStorage } from "@/lib/cyberme";
import type { RouteCoordinate, TodayEvent } from "@/lib/types";
import { getWeatherSnapshot } from "@/lib/weather";

export type TodayContext = {
  date: string;
  weekday: string;
  time: string;
  city: string;
  weather: string;
  festival: string;
};

export type DailyStory = {
  story_id: string;
  date: string;
  mood: string;
  theme: string;
  keywords: string[];
  current_place: string;
  next_place: string;
  waypoints: Array<{ name: string; type: string }>;
  progress: {
    current: number;
    total: number;
  };
  story_summary: string;
};

export type JournalRoutePoint = {
  name: string;
  type: string;
  longitude: number;
  latitude: number;
};

export type JournalEntry = {
  journal_id: string;
  date: string;
  mood: string;
  route_summary: string;
  content: string;
  city?: string;
  virtual_name?: string;
  conversation_id?: string;
  route_points: JournalRoutePoint[];
  path_coordinates: RouteCoordinate[];
};

export type CyberMeProfile = {
  persona: PersonaSnapshot | null;
  avatar: CyberAvatar | null;
};

const JOURNAL_HISTORY_KEY = "cyberme_journal_history";
const weekdayNames = ["星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六"];

export function getTodayContext(personaSnapshot?: PersonaSnapshot | null): TodayContext {
  const now = new Date();

  return {
    date: now.toISOString().slice(0, 10),
    weekday: weekdayNames[now.getDay()],
    time: now.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" }),
    city: personaSnapshot?.city_bias.base_city || personaSnapshot?.basic_identity.base_city || "上海",
    weather: "18°C 多云",
    festival: "暂无特殊节日"
  };
}

export async function getTodayContextWithWeather(personaSnapshot?: PersonaSnapshot | null): Promise<TodayContext> {
  const base = getTodayContext(personaSnapshot);
  const weatherSnapshot = await getWeatherSnapshot(base.city);

  return {
    ...base,
    city: weatherSnapshot.cityName || base.city,
    weather: weatherSnapshot.weather || base.weather
  };
}

export function generateDailyStory(personaSnapshot: PersonaSnapshot | null, todayContext: TodayContext): DailyStory {
  const city = todayContext.city;
  const places = personaSnapshot?.city_bias.preferred_places ?? ["cafe", "bookstore", "night_view"];
  const routeNames = [
    city.includes("深") ? "安静小书店" : "独立咖啡馆",
    city.includes("海") ? "创意街区" : "河边步道",
    "夜景观景点"
  ];

  return {
    story_id: `daily_${todayContext.date}`,
    date: todayContext.date,
    mood: personaSnapshot?.tone_style.emotional_temperature === "mysterious" ? "神秘好奇" : "安静好奇",
    theme: "在城市里收集低饱和度但真实的片段",
    keywords: ["咖啡", "晚风", "散步", "城市碎片"],
    current_place: routeNames[0],
    next_place: routeNames[1],
    waypoints: [
      { name: routeNames[0], type: places[0] || "cafe" },
      { name: routeNames[1], type: places[1] || "walk" },
      { name: routeNames[2], type: places[2] || "night_view" }
    ],
    progress: {
      current: 2,
      total: 5
    },
    story_summary: "CyberMe 今天沿着一条不拥挤的路线慢慢移动，先替你试走了一遍适合你的城市感觉。"
  };
}

export function getDailyStory(userId: string | undefined, date: string, personaSnapshot?: PersonaSnapshot | null) {
  const context = getTodayContext(personaSnapshot);
  return {
    ...generateDailyStory(personaSnapshot ?? null, context),
    story_id: userId ? `daily_${userId}_${date}` : `daily_${date}`,
    date
  };
}

export function updateExplorationProgress(storyId: string) {
  return {
    storyId,
    status: "mock_updated"
  };
}

export function generateTodayJournal(dailyStory: DailyStory, personaSnapshot: PersonaSnapshot | null): JournalEntry {
  return {
    journal_id: `journal_${dailyStory.date}`,
    date: dailyStory.date,
    mood: dailyStory.mood,
    route_summary: dailyStory.waypoints.map((point) => point.name).join(" -> "),
    content:
      personaSnapshot?.tone_style.voice === "poetic"
        ? "今天我替你走过城市边缘的灯光、晚风和短暂停留，那些轻微的片段慢慢拼成了适合夜里阅读的心情。"
        : "今天我替你走过了一条很适合慢一点生活的路线，有停留、有转场，也有一点没说出口但确实存在的情绪。",
    city: personaSnapshot?.basic_identity.base_city || "",
    virtual_name: personaSnapshot?.basic_identity.avatar_name || "CyberMe",
    route_points: dailyStory.waypoints.map((point, index) => ({
      name: point.name,
      type: point.type,
      longitude: 121.47 + index * 0.01,
      latitude: 31.23 + index * 0.008
    })),
    path_coordinates: dailyStory.waypoints.map((_, index) => ({
      longitude: 121.47 + index * 0.01,
      latitude: 31.23 + index * 0.008
    }))
  };
}

function getStoredJournalHistoryMap() {
  return loadFromLocalStorage<Record<string, JournalEntry[]>>(JOURNAL_HISTORY_KEY) ?? {};
}

function saveStoredJournalHistoryMap(value: Record<string, JournalEntry[]>) {
  saveToLocalStorage(JOURNAL_HISTORY_KEY, value);
}

function buildFallbackHistory(userId?: string): JournalEntry[] {
  const prefix = userId ? userId.slice(-4) : "mock";
  return [
    {
      journal_id: `history_${prefix}_001`,
      date: "2026-05-29",
      mood: "温柔放松",
      route_summary: "咖啡馆 -> 河边步道 -> 夜景观景点",
      content: "我在一条节奏很慢的路线里替你收集了城市的光。",
      city: "上海",
      virtual_name: "CyberMe",
      route_points: [
        { name: "咖啡馆", type: "cafe", longitude: 121.4737, latitude: 31.2304 },
        { name: "河边步道", type: "walk", longitude: 121.4803, latitude: 31.2341 },
        { name: "夜景观景点", type: "night_view", longitude: 121.4876, latitude: 31.2398 }
      ],
      path_coordinates: [
        { longitude: 121.4737, latitude: 31.2304 },
        { longitude: 121.4768, latitude: 31.2321 },
        { longitude: 121.4803, latitude: 31.2341 },
        { longitude: 121.4842, latitude: 31.2366 },
        { longitude: 121.4876, latitude: 31.2398 }
      ]
    },
    {
      journal_id: `history_${prefix}_002`,
      date: "2026-05-28",
      mood: "轻快好奇",
      route_summary: "书店 -> 小巷 -> 市集",
      content: "今天的城市像一张隐藏地图，每个转角都有一点新鲜感。",
      city: "上海",
      virtual_name: "CyberMe",
      route_points: [
        { name: "书店", type: "bookstore", longitude: 121.4621, latitude: 31.2248 },
        { name: "小巷", type: "alley", longitude: 121.4663, latitude: 31.2277 },
        { name: "市集", type: "market", longitude: 121.4714, latitude: 31.2311 }
      ],
      path_coordinates: [
        { longitude: 121.4621, latitude: 31.2248 },
        { longitude: 121.4644, latitude: 31.2262 },
        { longitude: 121.4663, latitude: 31.2277 },
        { longitude: 121.4686, latitude: 31.2292 },
        { longitude: 121.4714, latitude: 31.2311 }
      ]
    }
  ];
}

export function saveJournalEntryFromTodayEvent(params: {
  userId?: string;
  avatarName?: string;
  city?: string;
  conversationId?: string;
  event: TodayEvent;
}) {
  const { userId, avatarName, city, conversationId, event } = params;
  if (!event?.plan) return;

  const routePoints: JournalRoutePoint[] = event.plan.points.map((point) => ({
    name: point.name,
    type: point.tag || "route_point",
    longitude: point.longitude,
    latitude: point.latitude
  }));

  const pathCoordinates =
    event.plan.pathCoordinates?.length
      ? event.plan.pathCoordinates
      : routePoints.map((point) => ({
          longitude: point.longitude,
          latitude: point.latitude
        }));

  const mood = event.meta?.currentStatusLabel || "探索中";
  const date = new Date().toISOString().slice(0, 10);
  const entry: JournalEntry = {
    journal_id: event.title ? `${date}_${conversationId || "local"}_${event.title}` : `${date}_${conversationId || "local"}`,
    date,
    mood,
    route_summary: routePoints.map((point) => point.name).join(" -> "),
    content: event.summary || event.note || "今天的探索路线已经记录下来。",
    city: city || "",
    virtual_name: avatarName || "CyberMe",
    conversation_id: conversationId,
    route_points: routePoints,
    path_coordinates: pathCoordinates
  };

  const key = userId || "default";
  const historyMap = getStoredJournalHistoryMap();
  const currentList = historyMap[key] || [];
  const nextList = [entry, ...currentList.filter((item) => item.date !== entry.date)].sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
  historyMap[key] = nextList;
  saveStoredJournalHistoryMap(historyMap);
}

export function getJournalHistory(userId?: string): JournalEntry[] {
  const key = userId || "default";
  const historyMap = getStoredJournalHistoryMap();
  const stored = historyMap[key] || [];
  return stored.length ? stored : buildFallbackHistory(userId);
}

export function getJournalByDate(userId: string | undefined, date: string) {
  return getJournalHistory(userId).find((journal) => journal.date === date) ?? null;
}

export function getCyberMeProfile(): CyberMeProfile {
  return {
    persona: loadFromLocalStorage<PersonaSnapshot>(STORAGE_KEYS.personaSnapshot),
    avatar: loadFromLocalStorage<CyberAvatar>(STORAGE_KEYS.cyberAvatar)
  };
}

export function clearCyberMeLocalData() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(STORAGE_KEYS.questionnaireAnswers);
  window.localStorage.removeItem(STORAGE_KEYS.personaSnapshot);
  window.localStorage.removeItem(STORAGE_KEYS.cyberAvatar);
}

export function getExploreButtonText() {
  return new Date().getHours() < 21 ? "提前结束探索" : "查看今日日志";
}
