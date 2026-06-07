import { PersonaSnapshot, loadFromLocalStorage, saveToLocalStorage } from "@/lib/cyberme";
import { DailyStory, TodayContext } from "@/lib/cybermeApi";

export const EMOTION_RECORDS_KEY = "cyberme_emotion_records";

export const EMOTION_METRICS = [
  { key: "energy", label: "能量值", description: "今天还有多少精神电量" },
  { key: "calm", label: "平静度", description: "内心是否稳定、放松" },
  { key: "curiosity", label: "好奇心", description: "是否愿意探索新地点和新故事" },
  { key: "loneliness", label: "孤独感", description: "今天是否有一点独自漂浮的感觉" },
  { key: "freedom", label: "自由感", description: "今天是否感觉自己有选择和空间" },
  { key: "warmth", label: "温暖感", description: "今天是否感受到陪伴、善意或生活感" }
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
  const waypoints = dailyStory?.waypoints ?? [];
  const preferredTime = personaSnapshot?.city_bias.preferred_time;
  const explorationGoal = personaSnapshot?.city_bias.exploration_goal;
  const routeHasCafeOrFood = waypoints.some((point) => ["cafe", "food", "restaurant"].includes(point.type) || point.name.includes("咖啡"));
  const progress = dailyStory?.progress;

  const metrics: EmotionMetrics = {
    energy: clamp(72 - (progress && progress.current < 3 ? 12 : 0)),
    calm: clamp(dailyStory?.mood.includes("安静") ? 78 : 58),
    curiosity: clamp(64 + (waypoints.length >= 3 ? 18 : 4)),
    loneliness: clamp(28 + (preferredTime === "night" ? 16 : 0)),
    freedom: clamp(62 + (explorationGoal === "live_freely" ? 20 : 0)),
    warmth: clamp(56 + (routeHasCafeOrFood ? 14 : 0))
  };

  const overallMood = metrics.calm > 70 ? "安静但有光" : metrics.curiosity > 75 ? "轻快好奇" : "慢慢恢复";
  const keywords = unique([...(dailyStory?.keywords ?? ["咖啡", "路灯", "晚风"]), overallMood, todayContext?.weather ?? "多云"]).slice(0, 5);

  return {
    date: todayContext?.date ?? getTodayDateKey(),
    source: "daily_exploration",
    overallMood,
    metrics,
    keywords,
    summary:
      "CyberMe 今天像一盏低功率但稳定发光的小灯。它在城市里走得不快，但每一步都收集到了一点生活感。"
  };
}

export function generateEmotionGapAnalysis(cyberEmotion: CyberMeEmotion, userEmotion: EmotionMetrics): EmotionGapAnalysis {
  const gaps = EMOTION_METRICS.map((metric) => ({
    key: metric.key,
    gap: userEmotion[metric.key] - cyberEmotion.metrics[metric.key],
    absGap: Math.abs(userEmotion[metric.key] - cyberEmotion.metrics[metric.key])
  }));
  const averageGap = Math.round(gaps.reduce((sum, item) => sum + item.absGap, 0) / gaps.length);
  const closestMetric = gaps.reduce((best, item) => (item.absGap < best.absGap ? item : best)).key;
  const farthest = gaps.reduce((best, item) => (item.absGap > best.absGap ? item : best));
  const gapLevel = getGapLevel(averageGap);
  const farthestLabel = EMOTION_METRICS.find((metric) => metric.key === farthest.key)?.label ?? farthest.key;

  let analysisText = "今天你和 CyberMe 的状态很同步。它替你走过的城市，好像也刚好走在你的心情附近。";
  if (gapLevel === "轻微错位") {
    analysisText = `今天你和 CyberMe 的情绪有一点错位。差异最明显的是${farthestLabel}，像两条并排的小路，方向相近，但脚步不完全一样。`;
  }
  if (gapLevel === "明显分岔") {
    analysisText = `今天你和 CyberMe 的情绪明显分岔。它在城市里替你完成了一部分外部探索，而现实中的你可能更需要把注意力收回来一点。`;
  }
  if (gapLevel === "平行宇宙") {
    analysisText = `今天你和 CyberMe 像在两条平行宇宙里运行。它那边有路线、灯光和任务，你这边也许更需要真实、低消耗的照顾。`;
  }

  if (cyberEmotion.metrics.freedom - userEmotion.freedom > 25) {
    analysisText = "CyberMe 今天在城市里显得更自由一点。它走过的路，像是替你把没说出口的“我想出去透口气”执行了一遍。";
  }
  if (userEmotion.loneliness - cyberEmotion.metrics.loneliness > 25) {
    analysisText = "现实中的你今天孤独感更高。CyberMe 那边还有路灯、咖啡和一条路线陪着它，而你这边可能更需要一点真实的回应。";
  }

  const suggestion =
    userEmotion.energy < 40
      ? "你的能量值偏低。今天不适合硬撑成满电人类，能完成基本运行就已经很不错。"
      : "今晚可以不用急着把状态调到满格，先做一件低消耗的小事，比如喝水、洗澡，或者把手机放远五分钟。";

  return {
    gapLevel,
    averageGap,
    closestMetric,
    farthestMetric: farthest.key,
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
  const withoutToday = records.filter((item) => item.date !== record.date);
  const next = [...withoutToday, record];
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

function unique(items: string[]) {
  return Array.from(new Set(items.filter(Boolean)));
}
