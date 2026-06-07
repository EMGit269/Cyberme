import { MOCK_CYBERME_FRIENDS, MockCyberFriend } from "@/data/mockCyberFriends";
import { CyberAvatar, PersonaSnapshot, STORAGE_KEYS, loadFromLocalStorage } from "@/lib/cyberme";
import { DailyStory, generateDailyStory, getTodayContext } from "@/lib/cybermeApi";

export const FRIEND_LIST_KEY = "cyberme_friend_list";
export const FRIEND_DROPS_KEY = "cyberme_friend_drops";
export const FRIEND_CHATS_KEY = "cyberme_friend_chats";
export const FRIEND_DROP_RATE = 0.5;

export type ChatMessage = {
  id: string;
  role: "user" | "cyberme" | "friend";
  content: string;
  createdAt: string;
};

export type FriendListRecord = {
  friendId: string;
  cybermeId: string;
  addedAt: string;
  addedBy: "search" | "exploration_drop";
  lastMessageAt: string;
};

export type FriendDropRecord = {
  date: string;
  friendId: string;
  droppedAt: string;
  sourceJournalId: string;
};

export type FriendChatMessage = {
  id: string;
  role: "user" | "friend";
  text: string;
  createdAt: string;
};

export type AddedFriendWithDetails = MockCyberFriend & FriendListRecord;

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

export function validateCyberMeId(id: string) {
  return /^\d{8}$/.test(id);
}

export function getMockFriendByCyberMeId(cybermeId: string) {
  return MOCK_CYBERME_FRIENDS.find((friend) => friend.cybermeId === cybermeId) ?? null;
}

export function getMockFriendById(friendId: string) {
  return MOCK_CYBERME_FRIENDS.find((friend) => friend.id === friendId) ?? null;
}

export function getFriendList(): FriendListRecord[] {
  return loadFromLocalStorage<FriendListRecord[]>(FRIEND_LIST_KEY) ?? [];
}

export function saveFriendList(friendList: FriendListRecord[]) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(FRIEND_LIST_KEY, JSON.stringify(friendList));
}

export function hasAddedFriend(friendId: string) {
  return getFriendList().some((friend) => friend.friendId === friendId);
}

export function addFriend(friendId: string, addedBy: FriendListRecord["addedBy"]) {
  const friend = getMockFriendById(friendId);
  if (!friend) return null;

  const list = getFriendList();
  const existing = list.find((item) => item.friendId === friendId);
  if (existing) return existing;

  const now = new Date().toISOString();
  const record: FriendListRecord = {
    friendId: friend.id,
    cybermeId: friend.cybermeId,
    addedAt: now,
    addedBy,
    lastMessageAt: now
  };
  saveFriendList([record, ...list]);
  return record;
}

export function getAddedFriendsWithDetails(): AddedFriendWithDetails[] {
  return getFriendList()
    .map((record) => {
      const friend = getMockFriendById(record.friendId);
      return friend ? { ...friend, ...record } : null;
    })
    .filter((item): item is AddedFriendWithDetails => Boolean(item));
}

export function getRecommendedStrangers(limit = 3) {
  const addedIds = new Set(getFriendList().map((friend) => friend.friendId));
  return MOCK_CYBERME_FRIENDS.filter((friend) => !addedIds.has(friend.id)).slice(0, limit);
}

function getFriendDrops(): FriendDropRecord[] {
  return loadFromLocalStorage<FriendDropRecord[]>(FRIEND_DROPS_KEY) ?? [];
}

function saveFriendDrops(drops: FriendDropRecord[]) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(FRIEND_DROPS_KEY, JSON.stringify(drops));
}

export function getTodayDroppedFriend(date: string) {
  const drop = getFriendDrops().find((item) => item.date === date);
  if (!drop) return null;
  return getMockFriendById(drop.friendId);
}

export function tryDropFriendFromExploration(
  journal: { date: string; journalId: string },
  personaSnapshot: PersonaSnapshot | null
) {
  void personaSnapshot;
  const drops = getFriendDrops();
  if (drops.some((drop) => drop.date === journal.date)) return null;

  const addedIds = new Set(getFriendList().map((friend) => friend.friendId));
  const candidates = MOCK_CYBERME_FRIENDS.filter((friend) => !addedIds.has(friend.id));
  if (!candidates.length) return null;
  if (Math.random() > FRIEND_DROP_RATE) return null;

  const friend = candidates[Math.floor(Math.random() * candidates.length)];
  const now = new Date().toISOString();
  saveFriendDrops([
    {
      date: journal.date,
      friendId: friend.id,
      droppedAt: now,
      sourceJournalId: journal.journalId
    },
    ...drops
  ]);
  addFriend(friend.id, "exploration_drop");
  return friend;
}

export function getFriendChats(): Record<string, FriendChatMessage[]> {
  return loadFromLocalStorage<Record<string, FriendChatMessage[]>>(FRIEND_CHATS_KEY) ?? {};
}

export function getFriendChatHistory(friendId: string) {
  const friend = getMockFriendById(friendId);
  const chats = getFriendChats();
  const existing = chats[friendId];
  if (existing?.length) return existing;
  if (!friend) return [];

  const firstMessage: FriendChatMessage = {
    id: `msg_${Date.now()}_friend`,
    role: "friend",
    text: friend.firstMessage,
    createdAt: new Date().toISOString()
  };
  saveFriendChatHistory(friendId, [firstMessage]);
  return [firstMessage];
}

export function saveFriendChatHistory(friendId: string, messages: FriendChatMessage[]) {
  if (typeof window === "undefined") return;
  const chats = getFriendChats();
  window.localStorage.setItem(FRIEND_CHATS_KEY, JSON.stringify({ ...chats, [friendId]: messages }));
}

export function generateMockFriendReply(friend: MockCyberFriend, userMessage: string, chatHistory: FriendChatMessage[]) {
  void chatHistory;
  const route = friend.todayRoute.join("、");
  if (friend.avatarKey === "night_wanderer") {
    return `我今天去了${route}。那里风很大，像有人把没说完的话都吹散了。你今天也有点想逃离日常吗？`;
  }
  if (friend.avatarKey === "food_hunter") {
    return `我今天被一份热乎的东西拯救了。认真建议你也给自己安排一点能吃进肚子里的快乐，先别和生活硬碰硬。`;
  }
  if (friend.avatarKey === "city_player") {
    return `今日任务路线：${route}。奖励是心情 +8，脚有点酸 -2。你那边今天刷到什么隐藏支线了吗？`;
  }
  if (userMessage.includes("哪里") || userMessage.includes("去了")) {
    return `我今天去了${route}。${friend.mood}的时候，城市里的细节会变得特别明显，像有人把日常调高了一格亮度。`;
  }
  return `我现在的状态是${friend.mood}。按我的风格来说，大概是“${friend.chatStyle}”。你刚才说的我收到了，感觉这条消息也可以被城市保存一下。`;
}

export function generateAIAssistedReply(
  friend: MockCyberFriend,
  userProfile: { persona: PersonaSnapshot | null; avatar: CyberAvatar | null },
  chatHistory: FriendChatMessage[]
) {
  void userProfile;
  // TODO: 未来可接入开源大语言模型，根据用户 PersonaSnapshot、用户 CyberAvatar、好友 CyberMe 画像和聊天历史生成更个性化的回复。
  return generateMockFriendReply(friend, "", chatHistory);
}

export function getMockDailyStory(personaSnapshot: PersonaSnapshot | null) {
  const context = getTodayContext(personaSnapshot);
  return generateDailyStory(personaSnapshot, context);
}
