import type { CyberAvatar, PersonaSnapshot } from "@/lib/cyberme";
import { STORAGE_KEYS, loadFromLocalStorage } from "@/lib/cyberme";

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

export function getTodayContext(personaSnapshot?: PersonaSnapshot | null): TodayContext {
  const now = new Date();

  return {
    date: now.toISOString().slice(0, 10),
    weekday: weekdayNames[now.getDay()],
    time: now.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" }),
    city: personaSnapshot?.city_bias.base_city || personaSnapshot?.basic_identity.base_city || "上海",
    weather: "18°C 多云",
    festival: "暂无特别节日"
  };
}

export function generateDailyStory(personaSnapshot: PersonaSnapshot | null, todayContext: TodayContext): DailyStory {
  const city = todayContext.city;
  const places = personaSnapshot?.city_bias.preferred_places ?? ["cafe", "bookstore", "night_view"];
  const routeNames = [
    city.includes("上") ? "安静小书店" : "独立咖啡馆",
    city.includes("深") ? "创意街区" : "河边步道",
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
    story_summary: "CyberMe 今天沿着一条不拥挤的路线慢慢移动，把适合你的城市感受先替你试了一遍。"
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
        ? "今天我替你走过城市边缘的灯光、晚风和短暂停留。那些看起来很轻的小片段，被慢慢拼成了一段适合夜里阅读的心情。"
        : "今天我替你走过了一条很适合慢一点生活的路线：有停留、有转场，也有一点没说出口但确实存在的情绪。"
  };
}

export function getJournalHistory(userId?: string): JournalEntry[] {
  const prefix = userId ? userId.slice(-4) : "mock";
  return [
    {
      journal_id: `history_${prefix}_001`,
      date: "2026-05-29",
      mood: "温柔放松",
      route_summary: "咖啡馆 -> 河边步道 -> 夜景观景点",
      content: "我在一条节奏很慢的路线上替你收集了城市的光。"
    },
    {
      journal_id: `history_${prefix}_002`,
      date: "2026-05-28",
      mood: "轻快好奇",
      route_summary: "书店 -> 小巷 -> 市集",
      content: "今天的城市像一张隐藏地图，每个转角都有一点新鲜感。"
    },
    {
      journal_id: `history_${prefix}_003`,
      date: "2026-05-27",
      mood: "安静清醒",
      route_summary: "公园 -> 老建筑 -> 咖啡街",
      content: "风、树影和旧墙上的光，都被记录进了今天的记忆里。"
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

export function getExploreButtonText() {
  return new Date().getHours() < 21 ? "提前结束探索" : "查看今日日志";
}
