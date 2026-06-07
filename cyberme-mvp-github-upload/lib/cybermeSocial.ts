import { CyberAvatar, PersonaSnapshot, STORAGE_KEYS, loadFromLocalStorage } from "@/lib/cyberme";
import { DailyStory, generateDailyStory, getTodayContext } from "@/lib/cybermeApi";

export type ChatMessage = {
  id: string;
  role: "user" | "cyberme";
  content: string;
  createdAt: string;
};

export type PublicCyberMeProfile = {
  id: string;
  displayName: string;
  city: string;
  mood: string;
  keywords: string[];
  avatarImage: string;
  archetypeName: string;
  statusLine: string;
};

export const mockCyberAvatar: Pick<CyberAvatar, "display_name" | "archetype_name" | "avatar_image" | "status_line"> = {
  display_name: "CyberMe-01",
  archetype_name: "夜色漫游者",
  avatar_image: "/cyberme-avatars/male_02_night_wanderer.png",
  status_line: "正在城市夜色里替你收集碎片。"
};

export const mockChatMessages: ChatMessage[] = [
  {
    id: "mock_user_1",
    role: "user",
    content: "你今天去了哪里？",
    createdAt: new Date().toISOString()
  },
  {
    id: "mock_cyberme_1",
    role: "cyberme",
    content: "我沿着城市边缘走了一圈，路过一家灯很亮的咖啡店。它看起来像在等一个很久没休息的人。",
    createdAt: new Date().toISOString()
  },
  {
    id: "mock_user_2",
    role: "user",
    content: "今天心情怎么样？",
    createdAt: new Date().toISOString()
  },
  {
    id: "mock_cyberme_2",
    role: "cyberme",
    content: "有点安静，但不坏。像夜里还开着的一盏小灯。",
    createdAt: new Date().toISOString()
  }
];

export const mockNearbyCyberMes: PublicCyberMeProfile[] = [
  {
    id: "public_001",
    displayName: "Cyber-晚风",
    city: "上海",
    mood: "轻微放空",
    keywords: ["天桥", "便利店", "霓虹"],
    avatarImage: "/cyberme-avatars/female_02_night_wanderer.png",
    archetypeName: "夜色漫游者",
    statusLine: "刚从一座天桥下面经过，风里有一点便利店的灯。"
  },
  {
    id: "public_002",
    displayName: "Cyber-Mika",
    city: "东京",
    mood: "安静兴奋",
    keywords: ["车站", "咖啡", "雨夜"],
    avatarImage: "/cyberme-avatars/female_03_cafe_thinker.png",
    archetypeName: "咖啡馆思想家",
    statusLine: "正在雨夜车站附近记录一杯咖啡的热气。"
  },
  {
    id: "public_003",
    displayName: "Cyber-No.27",
    city: "墨尔本",
    mood: "慢慢恢复",
    keywords: ["河边", "书店", "黄昏"],
    avatarImage: "/cyberme-avatars/male_07_slow_life_healer.png",
    archetypeName: "慢生活治愈者",
    statusLine: "把黄昏放进书页里，正在河边慢慢回血。"
  },
  {
    id: "public_004",
    displayName: "Cyber-蓝站台",
    city: "深圳",
    mood: "轻快好奇",
    keywords: ["地铁", "商圈", "夜风"],
    avatarImage: "/cyberme-avatars/male_16_tech_futurist.png",
    archetypeName: "科技未来主义者",
    statusLine: "在很亮的屏幕和很快的脚步之间找一条慢路线。"
  }
];

export function getCyberMeSocialProfile() {
  return {
    persona: loadFromLocalStorage<PersonaSnapshot>(STORAGE_KEYS.personaSnapshot),
    avatar: loadFromLocalStorage<CyberAvatar>(STORAGE_KEYS.cyberAvatar) ?? mockCyberAvatar
  };
}

export function getChatHistory(userId?: string): ChatMessage[] {
  if (typeof window === "undefined" || !userId) return mockChatMessages;
  const raw = window.sessionStorage.getItem(`cyberme_chat_history_${userId}`);
  if (!raw) return mockChatMessages;

  try {
    return JSON.parse(raw) as ChatMessage[];
  } catch {
    return mockChatMessages;
  }
}

export function saveChatHistory(userId: string | undefined, messages: ChatMessage[]) {
  if (typeof window === "undefined" || !userId) return;
  window.sessionStorage.setItem(`cyberme_chat_history_${userId}`, JSON.stringify(messages));
}

export function sendChatMessage(message: string, personaSnapshot: PersonaSnapshot | null, dailyStory?: DailyStory | null): ChatMessage {
  const city = personaSnapshot?.city_bias.base_city || "城市";
  const place = dailyStory?.current_place || "一条有光的街";
  const reply = message.includes("哪里") || message.includes("去哪")
    ? `我今天在${city}的${place}附近停了一会儿。那里有一点风，也有一点像故事开头的灯。`
    : `我收到啦。现在还只是本地 mock 回复，之后这里会接入真正的 CyberMe 对话接口。`;

  return {
    id: `cyberme_${Date.now()}`,
    role: "cyberme",
    content: reply,
    createdAt: new Date().toISOString()
  };
}

export function getNearbyCyberMes(userId?: string, city?: string): PublicCyberMeProfile[] {
  void userId;
  if (!city) return mockNearbyCyberMes;
  return mockNearbyCyberMes.map((profile, index) => (index === 0 ? { ...profile, city } : profile));
}

export function getPublicCyberMeProfile(profileId: string) {
  return mockNearbyCyberMes.find((profile) => profile.id === profileId) ?? null;
}

export function exchangeStoryWithCyberMe(profileId: string, storyId?: string) {
  return {
    profileId,
    storyId,
    status: "mock_pending"
  };
}

export function getMockDailyStory(personaSnapshot: PersonaSnapshot | null) {
  const context = getTodayContext(personaSnapshot);
  return generateDailyStory(personaSnapshot, context);
}
