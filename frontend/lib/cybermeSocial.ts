import { MOCK_CYBERME_FRIENDS, type MockCyberFriend } from "@/data/mockCyberFriends";
import type { CyberAvatar, PersonaSnapshot } from "@/lib/cyberme";
import { STORAGE_KEYS, loadFromLocalStorage } from "@/lib/cyberme";
import type { DailyStory } from "@/lib/cybermeApi";
import { generateDailyStory, getTodayContext } from "@/lib/cybermeApi";

export const FRIEND_LIST_KEY = "cyberme_friend_list";
export const FRIEND_DROPS_KEY = "cyberme_friend_drops";
export const FRIEND_CHATS_KEY = "cyberme_friend_chats";
export const FRIEND_DROP_RATE = 0.5;

export type ChatMessage = {
  id: string;
  role: "user" | "cyberme";
  content: string;
  createdAt: string;
};

export type FriendChatMessage = {
  id: string;
  role: "user" | "friend";
  text: string;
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

export type AddedFriendWithDetails = MockCyberFriend & FriendListRecord;
export type FriendConversationPreview = {
  lastMessage: string;
  lastMessageAt: string;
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
    content: "我在一条灯光很柔的街上停了一会儿，那家咖啡馆看起来像适合你。",
    createdAt: new Date().toISOString()
  }
];

export const mockNearbyCyberMes: PublicCyberMeProfile[] = [
  {
    id: "public_001",
    displayName: "Cyber-晚风",
    city: "上海",
    mood: "轻微放空",
    keywords: ["天桥", "路灯", "夜风"],
    avatarImage: "/cyberme-avatars/female_02_night_wanderer.png",
    archetypeName: "夜色漫游者",
    statusLine: "刚从一座天桥下经过，风里有一点便利店的灯。"
  },
  {
    id: "public_002",
    displayName: "Cyber-Mika",
    city: "东京",
    mood: "安静兴奋",
    keywords: ["车站", "咖啡", "雨夜"],
    avatarImage: "/cyberme-avatars/female_03_cafe_thinker.png",
    archetypeName: "咖啡馆思考家",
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
    displayName: "Cyber-阿灯",
    city: "深圳",
    mood: "满电运转",
    keywords: ["大屏", "商圈", "夜风"],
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
  const city = personaSnapshot?.city_bias.base_city || "这座城市";
  const place = dailyStory?.current_place || "一条安静的街";
  const reply = message.includes("哪") || message.includes("去")
    ? `我今天在 ${city} 的 ${place} 附近停了一会儿，那里的光线和节奏都很像你会喜欢的地方。`
    : "这里目前还是本地 mock 对话，真实聊天能力已经接到新的 /chat 页面里。";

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

export function removeFriend(friendId: string) {
  if (typeof window === "undefined") return;

  const nextList = getFriendList().filter((item) => item.friendId !== friendId);
  saveFriendList(nextList);

  const chats = getFriendChats();
  if (chats[friendId]) {
    const { [friendId]: _removed, ...rest } = chats;
    window.localStorage.setItem(FRIEND_CHATS_KEY, JSON.stringify(rest));
  }
}

export function getAddedFriendsWithDetails(): AddedFriendWithDetails[] {
  return getFriendList()
    .map((record) => {
      const friend = getMockFriendById(record.friendId);
      return friend ? { ...friend, ...record } : null;
    })
    .filter((item): item is AddedFriendWithDetails => Boolean(item));
}

export function getFriendConversationPreview(friendId: string): FriendConversationPreview | null {
  const messages = getFriendChatHistory(friendId);
  const lastMessage = messages.at(-1);
  if (!lastMessage) return null;

  return {
    lastMessage: lastMessage.text,
    lastMessageAt: lastMessage.createdAt
  };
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
  syncFriendLastMessage(friendId, messages.at(-1)?.createdAt);
}

export function clearFriendChatHistory(friendId: string) {
  if (typeof window === "undefined") return;

  const chats = getFriendChats();
  if (!chats[friendId]) return;

  const { [friendId]: _removed, ...rest } = chats;
  window.localStorage.setItem(FRIEND_CHATS_KEY, JSON.stringify(rest));

  const friendRecord = getFriendList().find((item) => item.friendId === friendId);
  if (friendRecord?.addedAt) {
    syncFriendLastMessage(friendId, friendRecord.addedAt);
  }
}

function syncFriendLastMessage(friendId: string, lastMessageAt?: string) {
  if (typeof window === "undefined" || !lastMessageAt) return;

  const nextList = getFriendList().map((item) =>
    item.friendId === friendId
      ? {
          ...item,
          lastMessageAt
        }
      : item
  );

  saveFriendList(nextList);
}

export function generateMockFriendReply(friend: MockCyberFriend, userMessage: string, chatHistory: FriendChatMessage[]) {
  void chatHistory;
  const route = friend.todayRoute.join(" -> ");
  if (friend.avatarKey === "night_wanderer") {
    return `我今天去了 ${route}。那边的风很大，像把没说完的话都吹散了。你今天也有点想逃离日常吗？`;
  }
  if (friend.avatarKey === "food_hunter") {
    return `我刚被一份热乎的东西救了一下。认真建议你也给自己安排一点能吃进肚子里的快乐。`;
  }
  if (friend.avatarKey === "city_player") {
    return `今日任务路线：${route}。奖励是心情 +8，脚有点酸 -2。你那边今天刷到什么隐藏支线了？`;
  }
  if (userMessage.includes("哪") || userMessage.includes("去")) {
    return `我今天去了 ${route}。在 ${friend.mood} 的时候，城市里的细节会变得特别明显，像有人把日常调高了一格亮度。`;
  }
  return `我现在的状态是 ${friend.mood}。如果按我的风格来说，大概就是“${friend.chatStyle}”。你刚才那句话我收到了，感觉它也适合被这座城市保存一下。`;
}

export function generateAIAssistedReply(
  friend: MockCyberFriend,
  userProfile: { persona: PersonaSnapshot | null; avatar: CyberAvatar | null },
  chatHistory: FriendChatMessage[]
) {
  void userProfile;
  return generateMockFriendReply(friend, "", chatHistory);
}

export function getMockDailyStory(personaSnapshot: PersonaSnapshot | null) {
  const context = getTodayContext(personaSnapshot);
  return generateDailyStory(personaSnapshot, context);
}
