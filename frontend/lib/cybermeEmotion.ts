import type { PersonaSnapshot } from "@/lib/cyberme";
import { loadFromLocalStorage, saveToLocalStorage } from "@/lib/cyberme";
import type { DailyStory, TodayContext } from "@/lib/cybermeApi";

export const EMOTION_RECORDS_KEY = "cyberme_emotion_records";

export const EMOTION_METRICS = [
  { key: "energy", label: "能量值", description: "今天还剩多少精神电量" },
  { key: "calm", label: "平静度", description: "内心是否稳定放松" },
  { key: "curiosity", label: "好奇心", description: "是否还想探索新地点和新故事" },
  { key: "loneliness", label: "孤独感", description: "今天是否更像独自漂浮" },
  { key: "freedom", label: "自由感", description: "今天是否觉得自己还有选择空间" },
  { key: "warmth", label: "温暖感", description: "今天是否感受到陪伴和善意" }
] as const;

export type EmotionMetricKey = (typeof EMOTION_METRICS)[number]["key"];
export type EmotionMetrics = Record<EmotionMetricKey, number>;

export type CyberMeEmotion = {
  date: string;
  source: "daily_exploration";
  overallMood: string;
  metrics: EmotionMetrics;
  keywords: string[];
  summary: string;
};

export type EmotionGapAnalysis = {
  gapLevel: "几乎同步" | "轻微错位" | "明显分岔" | "平行宇宙";
  averageGap: number;
  closestMetric: EmotionMetricKey;
  farthestMetric: EmotionMetricKey;
  analysisText: string;
  suggestion: string;
};

export type EmotionRecord = {
  id: string;
  date: string;
  createdAt: string;
  cyberEmotion: CyberMeEmotion;
  userEmotion: EmotionMetrics;
  gapAnalysis: EmotionGapAnalysis;
};

export function getTodayDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function createDefaultUserEmotion(): EmotionMetrics {
  return {
    energy: 50,
    calm: 50,
    curiosity: 50,
    loneliness: 50,
    freedom: 50,
    warmth: 50
  };
}

export function generateCyberMeEmotion(
  personaSnapshot: PersonaSnapshot | null,
  dailyStory: DailyStory | null,
  todayContext: TodayContext | null
): CyberMeEmotion {
  const routeHasFood = dailyStory?.waypoints.some((point) => ["cafe", "food", "restaurant"].includes(point.type)) ?? false;
  const metrics: EmotionMetrics = {
    energy: clamp(72 - ((dailyStory?.progress.current || 0) < 3 ? 12 : 0)),
    calm: clamp(dailyStory?.mood.includes("安静") ? 78 : 60),
    curiosity: clamp(64 + ((dailyStory?.waypoints.length || 0) >= 3 ? 16 : 6)),
    loneliness: clamp(28 + (personaSnapshot?.city_bias.preferred_time === "night" ? 16 : 0)),
    freedom: clamp(62 + (personaSnapshot?.city_bias.exploration_goal === "live_freely" ? 20 : 0)),
    warmth: clamp(56 + (routeHasFood ? 14 : 0))
  };

  const overallMood = metrics.calm > 70 ? "安静但有光" : metrics.curiosity > 75 ? "轻快好奇" : "慢慢恢复";
  const keywords = Array.from(new Set([...(dailyStory?.keywords ?? ["咖啡", "路灯", "晚风"]), overallMood, todayContext?.weather ?? "多云"])).slice(0, 5);

  return {
    date: todayContext?.date ?? getTodayDateKey(),
    source: "daily_exploration",
    overallMood,
    metrics,
    keywords,
    summary: "CyberMe 今天像一盏低功率但稳定发光的小灯，在城市里慢慢收集情绪片段。"
  };
}

export function generateEmotionGapAnalysis(cyberEmotion: CyberMeEmotion, userEmotion: EmotionMetrics): EmotionGapAnalysis {
  const gaps = EMOTION_METRICS.map((metric) => ({
    key: metric.key,
    absGap: Math.abs(userEmotion[metric.key] - cyberEmotion.metrics[metric.key])
  }));
  const averageGap = Math.round(gaps.reduce((sum, item) => sum + item.absGap, 0) / gaps.length);
  const closestMetric = gaps.reduce((best, item) => (item.absGap < best.absGap ? item : best)).key;
  const farthestMetric = gaps.reduce((best, item) => (item.absGap > best.absGap ? item : best)).key;
  const gapLevel = getGapLevel(averageGap);

  let analysisText = "今天你和 CyberMe 的情绪很接近，它替你走过的路线和你真实的状态几乎在同一频率上。";
  if (gapLevel === "轻微错位") analysisText = "今天你和 CyberMe 之间有一点轻微错位，路线还在靠近，但步伐已经开始不同。";
  if (gapLevel === "明显分岔") analysisText = "今天你和 CyberMe 的情绪已经明显分岔，它完成了外部探索，而你可能更需要内部整理。";
  if (gapLevel === "平行宇宙") analysisText = "今天你和 CyberMe 像在两条平行宇宙里运行，它那边有路线与灯光，你这边更需要真实休息。";

  const suggestion = userEmotion.energy < 40
    ? "今天能量偏低，不适合继续强撑。先做一件低消耗的小事，比把状态强行拉满更重要。"
    : "今晚不用急着把状态调到最佳，先做一件能让你慢下来并恢复一点掌控感的小事。";

  return {
    gapLevel,
    averageGap,
    closestMetric,
    farthestMetric,
    analysisText,
    suggestion
  };
}

export function loadEmotionRecords() {
  return loadFromLocalStorage<EmotionRecord[]>(EMOTION_RECORDS_KEY) ?? [];
}

export function loadTodayEmotionRecord(date = getTodayDateKey()) {
  return loadEmotionRecords().find((record) => record.date === date) ?? null;
}

export function saveTodayEmotionRecord(record: EmotionRecord) {
  const records = loadEmotionRecords();
  const next = [...records.filter((item) => item.date !== record.date), record];
  saveToLocalStorage(EMOTION_RECORDS_KEY, next);
  return next;
}

function getGapLevel(averageGap: number): EmotionGapAnalysis["gapLevel"] {
  if (averageGap <= 10) return "几乎同步";
  if (averageGap <= 25) return "轻微错位";
  if (averageGap <= 45) return "明显分岔";
  return "平行宇宙";
}

function clamp(value: number) {
  return Math.max(0, Math.min(100, Math.round(value)));
}
