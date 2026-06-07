import {
  CyberAvatar,
  PersonaSnapshot,
  STORAGE_KEYS,
  loadFromLocalStorage
} from "@/lib/cyberme";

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

export type JournalEntry = {
  journal_id: string;
  date: string;
  mood: string;
  route_summary: string;
  content: string;
};

export type CyberMeProfile = {
  persona: PersonaSnapshot | null;
  avatar: CyberAvatar | null;
};

const weekdayNames = ["星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六"];
const DAILY_JOURNALS_KEY = "cyberme_daily_journals";
const ROUTE_HISTORY_KEY = "cyberme_route_history";

type StoredDailyJournalState = {
  date: string;
  savedToHistory?: boolean;
};

type StoredRouteHistoryState = {
  date: string;
};

export function getLocalDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getTodayContext(personaSnapshot?: PersonaSnapshot | null): TodayContext {
  const now = new Date();
  const date = getLocalDateKey(now);

  return {
    date,
    weekday: weekdayNames[now.getDay()],
    time: now.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" }),
    city: personaSnapshot?.city_bias.base_city || personaSnapshot?.basic_identity.base_city || "墨尔本",
    weather: "18°C 多云",
    festival: "暂无特别节日"
  };
}

export function generateDailyStory(personaSnapshot: PersonaSnapshot | null, todayContext: TodayContext): DailyStory {
  const mood = personaSnapshot?.tone_style.emotional_temperature === "mysterious" ? "神秘好奇" : "安静好奇";
  const cityPlaces = personaSnapshot?.city_bias.preferred_places ?? ["cafe", "riverside", "night_view"];

  return {
    story_id: "daily_001",
    date: todayContext.date,
    mood,
    theme: "寻找城市里的隐藏光点",
    keywords: ["咖啡", "河边", "霓虹", "晚风"],
    current_place: cityPlaces.includes("museum") ? "旧城展览馆" : "南岸咖啡街",
    next_place: cityPlaces.includes("park") ? "河边公园" : "河边步道",
    waypoints: [
      { name: "咖啡店", type: "cafe" },
      { name: "河边步道", type: "walk" },
      { name: "夜景观景点", type: "night_view" }
    ],
    progress: {
      current: 2,
      total: 5
    },
    story_summary: "CyberMe 今天正在沿着河边慢慢探索，记录城市的光和声音。"
  };
}

export function getDailyStory(userId: string | undefined, date: string, personaSnapshot?: PersonaSnapshot | null) {
  const context = getTodayContext(personaSnapshot);
  return {
    ...generateDailyStory(personaSnapshot ?? null, context),
    story_id: userId ? `daily_${userId}_${date}` : "daily_001",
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
        ? "今天我替你走过城市边缘的灯影。咖啡的香气、河边的风和远处的霓虹，都像被折进了一页安静的夜色。"
        : "今天我替你走过了城市边缘的咖啡店、河边步道和一片安静的夜色。风有点冷，但灯光很亮。我把这些小片段都存进了你的城市记忆里。"
  };
}

export function getJournalHistory(userId?: string): JournalEntry[] {
  const prefix = userId ? userId.slice(-4) : "mock";
  return [
    {
      journal_id: `history_${prefix}_001`,
      date: "2026-05-29",
      mood: "温柔放松",
      route_summary: "咖啡店 -> 河边步道 -> 夜景观景点",
      content: "我在一段很慢的路线上替你收集了城市的光。"
    },
    {
      journal_id: `history_${prefix}_002`,
      date: "2026-05-28",
      mood: "轻快好奇",
      route_summary: "书店 -> 小巷 -> 市集",
      content: "今天的城市像一张隐藏地图，每个转角都有一点新鲜。"
    },
    {
      journal_id: `history_${prefix}_003`,
      date: "2026-05-27",
      mood: "安静清醒",
      route_summary: "公园 -> 老建筑 -> 咖啡街",
      content: "我把风、树影和旧墙上的光都记下来了。"
    }
  ];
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

export function hasCompletedTodayExploration(date = getLocalDateKey()) {
  const journals = loadFromLocalStorage<StoredDailyJournalState[]>(DAILY_JOURNALS_KEY) ?? [];
  const history = loadFromLocalStorage<StoredRouteHistoryState[]>(ROUTE_HISTORY_KEY) ?? [];

  return journals.some((journal) => journal.date === date && journal.savedToHistory) || history.some((route) => route.date === date);
}

export function getExploreButtonText(date = getLocalDateKey()) {
  if (hasCompletedTodayExploration(date)) return "查看今日情况";

  const hour = new Date().getHours();
  if (hour < 21) return "提前结束探索";
  return "查看今日探索";
}
