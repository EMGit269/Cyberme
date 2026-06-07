const http = require("http");
const fs = require("fs");
const path = require("path");
const { randomUUID } = require("crypto");
const { URL } = require("url");

loadEnvFile();

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || "::";
const ROOT_DIR = __dirname;
const DATA_DIR = path.join(ROOT_DIR, "data");
const STORE_PATH = path.join(DATA_DIR, "store.json");
const CONTEXT_DIR = path.join(DATA_DIR, "context");
const DEEPSEEK_API_KEY = process.env.DEEPSEEK_API_KEY || "";
const DEEPSEEK_MODEL = process.env.DEEPSEEK_MODEL || "deepseek-v4-flash";
const DEEPSEEK_BASE_URL = (process.env.DEEPSEEK_BASE_URL || "https://api.deepseek.com").replace(/\/+$/, "");
const AMAP_WEB_API_KEY = process.env.AMAP_WEB_API_KEY || "";
const AMAP_JS_API_KEY = process.env.AMAP_JS_API_KEY || "";
const AMAP_JS_SECURITY_CODE = process.env.AMAP_JS_SECURITY_CODE || "";
const WEATHER_API_KEY = process.env.NEXT_PUBLIC_WEATHER_API_KEY || process.env.WEATHER_API_KEY || "";
const WEATHER_API_HOST = process.env.NEXT_PUBLIC_WEATHER_API_HOST || process.env.WEATHER_API_HOST || "devapi.qweather.com";
const API_CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,PATCH,DELETE,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization"
};

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".md": "text/markdown; charset=utf-8"
};

const CONTEXT_LIMITS = {
  mapBrowse: 6000,
  personaTraits: 4000,
  longTermMemory: 5000,
  preferences: 4000
};

const EXPLORE_DEFAULTS = {
  minStops: 3,
  maxStops: 7,
  maxTotalMinutes: 360,
  minDwellMinutes: 15,
  maxDwellMinutes: 90,
  maxCandidatesPerSearch: 6,
  defaultSearchRadius: 3000,
  maxSearchRadius: 5000,
  maxToolRounds: 24
};

const MODE_LABELS = {
  driving: "驾车",
  walking: "步行",
  bicycling: "骑行",
  electrobike: "电动车"
};

const VIRTUAL_STATUS_OPTIONS = {
  preparing: "准备出发",
  route_walking: "赶路中",
  route_driving: "赶路中",
  route_bicycling: "骑行中",
  route_electrobike: "骑行中",
  cafe: "喝咖啡中",
  bookstore: "阅读中",
  food: "觅食中",
  dessert: "休息中",
  exhibition: "逛展中",
  park: "散步中",
  riverside: "观景中",
  shopping: "逛店中",
  fitness: "运动中",
  nightlife: "夜游中",
  generic_stop: "探店中",
  completed: "已收工"
};

function loadEnvFile() {
  const envPath = path.join(__dirname, ".env");
  if (!fs.existsSync(envPath)) return;

  const raw = fs.readFileSync(envPath, "utf8");
  raw.split(/\r?\n/).forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) return;

    const separatorIndex = trimmed.indexOf("=");
    if (separatorIndex === -1) return;

    const key = trimmed.slice(0, separatorIndex).trim();
    let value = trimmed.slice(separatorIndex + 1).trim();

    if (
      (value.startsWith("\"") && value.endsWith("\"")) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (!(key in process.env)) {
      process.env[key] = value;
    }
  });
}

function ensureDirectory(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function ensureContextFiles() {
  const defaultMapContext = {
    city: "上海",
    description: "这是虚拟人物今天适合漫游的一条轻量路线，可以直接拿来生成游览规划。",
    preferredMode: "walking",
    places: [
      {
        id: "bookstore",
        name: "思南书局",
        location: "121.473658,31.214448",
        tag: "书店",
        stayMinutes: 40
      },
      {
        id: "coffee",
        name: "复兴公园咖啡亭",
        location: "121.468925,31.219155",
        tag: "咖啡",
        stayMinutes: 25
      },
      {
        id: "gallery",
        name: "雁荡路街角展厅",
        location: "121.471822,31.222416",
        tag: "展览",
        stayMinutes: 30
      },
      {
        id: "riverside",
        name: "外滩观景点",
        location: "121.490317,31.241701",
        tag: "散步",
        stayMinutes: 35
      }
    ],
    journeys: [
      {
        id: "afternoon-walk",
        title: "午后慢行",
        mode: "walking",
        originId: "bookstore",
        destinationId: "riverside",
        waypointIds: ["coffee", "gallery"]
      },
      {
        id: "night-ride",
        title: "夜间骑行",
        mode: "bicycling",
        originId: "gallery",
        destinationId: "riverside",
        waypointIds: []
      }
    ]
  };

  const files = [
    {
      filePath: path.join(CONTEXT_DIR, "user", "long_term_memory.md"),
      contents: [
        "# 用户长期记忆总结",
        "",
        "- 记录用户长期稳定的目标、偏好、习惯。",
        "- 只写可复用的长期信息，不写一次性聊天内容。"
      ].join("\n")
    },
    {
      filePath: path.join(CONTEXT_DIR, "user", "preferences.json"),
      contents: JSON.stringify(
        {
          likes: [],
          dislikes: [],
          saved_topics: [],
          notes: ""
        },
        null,
        2
      ) + "\n"
    },
    {
      filePath: path.join(CONTEXT_DIR, "persona_traits", "default.md"),
      contents: [
        "# 人格特质",
        "",
        "- 这里写该虚拟人物稳定的人格设定。",
        "- 例如语气、节奏、关注点、边界感。"
      ].join("\n")
    },
    {
      filePath: path.join(CONTEXT_DIR, "map_browse", "default.json"),
      contents: JSON.stringify(defaultMapContext, null, 2) + "\n"
    },
    {
      filePath: path.join(CONTEXT_DIR, "map_browse", "12345678.json"),
      contents: JSON.stringify(defaultMapContext, null, 2) + "\n"
    }
  ];

  files.forEach(({ filePath, contents }) => {
    ensureDirectory(path.dirname(filePath));
    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, contents, "utf8");
    }
  });
}

function readStore() {
  const store = JSON.parse(fs.readFileSync(STORE_PATH, "utf8"));
  if (!store.dailyEvents) {
    store.dailyEvents = {};
  }
  return store;
}

function writeStore(store) {
  if (!store.dailyEvents) {
    store.dailyEvents = {};
  }
  fs.writeFileSync(STORE_PATH, `${JSON.stringify(store, null, 2)}\n`, "utf8");
}

function getTodayEventKey() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function cloneJson(value) {
  return JSON.parse(JSON.stringify(value));
}

function firstNonEmptyString(...values) {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) {
      return value.trim();
    }
  }
  return "";
}

function clampNumber(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, number));
}

function isInvalidLocationName(value) {
  if (typeof value !== "string") {
    return true;
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return true;
  }

  return /^[?？�\s]+$/.test(trimmed);
}

function sanitizeLocationName(value, fallbackName = "未命名位置") {
  return isInvalidLocationName(value) ? fallbackName : value.trim();
}

function normalizeStoredLocation(point, fallbackName = "未命名位置") {
  const longitude = Number(point?.longitude ?? point?.lng);
  const latitude = Number(point?.latitude ?? point?.lat);
  if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) {
    return null;
  }

  return {
    name: sanitizeLocationName(point?.name, fallbackName),
    longitude,
    latitude,
    location: point?.location || `${longitude},${latitude}`
  };
}

function normalizeSavedPlan(plan) {
  if (!plan || typeof plan !== "object") {
    throw new Error("Plan is required");
  }

  const points = Array.isArray(plan.points) ? plan.points : [];
  const steps = Array.isArray(plan.steps) ? plan.steps : [];
  const pathCoordinates = Array.isArray(plan.pathCoordinates) ? plan.pathCoordinates : [];

  if (!points.length) {
    throw new Error("Plan points are required");
  }

  return {
    provider: typeof plan.provider === "string" ? plan.provider : "saved",
    providerLabel: typeof plan.providerLabel === "string" ? plan.providerLabel : "已保存路线",
    mode: typeof plan.mode === "string" ? plan.mode : "walking",
    modeLabel: typeof plan.modeLabel === "string" ? plan.modeLabel : (MODE_LABELS[plan.mode] || "步行"),
    distance: Number(plan.distance || 0),
    duration: Number(plan.duration || 0),
    points: cloneJson(points).map((point, index) => ({
      ...point,
      name: sanitizeLocationName(point?.name, index === 0 ? "当前位置" : `节点 ${index + 1}`)
    })),
    steps: cloneJson(steps),
    pathCoordinates: cloneJson(pathCoordinates)
  };
}

function normalizeSavedNearbyShops(items) {
  if (!Array.isArray(items)) {
    return [];
  }

  return cloneJson(items)
    .filter((item) => item && item.location && Number.isFinite(Number(item.location.lng)) && Number.isFinite(Number(item.location.lat)))
    .map((item, index) => ({
      id: item.id || `saved_shop_${index + 1}`,
      name: sanitizeLocationName(item.name, `节点 ${index + 1}`),
      address: item.address || "",
      type: item.type || "",
      queryKeyword: item.queryKeyword || "",
      distance: Number(item.distance || 0),
      location: {
        lng: Number(item.location.lng),
        lat: Number(item.location.lat)
      }
    }));
}

function normalizeSavedStops(items) {
  if (!Array.isArray(items)) return [];

  return cloneJson(items)
    .map((item, index) => {
      const location = normalizeStoredLocation(item.location || item, `节点 ${index + 1}`);
      if (!location) return null;

      return {
        id: item.id || `stop_${index + 1}`,
        name: sanitizeLocationName(item.name, `节点 ${index + 1}`),
        type: item.type || item.tag || "",
        address: item.address || "",
        location,
        searchKeyword: item.searchKeyword || "",
        selectionReason: item.selectionReason || "",
        dwellMinutes: Number(item.dwellMinutes || 0),
        nextActionAt: item.nextActionAt || item.leaveTime || "",
        arrivalTime: item.arrivalTime || "",
        leaveTime: item.leaveTime || "",
        candidateSnapshot: Array.isArray(item.candidateSnapshot) ? item.candidateSnapshot : []
      };
    })
    .filter(Boolean);
}

function normalizeSavedRouteSegments(items) {
  if (!Array.isArray(items)) return [];

  return cloneJson(items)
    .map((item, index) => {
      const from = normalizeStoredLocation(item.from, `起点 ${index + 1}`);
      const to = normalizeStoredLocation(item.to, `终点 ${index + 1}`);
      if (!from || !to) return null;

      return {
        id: item.id || `segment_${index + 1}`,
        provider: item.provider || "saved",
        providerLabel: item.providerLabel || "已保存路线",
        mode: item.mode || "walking",
        modeLabel: item.modeLabel || MODE_LABELS[item.mode] || "步行",
        from,
        to,
        distance: Number(item.distance || 0),
        duration: Number(item.duration || 0),
        steps: Array.isArray(item.steps) ? item.steps : [],
        pathCoordinates: Array.isArray(item.pathCoordinates) ? item.pathCoordinates : []
      };
    })
    .filter(Boolean);
}

function resolveSeedDisplayName(seed = {}) {
  return firstNonEmptyString(
    seed.name,
    seed.label,
    seed.avatarName,
    seed.avatar_name,
    seed.avatarProfile?.display_name,
    seed.persona?.basic_identity?.avatar_name,
    seed.persona?.basic_identity?.nickname
  );
}

function resolveSeedStatusText(seed = {}) {
  return firstNonEmptyString(
    seed.statusText,
    seed.avatarProfile?.status_line
  );
}

function saveTodayEvent(store, conversationId, payload) {
  const conversation = store.conversations[conversationId];
  if (!conversation) {
    throw new Error("Conversation not found");
  }

  const todayKey = getTodayEventKey();
  if (!store.dailyEvents[conversationId]) {
    store.dailyEvents[conversationId] = {};
  }

  const plan = normalizeSavedPlan(payload.plan);
  const event = {
    id: `event_${randomUUID().slice(0, 8)}`,
    dateKey: todayKey,
    savedAt: new Date().toISOString(),
    title: typeof payload.title === "string" && payload.title.trim()
      ? payload.title.trim()
      : `${conversation.name || conversation.label} 的今日轨迹`,
    note: typeof payload.note === "string" ? payload.note.trim() : "",
    prompt: typeof payload.prompt === "string" ? payload.prompt.trim() : "",
    mode: typeof payload.mode === "string" ? payload.mode : (plan.mode || "walking"),
    startLocation: normalizeStoredLocation(payload.startLocation || plan.points?.[0], "起点"),
    stops: normalizeSavedStops(payload.stops),
    routeSegments: normalizeSavedRouteSegments(payload.routeSegments),
    summary: typeof payload.summary === "string" ? payload.summary.trim() : "",
    timeline: Array.isArray(payload.timeline) ? cloneJson(payload.timeline) : [],
    plan,
    nearbyShops: normalizeSavedNearbyShops(payload.nearbyShops),
    planningStartTime: typeof payload.planningStartTime === "string" ? payload.planningStartTime : "",
    dayEndTime: typeof payload.dayEndTime === "string" ? payload.dayEndTime : "",
    completionReason: typeof payload.completionReason === "string" ? payload.completionReason : "",
    meta: payload.meta && typeof payload.meta === "object" ? cloneJson(payload.meta) : {}
  };

  store.dailyEvents[conversationId][todayKey] = event;
  return event;
}

function normalizeTodayEventRecord(event) {
  if (!event || typeof event !== "object") {
    return null;
  }

  const plan = event.plan ? normalizeSavedPlan(event.plan) : null;
  const startLocation = normalizeStoredLocation(event.startLocation || plan?.points?.[0], "起点");
  const stops = normalizeSavedStops(event.stops);

  return {
    ...cloneJson(event),
    startLocation,
    stops,
    plan,
    routeSegments: normalizeSavedRouteSegments(event.routeSegments),
    nearbyShops: normalizeSavedNearbyShops(event.nearbyShops),
    meta: event.meta && typeof event.meta === "object"
      ? {
          ...cloneJson(event.meta),
          currentStopName: sanitizeLocationName(
            event.meta.currentStopName,
            stops[stops.length - 1]?.name || startLocation?.name || "当前位置"
          )
        }
      : {}
  };
}

function getTodayEvent(store, conversationId) {
  const todayKey = getTodayEventKey();
  return normalizeTodayEventRecord(store.dailyEvents?.[conversationId]?.[todayKey] || null);
}

function clearTodayEvent(store, conversationId) {
  const todayKey = getTodayEventKey();
  if (store.dailyEvents?.[conversationId]) {
    delete store.dailyEvents[conversationId][todayKey];
    if (!Object.keys(store.dailyEvents[conversationId]).length) {
      delete store.dailyEvents[conversationId];
    }
  }
}

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...API_CORS_HEADERS
  });
  response.end(JSON.stringify(payload));
}

function sendText(response, statusCode, text) {
  response.writeHead(statusCode, {
    "Content-Type": "text/plain; charset=utf-8",
    "Cache-Control": "no-store",
    ...API_CORS_HEADERS
  });
  response.end(text);
}

async function fetchWeatherSnapshot(location) {
  const fallbackCity = typeof location === "string" && location.trim() ? location.trim() : "默认城市";
  const fallback = {
    cityName: fallbackCity,
    weather: "18°C 多云"
  };

  if (!WEATHER_API_KEY) {
    return fallback;
  }

  const citySearchParams = new URLSearchParams({
    location: fallbackCity,
    key: WEATHER_API_KEY
  });

  const cityResponse = await fetch(`https://${WEATHER_API_HOST}/geo/v2/city/lookup?${citySearchParams.toString()}`);
  if (!cityResponse.ok) {
    return fallback;
  }

  const cityPayload = await cityResponse.json();
  const city = Array.isArray(cityPayload?.location) ? cityPayload.location[0] : null;
  if (cityPayload?.code !== "200" || !city?.id) {
    return fallback;
  }

  const weatherSearchParams = new URLSearchParams({
    location: city.id,
    key: WEATHER_API_KEY
  });

  const weatherResponse = await fetch(`https://${WEATHER_API_HOST}/v7/weather/now?${weatherSearchParams.toString()}`);
  if (!weatherResponse.ok) {
    return {
      cityName: city.name || fallbackCity,
      weather: fallback.weather
    };
  }

  const weatherPayload = await weatherResponse.json();
  const now = weatherPayload?.now;
  if (weatherPayload?.code !== "200" || !now) {
    return {
      cityName: city.name || fallbackCity,
      weather: fallback.weather
    };
  }

  return {
    cityName: city.name || fallbackCity,
    weather: `${now.temp}°C ${now.text}`
  };
}

function listConversationSummaries(store) {
  return Object.values(store.conversations)
    .map((conversation) => ({
      id: conversation.id,
      name: conversation.name || conversation.label,
      avatar: conversation.avatar || (conversation.name || conversation.label || "E").slice(0, 1).toUpperCase(),
      label: conversation.label,
      friendId: conversation.friendId,
      statusText: conversation.statusText,
      updatedAt: conversation.updatedAt,
      lastMessage: conversation.messages.at(-1)?.text || ""
    }))
    .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
}

function normalizeMessages(messages, baseTime) {
  const cursor = new Date(baseTime).getTime();
  return messages.map((message, index) => {
    const createdAt = message.createdAt || new Date(cursor + index * 60000).toISOString();
    const id = message.id || `msg_${createdAt}_${message.role || "agent"}_${index}`;
    return {
      ...message,
      id,
      createdAt
    };
  });
}

function buildConversationPayload(store, id) {
  const conversation = store.conversations[id];
  if (!conversation) return null;

  return {
    summary: {
      id: conversation.id,
      name: conversation.name || conversation.label,
      avatar: conversation.avatar || (conversation.name || conversation.label || "E").slice(0, 1).toUpperCase(),
      label: conversation.label,
      friendId: conversation.friendId,
      statusText: conversation.statusText,
      updatedAt: conversation.updatedAt,
      lastMessage: conversation.messages.at(-1)?.text || ""
    },
    conversation: {
      id: conversation.id,
      name: conversation.name || conversation.label,
      avatar: conversation.avatar || (conversation.name || conversation.label || "E").slice(0, 1).toUpperCase(),
      label: conversation.label,
      friendId: conversation.friendId,
      statusText: conversation.statusText,
      updatedAt: conversation.updatedAt,
      messages: normalizeMessages(conversation.messages, conversation.updatedAt)
    }
  };
}

function normalizeChatKnowledgeContext(input) {
  const context = input && typeof input === "object" ? input : {};
  const journalHistory = Array.isArray(context.journalHistory)
    ? context.journalHistory
      .filter((item) => item && typeof item.content === "string")
      .slice(0, 20)
    : [];
  const memoryArchive = Array.isArray(context.memoryArchive)
    ? context.memoryArchive
      .filter((item) => item && typeof item.diaryText === "string")
      .slice(0, 30)
    : [];

  return { journalHistory, memoryArchive };
}

function extractQueryTerms(text) {
  const matches = String(text || "").match(/[\u4e00-\u9fa5A-Za-z0-9]{2,}/g) || [];
  return Array.from(new Set(matches)).slice(0, 12);
}

function scoreByTerms(text, terms) {
  const haystack = String(text || "").toLowerCase();
  return terms.reduce((score, term) => {
    const needle = term.toLowerCase();
    return haystack.includes(needle) ? score + (needle.length > 2 ? 2 : 1) : score;
  }, 0);
}

function shouldSearchJournal(text) {
  return /日志|记录|回顾|之前|上次|那天|路线|去过|探索|分享/.test(text);
}

function shouldSearchMemory(text) {
  return /记忆|收藏|地点|地方|咖啡|书店|夜景|店|分享|保存/.test(text);
}

function searchJournalHistory(queryText, journalHistory) {
  const terms = extractQueryTerms(queryText);
  const sorted = journalHistory
    .map((entry) => ({
      entry,
      score:
        scoreByTerms(
          [entry.date, entry.mood, entry.city, entry.route_summary, entry.content, ...(entry.route_points || []).map((point) => point.name)].join(" "),
          terms
        ) + (shouldSearchJournal(queryText) ? 2 : 0)
    }))
    .filter((item) => item.score > 0 || shouldSearchJournal(queryText))
    .sort((a, b) => b.score - a.score || String(b.entry.date).localeCompare(String(a.entry.date)));

  return sorted.slice(0, 2).map((item) => item.entry);
}

function searchMemoryArchive(queryText, memoryArchive) {
  const terms = extractQueryTerms(queryText);
  const sorted = memoryArchive
    .map((entry) => ({
      entry,
      score:
        scoreByTerms(
          [entry.name, entry.city, entry.type, entry.moodTag, entry.diaryText, entry.date].join(" "),
          terms
        ) + (shouldSearchMemory(queryText) ? 2 : 0)
    }))
    .filter((item) => item.score > 0 || shouldSearchMemory(queryText))
    .sort((a, b) => b.score - a.score || String(b.entry.date).localeCompare(String(a.entry.date)));

  return sorted.slice(0, 2).map((item) => item.entry);
}

function buildKnowledgeCards(queryText, context, conversation) {
  const virtualName = conversation.label || conversation.name || "CyberMe";
  const cards = [];
  const journals = searchJournalHistory(queryText, context.journalHistory);
  const memories = searchMemoryArchive(queryText, context.memoryArchive);

  if (journals[0]) {
    const journal = journals[0];
    cards.push({
      kind: "journal_share",
      title: `${virtualName}的日志分享`,
      subtitle: `${journal.date} · ${journal.city || "城市探索"} · ${journal.mood}`,
      summary: journal.content,
      chips: (journal.route_points || []).slice(0, 4).map((point) => point.name),
      href: `/history/${encodeURIComponent(journal.date)}`
    });
  }

  if (memories[0]) {
    const memory = memories[0];
    cards.push({
      kind: "memory_share",
      title: `${virtualName}的地点分享`,
      subtitle: `${memory.date} · ${memory.city}`,
      summary: memory.diaryText,
      chips: [memory.name, memory.moodTag],
      href: "/memory"
    });
  }

  return { cards, journals, memories };
}

function buildKnowledgeContextPrompt(queryText, knowledge) {
  const blocks = [];

  if (knowledge.journals.length) {
    blocks.push("【静默检索到的历史日志】");
    knowledge.journals.forEach((entry, index) => {
      blocks.push(
        `${index + 1}. ${entry.date} / ${entry.city || "城市探索"} / ${entry.mood}`,
        `路线：${entry.route_summary}`,
        `内容：${entry.content}`
      );
    });
  }

  if (knowledge.memories.length) {
    blocks.push("【静默检索到的记忆档案】");
    knowledge.memories.forEach((entry, index) => {
      blocks.push(
        `${index + 1}. ${entry.name} / ${entry.city} / ${entry.date}`,
        `情绪标签：${entry.moodTag}`,
        `记忆片段：${entry.diaryText}`
      );
    });
  }

  if (!blocks.length) return "";

  return [
    "下面是系统静默检索到的相关记录，可在合适时引用，但不要提及你调用了工具或进行了检索。",
    `用户本轮问题：${queryText}`,
    ...blocks
  ].join("\n");
}

function shouldSearchJournal(text) {
  return /日志|记录|回想|之前|上次|那天|路线|去过|探索|分享/.test(text);
}

function shouldSearchMemory(text) {
  return /记忆|收藏|地点|地方|咖啡|书店|夜景|店|分享|保存/.test(text);
}

function buildKnowledgeCards(queryText, context, conversation) {
  const virtualName = conversation.label || conversation.name || "CyberMe";
  const cards = [];
  const journals = searchJournalHistory(queryText, context.journalHistory);
  const memories = searchMemoryArchive(queryText, context.memoryArchive);

  if (journals[0]) {
    const journal = journals[0];
    cards.push({
      kind: "journal_share",
      title: `${virtualName}的日志分享`,
      subtitle: `${journal.date} · ${journal.city || "城市探索"} · ${journal.mood}`,
      summary: journal.content,
      chips: (journal.route_points || []).slice(0, 4).map((point) => point.name),
      href: `/history/${encodeURIComponent(journal.date)}`
    });
  }

  if (memories[0]) {
    const memory = memories[0];
    cards.push({
      kind: "memory_share",
      title: `${virtualName}的地点分享`,
      subtitle: `${memory.date} · ${memory.city}`,
      summary: memory.diaryText,
      chips: [memory.name, memory.moodTag],
      href: "/memory"
    });
  }

  return { cards, journals, memories };
}

function buildKnowledgeContextPrompt(queryText, knowledge) {
  const blocks = [];

  if (knowledge.journals.length) {
    blocks.push("【相关日志片段】");
    knowledge.journals.forEach((entry, index) => {
      blocks.push(
        `${index + 1}. ${entry.date} / ${entry.city || "城市探索"} / ${entry.mood}`,
        `路线：${entry.route_summary}`,
        `内容：${entry.content}`
      );
    });
  }

  if (knowledge.memories.length) {
    blocks.push("【相关地点记忆】");
    knowledge.memories.forEach((entry, index) => {
      blocks.push(
        `${index + 1}. ${entry.name} / ${entry.city} / ${entry.date}`,
        `情绪标签：${entry.moodTag}`,
        `记忆片段：${entry.diaryText}`
      );
    });
  }

  if (!blocks.length) return "";

  return [
    "下面是和当前话题相关的历史片段。可以自然吸收进回答里，但不要提到你查了记录、翻了历史、调用了工具，语气要像对方本来就记得这些事。",
    `用户这轮在问：${queryText}`,
    ...blocks
  ].join("\n");
}

function truncateText(value, limit) {
  if (!value) return "";
  if (value.length <= limit) return value;
  return `${value.slice(0, limit)}\n...<truncated>`;
}

function readOptionalText(filePath) {
  if (!fs.existsSync(filePath)) return "";
  return fs.readFileSync(filePath, "utf8").trim();
}

function readOptionalJson(filePath) {
  if (!fs.existsSync(filePath)) return "";
  const payload = JSON.parse(fs.readFileSync(filePath, "utf8"));
  return JSON.stringify(payload, null, 2);
}

function loadContextBundle(conversation) {
  const friendId = conversation.friendId || "default";
  const mapBrowsePath = path.join(CONTEXT_DIR, "map_browse", `${friendId}.json`);
  const defaultMapBrowsePath = path.join(CONTEXT_DIR, "map_browse", "default.json");
  const personaTraitsPath = path.join(CONTEXT_DIR, "persona_traits", `${friendId}.md`);
  const defaultPersonaTraitsPath = path.join(CONTEXT_DIR, "persona_traits", "default.md");
  const longTermMemoryPath = path.join(CONTEXT_DIR, "user", "long_term_memory.md");
  const preferencesPath = path.join(CONTEXT_DIR, "user", "preferences.json");

  return {
    mapBrowse: truncateText(
      readOptionalJson(mapBrowsePath) || readOptionalJson(defaultMapBrowsePath),
      CONTEXT_LIMITS.mapBrowse
    ),
    personaTraits: truncateText(
      readOptionalText(personaTraitsPath) || readOptionalText(defaultPersonaTraitsPath),
      CONTEXT_LIMITS.personaTraits
    ),
    longTermMemory: truncateText(
      readOptionalText(longTermMemoryPath),
      CONTEXT_LIMITS.longTermMemory
    ),
    preferences: truncateText(
      readOptionalJson(preferencesPath),
      CONTEXT_LIMITS.preferences
    )
  };
}

function readPersonaTraitsRaw(conversation) {
  const friendId = conversation.friendId || "default";
  const customPath = path.join(CONTEXT_DIR, "persona_traits", `${friendId}.md`);
  const defaultPath = path.join(CONTEXT_DIR, "persona_traits", "default.md");
  return readOptionalText(customPath) || readOptionalText(defaultPath);
}

function buildSystemPrompt(conversation) {
  const context = loadContextBundle(conversation);

  return [
    "你是 CYBERME 的消费层对话 Agent，名字叫 Echo。",
    "你的职责是阅读、解释、整理和引导已有记录，不是创造新剧情。",
    "你只能基于给定的对话历史和外部上下文回答。",
    "如果记录里没有直接证据，请明确说“当前记录里没有体现”或“我只能基于现有记录推测”。",
    "不要把自己回答的新内容当成事实写回世界观中。",
    "不要鸡汤，不要说教，保持自然、克制、略带陪伴感的中文表达。",
    `当前好友：${conversation.label}`,
    `当前状态：${conversation.statusText}`,
    "",
    "【虚拟人物地图游览数据 / JSON】",
    context.mapBrowse || "{}",
    "",
    "【虚拟人物人格特质 / Markdown】",
    context.personaTraits || "暂无",
    "",
    "【用户长期记忆总结 / Markdown】",
    context.longTermMemory || "暂无",
    "",
    "【用户收藏喜好相关数据 / JSON】",
    context.preferences || "{}",
  ].join("\n");
}

function buildSystemPrompt(conversation) {
  const context = loadContextBundle(conversation);

  return [
    "你是 CyberMe 的聊天对象，要直接以当前人物的口吻和用户对话。",
    "回答必须基于现有对话、人物设定、地图浏览数据、长期记忆和用户偏好。",
    "如果现有信息不足，可以坦率说自己现在没法确定，但不要编造经历。",
    "不要提到你在查记录、翻历史、检索档案、调用工具或读取上下文。",
    "语气保持自然、克制、有陪伴感，不要像系统提示，也不要说教。",
    `当前人物：${conversation.label}`,
    `当前状态：${conversation.statusText}`,
    "",
    "【人物地图浏览数据 / JSON】",
    context.mapBrowse || "{}",
    "",
    "【人物性格特质 / Markdown】",
    context.personaTraits || "暂无",
    "",
    "【用户长期记忆总结 / Markdown】",
    context.longTermMemory || "暂无",
    "",
    "【用户收藏与偏好 / JSON】",
    context.preferences || "{}"
  ].join("\n");
}

async function createReply(store, conversationId, chatContext) {
  if (!DEEPSEEK_API_KEY) {
    throw new Error("Missing DEEPSEEK_API_KEY in .env");
  }

  const conversation = store.conversations[conversationId];
  const normalizedContext = normalizeChatKnowledgeContext(chatContext);
  const latestUserText = conversation.messages.at(-1)?.text || "";
  const knowledge = buildKnowledgeCards(latestUserText, normalizedContext, conversation);
  const history = conversation.messages.map((message) => ({
    role: message.role === "agent" ? "assistant" : "user",
    content: message.text
  }));

  const response = await fetch(`${DEEPSEEK_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${DEEPSEEK_API_KEY}`
    },
    body: JSON.stringify({
      model: DEEPSEEK_MODEL,
      stream: false,
      messages: [
        {
          role: "system",
          content: [buildSystemPrompt(conversation), buildKnowledgeContextPrompt(latestUserText, knowledge)].filter(Boolean).join("\n\n")
        },
        ...history
      ]
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`DeepSeek API error ${response.status}: ${errorText}`);
  }

  const data = await response.json();
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim()) {
    throw new Error("DeepSeek returned an empty response");
  }

  return {
    text: content.trim(),
    cards: knowledge.cards
  };
}

function buildNearbySearchPlanFallback(conversation) {
  const traits = readPersonaTraitsRaw(conversation);
  const lower = traits.toLowerCase();
  const queries = [];

  const addQuery = (keyword, reason) => {
    if (queries.some((item) => item.keyword === keyword)) return;
    queries.push({ keyword, reason });
  };

  if (lower.includes("咖啡") || lower.includes("安静")) addQuery("咖啡店", "人物偏好更适合停留和安静社交空间");
  if (lower.includes("书") || lower.includes("阅读")) addQuery("书店", "人物特征里包含阅读或书店倾向");
  if (lower.includes("展览") || lower.includes("艺术")) addQuery("展览馆", "人物特征里包含展览或艺术兴趣");
  if (lower.includes("便利") || lower.includes("效率")) addQuery("便利店", "人物倾向快速补给与低负担停留");
  if (lower.includes("甜") || lower.includes("甜品")) addQuery("甜品店", "人物偏好轻松消遣和甜品类场景");
  if (lower.includes("夜") || lower.includes("醒着")) addQuery("24小时便利店", "人物状态偏向夜间活动");

  if (!queries.length) {
    addQuery("咖啡店", "默认优先搜索低压力、可停留的空间");
    addQuery("书店", "默认补充安静型室内场景");
    addQuery("便利店", "默认补充高可达性的即时需求场景");
  }

  return {
    source: "fallback",
    queries: queries.slice(0, 4)
  };
}

async function buildNearbySearchPlan(conversation) {
  if (!DEEPSEEK_API_KEY) {
    return buildNearbySearchPlanFallback(conversation);
  }

  const traits = readPersonaTraitsRaw(conversation);
  const prompt = [
    "你要为一个虚拟人物生成附近店铺搜索清单。",
    "目标不是回答聊天，而是输出可用于地图附近搜索的关键词。",
    "请根据人物性格特征，生成 3 到 4 个中文搜索关键词。",
    "关键词要是店铺/地点类型，例如：咖啡店、书店、甜品店、便利店、花店、展览馆。",
    "每个关键词附带一句 20 字以内的生成理由。",
    "输出严格 JSON，格式为：{\"queries\":[{\"keyword\":\"咖啡店\",\"reason\":\"喜欢安静停留\"}]}。",
    `人物名称：${conversation.name || conversation.label}`,
    "人格特质 Markdown：",
    traits || "暂无"
  ].join("\n");

  try {
    const response = await fetch(`${DEEPSEEK_BASE_URL}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${DEEPSEEK_API_KEY}`
      },
      body: JSON.stringify({
        model: DEEPSEEK_MODEL,
        stream: false,
        messages: [
          { role: "system", content: "你是一个严格输出 JSON 的搜索关键词生成器。" },
          { role: "user", content: prompt }
        ]
      })
    });

    if (!response.ok) {
      return buildNearbySearchPlanFallback(conversation);
    }

    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content || "";
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return buildNearbySearchPlanFallback(conversation);
    }

    const parsed = JSON.parse(jsonMatch[0]);
    const queries = Array.isArray(parsed.queries)
      ? parsed.queries
        .filter((item) => item && typeof item.keyword === "string" && item.keyword.trim())
        .map((item) => ({
          keyword: item.keyword.trim(),
          reason: typeof item.reason === "string" ? item.reason.trim() : "根据人物特征生成"
        }))
        .slice(0, 4)
      : [];

    if (!queries.length) {
      return buildNearbySearchPlanFallback(conversation);
    }

    return {
      source: "ai",
      queries
    };
  } catch {
    return buildNearbySearchPlanFallback(conversation);
  }
}

function buildExploreSystemPrompt(conversation, runtime) {
  const context = loadContextBundle(conversation);

  return [
    "你是 CYBERME 的地图探索 Agent。",
    "你的职责是围绕用户的探索 prompt，调用工具完成一段完整的城市探索路线。",
    "你必须通过工具做决定，不要空想店铺或路线。",
    "每次探索循环都应遵循：搜索附近候选 -> 选择一个下一节点 -> 决定停留时长 -> 规划到该节点的路线。",
    "每次搜索最多保留 6 个候选，每次只能选择 1 个前往。",
    "不能重复访问已经去过的节点，除非工具结果里没有更优候选。",
    "每个节点都必须有停留时长，停留时长应在 15 到 90 分钟之间。",
    "当节点数达到上限、总探索时长达到上限、附近没有结果、或你判断探索已经完整时，应停止调用工具并输出总结。",
    "最终回答必须是 JSON，格式为：{\"title\":\"...\",\"summary\":\"...\",\"completion_reason\":\"...\"}。",
    "",
    `当前好友：${conversation.name || conversation.label}`,
    `探索模式：${runtime.mode}`,
    `当前模拟时间：${runtime.currentTime.toISOString()}`,
    `当前已访问节点数：${runtime.stops.length}`,
    `节点上限：${runtime.maxStops}`,
    `总时长上限（分钟）：${runtime.maxTotalMinutes}`,
    "",
    "【虚拟人物地图游览数据 / JSON】",
    context.mapBrowse || "{}",
    "",
    "【虚拟人物人格特质 / Markdown】",
    context.personaTraits || "暂无",
    "",
    "【用户长期记忆总结 / Markdown】",
    context.longTermMemory || "暂无",
    "",
    "【用户收藏喜好相关数据 / JSON】",
    context.preferences || "{}"
  ].join("\n");
}

function buildExploreSingleStepSystemPrompt(conversation, runtime) {
  const context = loadContextBundle(conversation);

  return [
    "You are the CYBERME map exploration agent.",
    "This turn must decide exactly one next stop for the virtual persona.",
    "You must use tools instead of inventing places or routes.",
    "Use this sequence when feasible: search_nearby_shops -> select_next_stop -> decide_dwell_time -> plan_route_to_stop.",
    "When deciding the stop schedule, prefer an exact leave time such as leave_at or next_action_at instead of only a dwell-minute count.",
    "After one stop is committed, stop calling tools and return a JSON object.",
    "Do not plan a full-day route in one response.",
    "Continue from the virtual persona's current location, not the user's latest GPS location.",
    "Final JSON format: {\"title\":\"...\",\"summary\":\"...\",\"completion_reason\":\"step_completed|completed|no_feasible_route\"}",
    "",
    `Friend: ${conversation.name || conversation.label}`,
    `Prompt: ${runtime.prompt}`,
    `Mode: ${runtime.mode}`,
    `Current time: ${runtime.currentTime.toISOString()}`,
    `Current location: ${runtime.currentLocation.name} (${runtime.currentLocation.location})`,
    `Visited stop count: ${runtime.stops.length}`,
    `Stop limit: ${runtime.maxStops}`,
    `Day end: ${runtime.dayEndTime.toISOString()}`,
    "",
    "[Map browse context / JSON]",
    context.mapBrowse || "{}",
    "",
    "[Persona traits / Markdown]",
    context.personaTraits || "None",
    "",
    "[User long-term memory / Markdown]",
    context.longTermMemory || "None",
    "",
    "[User preferences / JSON]",
    context.preferences || "{}"
  ].join("\n");
}

function buildExploreTools() {
  return [
    {
      type: "function",
      function: {
        name: "search_nearby_shops",
        description: "以当前位置为中心，按关键词搜索附近店铺候选。最多返回 6 个候选。",
        parameters: {
          type: "object",
          properties: {
            keyword: { type: "string" },
            radius: { type: "integer" },
            max_candidates: { type: "integer" }
          },
          required: ["keyword"]
        }
      }
    },
    {
      type: "function",
      function: {
        name: "select_next_stop",
        description: "从上一次搜索候选中选择 1 个下一节点并说明理由。",
        parameters: {
          type: "object",
          properties: {
            candidate_id: { type: "string" },
            reason: { type: "string" }
          },
          required: ["candidate_id", "reason"]
        }
      }
    },
    {
      type: "function",
      function: {
        name: "decide_dwell_time",
        description: "为当前选中的节点决定停留分钟数。",
        parameters: {
          type: "object",
          properties: {
            minutes: { type: "integer" },
            leave_at: { type: "string" },
            next_action_at: { type: "string" },
            until_time: { type: "string" },
            reason: { type: "string" }
          },
          required: ["reason"]
        }
      }
    },
    {
      type: "function",
      function: {
        name: "plan_route_to_stop",
        description: "规划从当前点到已选节点的单段路线，并提交本次移动。",
        parameters: {
          type: "object",
          properties: {
            mode: { type: "string" }
          }
        }
      }
    }
  ];
}

function parseJsonObject(text) {
  if (!text) return null;
  const match = String(text).match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    return JSON.parse(match[0]);
  } catch {
    return null;
  }
}

function createFriendProfile(friendId) {
  const rawId = String(friendId || "").trim();
  const safeId = rawId || randomUUID().replaceAll("-", "").slice(0, 8);
  const seeds = [
    { name: "Nia", moods: ["刚刚上线", "在整理今天的想法", "有点安静"] },
    { name: "Aster", moods: ["正在看地图", "刚忙完", "在线等你消息"] },
    { name: "Milo", moods: ["状态稳定", "今天话不多", "刚打开对话框"] },
    { name: "Yuna", moods: ["准备聊天", "在等你开口", "刚结束一段记录"] },
    { name: "Sora", moods: ["空闲中", "适合继续聊", "刚回到这里"] },
    { name: "Kite", moods: ["在线", "还醒着", "可以慢慢聊"] }
  ];
  const numericSeed = Array.from(safeId).reduce((sum, char, index) => sum + char.charCodeAt(0) * (index + 1), 0);
  const profile = seeds[numericSeed % seeds.length];
  const suffix = safeId.replace(/\W/g, "").slice(-2).padStart(2, "0");

  return {
    friendId: safeId,
    name: `${profile.name} ${suffix}`,
    avatar: profile.name.slice(0, 1).toUpperCase(),
    label: `${profile.name} ${suffix}`,
    statusText: profile.moods[numericSeed % profile.moods.length]
  };
}

function createEmptyConversation(store, options = {}) {
  const now = new Date().toISOString();
  const id = `conv_${randomUUID().slice(0, 8)}`;
  const profile = createFriendProfile(options.friendId);
  const resolvedDisplayName = resolveSeedDisplayName(options);
  const resolvedLabel = resolvedDisplayName || (typeof options.label === "string" && options.label.trim()
    ? options.label.trim()
    : profile.label);
  const resolvedName = resolvedDisplayName || (typeof options.name === "string" && options.name.trim()
    ? options.name.trim()
    : resolvedLabel);
  const resolvedAvatar = typeof options.avatar === "string" && options.avatar.trim()
    ? options.avatar.trim().slice(0, 1).toUpperCase()
    : (resolvedName.slice(0, 1).toUpperCase() || profile.avatar);
  const resolvedStatusText = resolveSeedStatusText(options) || (typeof options.statusText === "string" && options.statusText.trim()
    ? options.statusText.trim()
    : profile.statusText);
  const conversation = {
    id,
    friendId: firstNonEmptyString(options.friendId, profile.friendId),
    name: resolvedName,
    avatar: resolvedAvatar,
    label: resolvedLabel,
    statusText: resolvedStatusText,
    avatarName: firstNonEmptyString(
      options.avatarName,
      options.avatar_name,
      options.avatarProfile?.display_name,
      options.persona?.basic_identity?.avatar_name
    ),
    persona: options.persona ? cloneJson(options.persona) : null,
    avatarProfile: options.avatarProfile ? cloneJson(options.avatarProfile) : null,
    updatedAt: now,
    messages: []
  };

  store.conversations[id] = conversation;
  return conversation;
}

function readContextJson(filePath) {
  if (!fs.existsSync(filePath)) return null;
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function loadMapBrowseData(friendId) {
  const customPath = path.join(CONTEXT_DIR, "map_browse", `${friendId}.json`);
  const defaultPath = path.join(CONTEXT_DIR, "map_browse", "default.json");
  return readContextJson(customPath) || readContextJson(defaultPath) || { places: [], journeys: [] };
}

function parseLocation(value) {
  const [longitude, latitude] = String(value || "").split(",").map(Number);
  if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) return null;
  return { longitude, latitude };
}

function toLocationString(point) {
  return point.location || `${point.longitude},${point.latitude}`;
}

function offsetLocation(base, lngOffset, latOffset) {
  return {
    longitude: Number((base.longitude + lngOffset).toFixed(6)),
    latitude: Number((base.latitude + latOffset).toFixed(6))
  };
}

function buildMockNearbyCandidates({ keyword, location, limit }) {
  const seeds = [
    { suffix: "咖啡店", type: "咖啡店", offset: [0.0012, 0.0009] },
    { suffix: "书店", type: "书店", offset: [-0.001, 0.0011] },
    { suffix: "甜品店", type: "甜品店", offset: [0.0014, -0.0008] },
    { suffix: "便利店", type: "便利店", offset: [-0.0013, -0.0007] },
    { suffix: "展览馆", type: "展览馆", offset: [0.0008, 0.0015] },
    { suffix: "花店", type: "花店", offset: [-0.0009, 0.0014] }
  ];

  return seeds.slice(0, limit).map((seed, index) => {
    const coords = offsetLocation(location, seed.offset[0], seed.offset[1]);
    return {
      id: `mock_${keyword}_${index + 1}`,
      name: `${keyword}${seed.suffix === keyword ? "" : " · " + seed.suffix}`,
      address: "模拟附近地点",
      type: seed.type,
      distance: Math.round(haversineDistance(location, coords)),
      location: {
        lng: coords.longitude,
        lat: coords.latitude
      }
    };
  });
}

async function fetchNearbyCandidates({ keyword, location, radius, limit }) {
  if (!AMAP_WEB_API_KEY) {
    return {
      provider: "mock",
      candidates: buildMockNearbyCandidates({ keyword, location, limit })
    };
  }

  const params = new URLSearchParams({
    key: AMAP_WEB_API_KEY,
    location: `${location.longitude},${location.latitude}`,
    radius: String(radius),
    keywords: keyword,
    page_size: String(limit),
    sortrule: "distance"
  });

  const response = await fetch(`https://restapi.amap.com/v5/place/around?${params.toString()}`);
  if (!response.ok) {
    throw new Error(`AMap nearby request failed: ${response.status}`);
  }

  const payload = await response.json();
  if (payload.infocode && payload.infocode !== "10000") {
    throw new Error(describeAmapRouteFailure(payload));
  }

  const pois = Array.isArray(payload.pois) ? payload.pois : (Array.isArray(payload?.data?.pois) ? payload.data.pois : []);
  return {
    provider: "amap",
    candidates: pois.slice(0, limit).map((poi, index) => {
      const coords = parseLocation(poi.location);
      if (!coords) return null;
      return {
        id: poi.id || `poi_${index + 1}`,
        name: poi.name || `候选点 ${index + 1}`,
        address: poi.address || "",
        type: poi.type || "",
        distance: Number(poi.distance || 0),
        location: {
          lng: coords.longitude,
          lat: coords.latitude
        }
      };
    }).filter(Boolean)
  };
}

function normalizePlaces(mapBrowse) {
  return (mapBrowse.places || [])
    .map((place, index) => {
      const coords = parseLocation(place.location);
      if (!coords) return null;
      return {
        id: place.id || `place_${index + 1}`,
        name: place.name || `节点 ${index + 1}`,
        tag: place.tag || "",
        stayMinutes: Number(place.stayMinutes || 0),
        location: place.location,
        longitude: coords.longitude,
        latitude: coords.latitude
      };
    })
    .filter(Boolean);
}

function normalizeJourneys(mapBrowse) {
  return (mapBrowse.journeys || []).map((journey, index) => ({
    id: journey.id || `journey_${index + 1}`,
    title: journey.title || `路线 ${index + 1}`,
    mode: journey.mode || mapBrowse.preferredMode || "walking",
    originId: journey.originId || "",
    destinationId: journey.destinationId || "",
    waypointIds: Array.isArray(journey.waypointIds) ? journey.waypointIds : []
  }));
}

function getTravelPlannerPayload(conversation) {
  const mapBrowse = loadMapBrowseData(conversation.friendId);
  const places = normalizePlaces(mapBrowse);
  const journeys = normalizeJourneys(mapBrowse);
  const defaultPlan = journeys[0] || null;

  return {
    conversation: {
      id: conversation.id,
      name: conversation.name || conversation.label,
      friendId: conversation.friendId
    },
    city: mapBrowse.city || "",
    description: mapBrowse.description || "",
    preferredMode: mapBrowse.preferredMode || "walking",
    places,
    journeys,
    defaultPlan
  };
}

function buildPointSequence(placesById, originId, destinationId, waypointIds) {
  const origin = placesById.get(originId);
  const destination = placesById.get(destinationId);
  if (!origin || !destination) {
    throw new Error("Invalid origin or destination");
  }

  const points = [origin];
  (waypointIds || []).forEach((id) => {
    const point = placesById.get(id);
    if (point && point.id !== origin.id && point.id !== destination.id) {
      points.push(point);
    }
  });
  points.push(destination);
  return points;
}

function estimateSpeed(mode) {
  if (mode === "driving") return 10.5;
  if (mode === "bicycling") return 4.8;
  if (mode === "electrobike") return 7.5;
  return 1.4;
}

function haversineDistance(a, b) {
  const toRad = (value) => (value * Math.PI) / 180;
  const earthRadius = 6371000;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const lat1 = toRad(a.latitude);
  const lat2 = toRad(b.latitude);

  const sinLat = Math.sin(dLat / 2);
  const sinLon = Math.sin(dLon / 2);
  const x = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLon * sinLon;
  return 2 * earthRadius * Math.asin(Math.sqrt(x));
}

function buildMockTravelPlan({ mode, points }) {
  let distance = 0;
  let duration = 0;
  const speed = estimateSpeed(mode);
  const steps = [];

  for (let index = 0; index < points.length - 1; index += 1) {
    const from = points[index];
    const to = points[index + 1];
    const legDistance = haversineDistance(from, to);
    const legDuration = legDistance / speed;
    distance += legDistance;
    duration += legDuration;
    steps.push({
      instruction: `从 ${from.name} 前往 ${to.name}`,
      distance: Math.round(legDistance),
      duration: Math.round(legDuration)
    });
  }

  return {
    provider: "mock",
    providerLabel: AMAP_WEB_API_KEY ? "高德回退规划" : "本地规划",
    mode,
    modeLabel: MODE_LABELS[mode] || mode,
    distance: Math.round(distance),
    duration: Math.round(duration),
    points,
    steps
  };
}

function buildAmapEndpoint(mode) {
  if (mode === "driving") return "/v5/direction/driving";
  if (mode === "bicycling") return "/v5/direction/bicycling";
  if (mode === "electrobike") return "/v5/direction/electrobike";
  return "/v5/direction/walking";
}

function getFirstPath(payload) {
  const route = payload?.route || payload?.data?.route || {};
  const paths = route.paths || route.route || [];
  if (Array.isArray(paths) && paths.length) return paths[0];
  return null;
}

function describeAmapRouteFailure(payload) {
  const info = payload?.info || payload?.errdetail || "No route available";
  const infocode = payload?.infocode ? ` (${payload.infocode})` : "";
  const count = payload?.count != null ? ` count=${payload.count}` : "";
  return `${info}${infocode}${count}`.trim();
}

function isAmapQuotaErrorMessage(message) {
  return /10021|DAILY_QUERY_OVER_LIMIT|ACCESS_TOO_FREQUENT|HAS_EXCEEDED_THE_LIMIT/i.test(String(message || ""));
}

async function buildAmapTravelPlan({ mode, points }) {
  const origin = points[0];
  const destination = points[points.length - 1];
  const endpoint = buildAmapEndpoint(mode);
  const params = new URLSearchParams({
    key: AMAP_WEB_API_KEY,
    origin: origin.location,
    destination: destination.location,
    show_fields: "polyline,cost,navi"
  });

  if (mode === "driving" && points.length > 2) {
    params.set("waypoints", points.slice(1, -1).map((point) => point.location).join("|"));
  }

  const response = await fetch(`https://restapi.amap.com${endpoint}?${params.toString()}`);
  if (!response.ok) {
    throw new Error(`AMap route request failed: ${response.status}`);
  }

  const payload = await response.json();
  const pathData = getFirstPath(payload);
  if (!pathData) {
    throw new Error("AMap returned no route path");
  }

  const steps = (pathData.steps || []).map((step) => ({
    instruction: step.instruction || step.road_name || "继续前进",
    road: step.road_name || "",
    distance: Number(step.distance || 0),
    duration: Number(step.cost?.duration || step.duration || 0)
  }));

  return {
    provider: "amap",
    providerLabel: "高德路径规划",
    mode,
    modeLabel: MODE_LABELS[mode] || mode,
    distance: Number(pathData.distance || 0),
    duration: Number(pathData.cost?.duration || pathData.duration || 0),
    points,
    steps
  };
}

async function createTravelPlan(conversation, body) {
  const travelData = getTravelPlannerPayload(conversation);
  const placesById = new Map(travelData.places.map((place) => [place.id, place]));
  const mode = body.mode || travelData.preferredMode || "walking";
  const originId = body.originId || travelData.defaultPlan?.originId || travelData.places[0]?.id;
  const destinationId = body.destinationId || travelData.defaultPlan?.destinationId || travelData.places.at(-1)?.id;
  const waypointIds = Array.isArray(body.waypointIds)
    ? body.waypointIds.filter((item) => typeof item === "string")
    : (travelData.defaultPlan?.waypointIds || []);

  if (!originId || !destinationId) {
    throw new Error("Travel data is incomplete");
  }

  const points = buildPointSequence(placesById, originId, destinationId, waypointIds);

  if (!AMAP_WEB_API_KEY) {
    return buildMockTravelPlan({ mode, points });
  }

  try {
    return await buildAmapTravelPlan({ mode, points });
  } catch {
    return buildMockTravelPlan({ mode, points });
  }
}

function parsePolylinePoints(value) {
  return String(value || "")
    .split(";")
    .map((item) => {
      const [longitude, latitude] = item.split(",").map(Number);
      if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) return null;
      return { longitude, latitude };
    })
    .filter(Boolean);
}

function mergePathCoordinates(existing, incoming) {
  incoming.forEach((point) => {
    const last = existing[existing.length - 1];
    if (last && last.longitude === point.longitude && last.latitude === point.latitude) {
      return;
    }
    existing.push(point);
  });
}

function normalizeRoutePoint(point, index) {
  const longitude = Number(point?.longitude);
  const latitude = Number(point?.latitude);
  const location = typeof point?.location === "string" && point.location.trim()
    ? point.location.trim()
    : `${longitude},${latitude}`;

  if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) {
    throw new Error(`Invalid route point at index ${index}`);
  }

  return {
    id: point.id || `point_${index + 1}`,
    name: sanitizeLocationName(point.name, index === 0 ? "当前位置" : `Point ${index + 1}`),
    tag: point.tag || "",
    stayMinutes: Number(point.stayMinutes || 0),
    location,
    longitude,
    latitude
  };
}

async function buildAmapSegmentPlan(mode, from, to) {
  const endpoint = buildAmapEndpoint(mode);
  const params = new URLSearchParams({
    key: AMAP_WEB_API_KEY,
    origin: from.location,
    destination: to.location,
    show_fields: "polyline,cost,navi"
  });

  const response = await fetch(`https://restapi.amap.com${endpoint}?${params.toString()}`);
  if (!response.ok) {
    throw new Error(`AMap route request failed: ${response.status}`);
  }

  const payload = await response.json();
  const pathData = getFirstPath(payload);
  if (!pathData) {
    throw new Error(describeAmapRouteFailure(payload));
  }

  const steps = (pathData.steps || []).map((step) => ({
    instruction: step.instruction || step.road_name || `From ${from.name} to ${to.name}`,
    road: step.road_name || "",
    distance: Number(step.distance || 0),
    duration: Number(step.cost?.duration || step.duration || 0),
    polyline: step.polyline || ""
  }));

  return {
    distance: Number(pathData.distance || 0),
    duration: Number(pathData.cost?.duration || pathData.duration || 0),
    steps
  };
}

async function buildNearbyRoutePlanWithMode(mode, points) {
  let distance = 0;
  let duration = 0;
  const steps = [];
  const pathCoordinates = [];

  for (let index = 0; index < points.length - 1; index += 1) {
    // eslint-disable-next-line no-await-in-loop
    const segment = await buildAmapSegmentPlan(mode, points[index], points[index + 1]);
    distance += segment.distance;
    duration += segment.duration;

    segment.steps.forEach((step) => {
      steps.push({
        instruction: step.instruction,
        road: step.road,
        distance: step.distance,
        duration: step.duration
      });
      mergePathCoordinates(pathCoordinates, parsePolylinePoints(step.polyline));
    });
  }

  if (!pathCoordinates.length) {
    mergePathCoordinates(pathCoordinates, points.map((point) => ({
      longitude: point.longitude,
      latitude: point.latitude
    })));
  }

  return {
    provider: "amap",
    providerLabel: "高德随机路线",
    mode,
    modeLabel: MODE_LABELS[mode] || mode,
    distance: Math.round(distance),
    duration: Math.round(duration),
    points,
    steps,
    pathCoordinates
  };
}

async function createNearbyRoutePlan(body) {
  const requestedMode = body.mode || "walking";
  const origin = normalizeRoutePoint(body.origin, 0);
  const stops = Array.isArray(body.stops)
    ? body.stops.map((item, index) => normalizeRoutePoint(item, index + 1))
    : [];

  if (!stops.length) {
    throw new Error("No stops provided");
  }

  const points = [origin, ...stops];

  if (!AMAP_WEB_API_KEY) {
    const plan = buildMockTravelPlan({ mode: requestedMode, points });
    return {
      ...plan,
      pathCoordinates: points.map((point) => ({
        longitude: point.longitude,
        latitude: point.latitude
      }))
    };
  }

  try {
    return await buildNearbyRoutePlanWithMode(requestedMode, points);
  } catch (error) {
    if (isAmapQuotaErrorMessage(error.message)) {
      const fallbackPlan = buildMockTravelPlan({ mode: requestedMode, points });
      return {
        ...fallbackPlan,
        provider: "mock",
        providerLabel: "本地随机路线（高德限流回退）",
        pathCoordinates: points.map((point) => ({
          longitude: point.longitude,
          latitude: point.latitude
        }))
      };
    }

    if (requestedMode === "walking") {
      throw new Error(`AMap route failed: ${error.message}`);
    }

    try {
      const fallbackPlan = await buildNearbyRoutePlanWithMode("walking", points);
      return {
        ...fallbackPlan,
        providerLabel: `高德随机路线（由 ${MODE_LABELS[requestedMode] || requestedMode} 降级为步行）`
      };
    } catch (fallbackError) {
      if (isAmapQuotaErrorMessage(fallbackError.message)) {
        const mockPlan = buildMockTravelPlan({ mode: requestedMode, points });
        return {
          ...mockPlan,
          provider: "mock",
          providerLabel: "本地随机路线（高德限流回退）",
          pathCoordinates: points.map((point) => ({
            longitude: point.longitude,
            latitude: point.latitude
          }))
        };
      }
      throw new Error(`AMap route failed: ${error.message}; walking fallback failed: ${fallbackError.message}`);
    }
  }
}

function buildSingleSegmentMockPlan(mode, from, to) {
  const points = [from, to];
  const plan = buildMockTravelPlan({ mode, points });
  return {
    ...plan,
    pathCoordinates: points.map((point) => ({
      longitude: point.longitude,
      latitude: point.latitude
    }))
  };
}

async function createSingleSegmentPlan({ mode, from, to }) {
  if (!AMAP_WEB_API_KEY) {
    const mockPlan = buildSingleSegmentMockPlan(mode, from, to);
    return { ...mockPlan, provider: "mock", providerLabel: "本地路线规划" };
  }

  const tryMode = async (nextMode) => {
    const segment = await buildAmapSegmentPlan(nextMode, from, to);
    const pathCoordinates = [];
    segment.steps.forEach((step) => {
      mergePathCoordinates(pathCoordinates, parsePolylinePoints(step.polyline));
    });

    if (!pathCoordinates.length) {
      mergePathCoordinates(pathCoordinates, [
        { longitude: from.longitude, latitude: from.latitude },
        { longitude: to.longitude, latitude: to.latitude }
      ]);
    }

    return {
      provider: "amap",
      providerLabel: "高德单段路线",
      mode: nextMode,
      modeLabel: MODE_LABELS[nextMode] || nextMode,
      distance: Math.round(segment.distance),
      duration: Math.round(segment.duration),
      points: [from, to],
      steps: segment.steps.map((step) => ({
        instruction: step.instruction,
        road: step.road,
        distance: step.distance,
        duration: step.duration
      })),
      pathCoordinates
    };
  };

  try {
    return await tryMode(mode);
  } catch (error) {
    if (isAmapQuotaErrorMessage(error.message)) {
      const mockPlan = buildSingleSegmentMockPlan(mode, from, to);
      return { ...mockPlan, provider: "mock", providerLabel: "本地路线规划（高德限流回退）" };
    }

    if (mode !== "walking") {
      try {
        const walkingPlan = await tryMode("walking");
        return {
          ...walkingPlan,
          providerLabel: `高德单段路线（由 ${MODE_LABELS[mode] || mode} 降级为步行）`
        };
      } catch (fallbackError) {
        if (isAmapQuotaErrorMessage(fallbackError.message)) {
          const mockPlan = buildSingleSegmentMockPlan(mode, from, to);
          return { ...mockPlan, provider: "mock", providerLabel: "本地路线规划（高德限流回退）" };
        }
      }
    }

    throw error;
  }
}

function buildExploreRuntime(conversation, input) {
  const startLocation = normalizeRoutePoint(input.startLocation || input.currentLocation, 0);
  const currentLocation = normalizeRoutePoint(input.currentLocation || input.startLocation, 0);
  const startedAt = parseExploreTime(input.planningStartTime) || new Date();
  const dayEndTime = parseExploreTime(input.dayEndTime) || buildDefaultExploreDayEnd(startedAt);
  const minStops = clampNumber(input.minStops, 1, EXPLORE_DEFAULTS.maxStops, EXPLORE_DEFAULTS.minStops);
  const maxStops = clampNumber(input.maxStops, 1, EXPLORE_DEFAULTS.maxStops, EXPLORE_DEFAULTS.maxStops);
  const maxCandidatesPerSearch = clampNumber(input.maxCandidatesPerSearch, 1, EXPLORE_DEFAULTS.maxCandidatesPerSearch, EXPLORE_DEFAULTS.maxCandidatesPerSearch);
  const defaultRadius = clampNumber(input.searchRadius, 500, EXPLORE_DEFAULTS.maxSearchRadius, EXPLORE_DEFAULTS.defaultSearchRadius);
  const mode = typeof input.mode === "string" && input.mode ? input.mode : "walking";

  return {
    conversation,
    prompt: typeof input.prompt === "string" ? input.prompt.trim() : "",
    developerMode: Boolean(input.developerMode),
    mode,
    startLocation,
    currentLocation,
    currentTime: startedAt,
    startedAt,
    dayEndTime,
    minStops: Math.min(minStops, maxStops),
    maxStops,
    maxCandidatesPerSearch,
    defaultRadius,
    maxTotalMinutes: EXPLORE_DEFAULTS.maxTotalMinutes,
    stops: [],
    routeSegments: [],
    searchedKeywords: [],
    lastCandidates: [],
    pendingStop: null,
    endedBy: "",
    completionReason: ""
  };
}

function getLatestExploreStop(runtime) {
  return runtime.stops.length ? runtime.stops[runtime.stops.length - 1] : null;
}

function buildExploreRuntimeFromEvent(conversation, event, input = {}) {
  const lastStop = Array.isArray(event?.stops) && event.stops.length ? event.stops[event.stops.length - 1] : null;
  const runtime = buildExploreRuntime(conversation, {
    prompt: typeof input.prompt === "string" && input.prompt.trim() ? input.prompt.trim() : (event?.prompt || ""),
    mode: typeof input.mode === "string" && input.mode ? input.mode : (event?.mode || event?.plan?.mode || "walking"),
    currentLocation: lastStop?.location || event?.startLocation || input.currentLocation || input.startLocation,
    startLocation: event?.startLocation || input.startLocation || input.currentLocation,
    planningStartTime: event?.planningStartTime || input.planningStartTime,
    dayEndTime: event?.dayEndTime || input.dayEndTime,
    minStops: input.minStops,
    maxStops: input.maxStops,
    maxCandidatesPerSearch: input.maxCandidatesPerSearch,
    searchRadius: input.searchRadius
  });

  runtime.stops = normalizeSavedStops(event?.stops);
  runtime.routeSegments = normalizeSavedRouteSegments(event?.routeSegments);
  runtime.currentLocation = normalizeStoredLocation(lastStop?.location || event?.startLocation || runtime.startLocation, "Current location") || runtime.startLocation;
  runtime.currentTime = parseExploreTime(lastStop?.leaveTime)
    || parseExploreTime(event?.meta?.endedAt)
    || parseExploreTime(event?.planningStartTime)
    || runtime.startedAt;
  runtime.searchedKeywords = runtime.stops.map((item) => item.searchKeyword).filter(Boolean);
  runtime.developerMode = Boolean(input.developerMode || event?.meta?.developerMode);

  return runtime;
}

function getExploreElapsedMinutes(runtime) {
  return Math.max(0, Math.round((runtime.currentTime.getTime() - runtime.startedAt.getTime()) / 60000));
}

function parseExploreTime(value) {
  if (typeof value !== "string" || !value.trim()) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function parseExploreScheduleTime(value, runtime, pendingStop) {
  if (typeof value !== "string" || !value.trim()) return null;
  const raw = value.trim();
  const absolute = parseExploreTime(raw);
  if (absolute) {
    return absolute;
  }

  const hhmmMatch = raw.match(/^(\d{1,2}):(\d{2})$/);
  if (!hhmmMatch) return null;

  const hour = Number(hhmmMatch[1]);
  const minute = Number(hhmmMatch[2]);
  if (hour > 23 || minute > 59) return null;

  const travelMinutes = estimateTravelMinutes(runtime.mode, pendingStop?.distance);
  const arrivalEstimate = new Date(runtime.currentTime.getTime() + travelMinutes * 60 * 1000);
  const target = new Date(arrivalEstimate);
  target.setHours(hour, minute, 0, 0);
  if (target.getTime() < arrivalEstimate.getTime()) {
    return null;
  }
  return target;
}

function buildDefaultExploreDayEnd(startedAt) {
  const next = new Date(startedAt);
  next.setHours(20, 0, 0, 0);
  return next;
}

function getExploreRemainingMinutes(runtime) {
  return Math.max(0, Math.floor((runtime.dayEndTime.getTime() - runtime.currentTime.getTime()) / 60000));
}

function estimateTravelMinutes(mode, distanceMeters) {
  const safeDistance = Math.max(0, Number(distanceMeters || 0));
  if (!safeDistance) return 5;
  const speedMetersPerMinute = {
    walking: 75,
    bicycling: 220,
    electrobike: 280,
    driving: 420
  };
  const baseline = speedMetersPerMinute[mode] || speedMetersPerMinute.walking;
  return Math.max(5, Math.ceil(safeDistance / baseline));
}

function estimateDwellMinutesForType(type) {
  const label = String(type || "").toLowerCase();
  if (/park|garden|museum|gallery|exhibition|library|bookstore|historic|scenic/.test(label)) return 50;
  if (/mall|market|street|district|plaza/.test(label)) return 40;
  if (/cafe|coffee|tea|dessert|bakery|drink|shop|store/.test(label)) return 30;
  if (/restaurant|food|barbecue|hotpot|snack/.test(label)) return 45;
  return 30;
}

function getCandidateDwellMinutes(candidate) {
  return clampNumber(
    candidate?.dwellMinutes,
    EXPLORE_DEFAULTS.minDwellMinutes,
    EXPLORE_DEFAULTS.maxDwellMinutes,
    estimateDwellMinutesForType(candidate?.type)
  );
}

function buildCandidateTimeEstimate(runtime, candidate, dwellMinutes = getCandidateDwellMinutes(candidate)) {
  const travelMinutes = estimateTravelMinutes(runtime.mode, candidate?.distance);
  return {
    travelMinutes,
    dwellMinutes,
    totalMinutes: travelMinutes + dwellMinutes,
    leaveTime: new Date(runtime.currentTime.getTime() + (travelMinutes + dwellMinutes) * 60 * 1000)
  };
}

function isCandidateFeasible(runtime, candidate, dwellMinutes = getCandidateDwellMinutes(candidate)) {
  const estimate = buildCandidateTimeEstimate(runtime, candidate, dwellMinutes);
  return estimate.leaveTime.getTime() <= runtime.dayEndTime.getTime();
}

function filterFeasibleCandidates(runtime, candidates) {
  return candidates.filter((candidate) => isCandidateFeasible(runtime, candidate));
}

function shouldStopForTimeBudget(runtime) {
  return runtime.stops.length >= runtime.minStops && getExploreRemainingMinutes(runtime) < EXPLORE_DEFAULTS.minDwellMinutes + 10;
}

function isExploreLimitReached(runtime) {
  if (runtime.stops.length >= runtime.maxStops) {
    runtime.endedBy = "max_stops";
    return true;
  }
  if (getExploreElapsedMinutes(runtime) >= runtime.maxTotalMinutes) {
    runtime.endedBy = "time_limit";
    return true;
  }
  if (runtime.currentTime.getTime() >= runtime.dayEndTime.getTime()) {
    runtime.endedBy = runtime.stops.length ? "time_limit" : "after_20";
    return true;
  }
  if (shouldStopForTimeBudget(runtime)) {
    runtime.endedBy = "time_limit";
    return true;
  }
  return false;
}

async function executeExploreTool(runtime, toolCall) {
  const name = toolCall.function.name;
  let args = {};
  try {
    args = JSON.parse(toolCall.function.arguments || "{}");
  } catch {
    args = {};
  }

  if (name === "search_nearby_shops") {
    const radius = clampNumber(args.radius, 500, EXPLORE_DEFAULTS.maxSearchRadius, runtime.defaultRadius);
    const maxCandidates = clampNumber(args.max_candidates, 1, runtime.maxCandidatesPerSearch, runtime.maxCandidatesPerSearch);
    const keyword = typeof args.keyword === "string" && args.keyword.trim() ? args.keyword.trim() : "咖啡店";

    let response;
    try {
      response = await fetchNearbyCandidates({
        keyword,
        location: runtime.currentLocation,
        radius,
        limit: maxCandidates
      });
    } catch (error) {
      if (isAmapQuotaErrorMessage(error.message)) {
        response = {
          provider: "mock",
          candidates: buildMockNearbyCandidates({ keyword, location: runtime.currentLocation, limit: maxCandidates })
        };
      } else {
        throw error;
      }
    }

    if ((!response.candidates || !response.candidates.length) && radius < EXPLORE_DEFAULTS.maxSearchRadius) {
      try {
        response = await fetchNearbyCandidates({
          keyword,
          location: runtime.currentLocation,
          radius: EXPLORE_DEFAULTS.maxSearchRadius,
          limit: maxCandidates
        });
      } catch (error) {
        if (isAmapQuotaErrorMessage(error.message)) {
          response = {
            provider: "mock",
            candidates: buildMockNearbyCandidates({ keyword, location: runtime.currentLocation, limit: maxCandidates })
          };
        } else {
          throw error;
        }
      }
    }

    const visitedIds = new Set(runtime.stops.map((item) => item.id));
    runtime.lastSearchKeyword = keyword;
    runtime.searchedKeywords.push(keyword);
    runtime.lastCandidates = filterFeasibleCandidates(
      runtime,
      response.candidates
        .filter((candidate) => !visitedIds.has(candidate.id))
        .map((candidate) => ({
          ...candidate,
          dwellMinutes: getCandidateDwellMinutes(candidate)
        }))
    ).slice(0, maxCandidates);

    if (!runtime.lastCandidates.length && runtime.stops.length >= runtime.minStops) {
      runtime.endedBy = "time_limit";
    }

    return {
      provider: response.provider,
      keyword,
      radius: runtime.lastCandidates.length ? radius : Math.max(radius, EXPLORE_DEFAULTS.maxSearchRadius),
      currentLocation: runtime.currentLocation,
      remainingMinutes: getExploreRemainingMinutes(runtime),
      candidates: runtime.lastCandidates
    };
  }

  if (name === "select_next_stop") {
    const candidateId = typeof args.candidate_id === "string" ? args.candidate_id : "";
    const candidate = runtime.lastCandidates.find((item) => item.id === candidateId) || runtime.lastCandidates[0];
    if (!candidate) {
      runtime.endedBy = runtime.stops.length >= runtime.minStops ? "time_limit" : "no_candidates";
      runtime.completionReason = runtime.endedBy === "time_limit" ? "time_limit" : "no_feasible_route";
      return {
        halted: true,
        reason: runtime.endedBy,
        message: "No candidate available to select",
        stopCount: runtime.stops.length,
        remainingMinutes: getExploreRemainingMinutes(runtime)
      };
    }
    if (!isCandidateFeasible(runtime, candidate)) {
      runtime.endedBy = runtime.stops.length >= runtime.minStops ? "time_limit" : "no_candidates";
      runtime.completionReason = "no_feasible_route";
      runtime.lastCandidates = runtime.lastCandidates.filter((item) => item.id !== candidate.id);
      return {
        halted: true,
        reason: runtime.endedBy,
        message: "Selected candidate does not fit before 20:00",
        candidatesRemaining: runtime.lastCandidates,
        stopCount: runtime.stops.length,
        remainingMinutes: getExploreRemainingMinutes(runtime)
      };
    }

    runtime.pendingStop = {
      ...candidate,
      selectionReason: typeof args.reason === "string" ? args.reason.trim() : "根据当前探索节奏选择"
    };

    return {
      selected: runtime.pendingStop
    };
  }

  if (name === "decide_dwell_time") {
    if (!runtime.pendingStop) {
      runtime.endedBy = runtime.stops.length >= runtime.minStops ? "time_limit" : "no_candidates";
      return {
        halted: true,
        reason: runtime.endedBy,
        message: "No pending stop to assign dwell time",
        stopCount: runtime.stops.length,
        remainingMinutes: getExploreRemainingMinutes(runtime)
      };
    }

    const preferredMinutes = clampNumber(
      args.minutes,
      EXPLORE_DEFAULTS.minDwellMinutes,
      EXPLORE_DEFAULTS.maxDwellMinutes,
      getCandidateDwellMinutes(runtime.pendingStop)
    );
    const maxAllowedMinutes = Math.floor(
      (runtime.dayEndTime.getTime() - runtime.currentTime.getTime()) / 60000
    ) - estimateTravelMinutes(runtime.mode, runtime.pendingStop.distance);
    if (maxAllowedMinutes < EXPLORE_DEFAULTS.minDwellMinutes) {
      runtime.endedBy = runtime.stops.length >= runtime.minStops ? "time_limit" : "no_candidates";
      runtime.completionReason = "no_feasible_route";
      runtime.pendingStop = null;
      return {
        halted: true,
        reason: runtime.endedBy,
        message: "No time left for another stop before 20:00",
        stopCount: runtime.stops.length,
        remainingMinutes: getExploreRemainingMinutes(runtime)
      };
    }
    const scheduledLeaveTime = parseExploreScheduleTime(
      args.leave_at || args.next_action_at || args.until_time,
      runtime,
      runtime.pendingStop
    );
    let nextActionAt = "";
    let dwellMinutes = clampNumber(
      preferredMinutes,
      EXPLORE_DEFAULTS.minDwellMinutes,
      Math.min(EXPLORE_DEFAULTS.maxDwellMinutes, maxAllowedMinutes),
      getCandidateDwellMinutes(runtime.pendingStop)
    );

    if (scheduledLeaveTime) {
      const travelMinutes = estimateTravelMinutes(runtime.mode, runtime.pendingStop.distance);
      const arrivalEstimate = new Date(runtime.currentTime.getTime() + travelMinutes * 60 * 1000);
      const scheduledMinutes = Math.floor((scheduledLeaveTime.getTime() - arrivalEstimate.getTime()) / 60000);
      if (scheduledLeaveTime.getTime() > runtime.dayEndTime.getTime() || scheduledMinutes < EXPLORE_DEFAULTS.minDwellMinutes) {
        runtime.endedBy = runtime.stops.length >= runtime.minStops ? "time_limit" : "no_candidates";
        runtime.completionReason = "no_feasible_route";
        runtime.pendingStop = null;
        return {
          halted: true,
          reason: runtime.endedBy,
          message: "Scheduled leave time is not feasible for this stop",
          stopCount: runtime.stops.length,
          remainingMinutes: getExploreRemainingMinutes(runtime)
        };
      }

      dwellMinutes = clampNumber(
        scheduledMinutes,
        EXPLORE_DEFAULTS.minDwellMinutes,
        Math.min(EXPLORE_DEFAULTS.maxDwellMinutes, maxAllowedMinutes),
        dwellMinutes
      );
      nextActionAt = scheduledLeaveTime.toISOString();
    }

    runtime.pendingStop.dwellMinutes = dwellMinutes;
    runtime.pendingStop.nextActionAt = nextActionAt;
    runtime.pendingStop.dwellReason = typeof args.reason === "string" ? args.reason.trim() : "按节点类型安排停留";
    return {
      dwellMinutes: runtime.pendingStop.dwellMinutes,
      nextActionAt: runtime.pendingStop.nextActionAt || "",
      reason: runtime.pendingStop.dwellReason
    };
  }

  if (name === "plan_route_to_stop") {
    if (!runtime.pendingStop) {
      throw new Error("No pending stop to plan route");
    }

    const destination = normalizeRoutePoint({
      ...runtime.pendingStop,
      longitude: runtime.pendingStop.location.lng,
      latitude: runtime.pendingStop.location.lat,
      location: `${runtime.pendingStop.location.lng},${runtime.pendingStop.location.lat}`
    }, runtime.stops.length + 1);

    let segmentPlan;
    try {
      segmentPlan = await createSingleSegmentPlan({
        mode: typeof args.mode === "string" && args.mode ? args.mode : runtime.mode,
        from: runtime.currentLocation,
        to: destination
      });
    } catch (error) {
      const skippedStop = runtime.pendingStop;
      runtime.lastCandidates = runtime.lastCandidates.filter((item) => item.id !== skippedStop.id);
      runtime.pendingStop = null;
      return {
        skipped: {
          id: skippedStop.id,
          name: skippedStop.name,
          reason: error.message
        },
        candidatesRemaining: runtime.lastCandidates,
        shouldSelectAnotherStop: runtime.lastCandidates.length > 0
      };
    }

    const arrivalTime = new Date(runtime.currentTime.getTime() + segmentPlan.duration * 1000);
    const leaveTime = runtime.pendingStop.nextActionAt
      ? new Date(runtime.pendingStop.nextActionAt)
      : new Date(arrivalTime.getTime() + runtime.pendingStop.dwellMinutes * 60 * 1000);
    if (leaveTime.getTime() > runtime.dayEndTime.getTime()) {
      const skippedStop = runtime.pendingStop;
      runtime.lastCandidates = runtime.lastCandidates.filter((item) => item.id !== skippedStop.id);
      runtime.pendingStop = null;
      return {
        skipped: {
          id: skippedStop.id,
          name: skippedStop.name,
          reason: "Planned arrival and dwell would exceed the 20:00 deadline"
        },
        candidatesRemaining: runtime.lastCandidates,
        shouldSelectAnotherStop: runtime.lastCandidates.length > 0
      };
    }

    const stop = {
      id: runtime.pendingStop.id,
      name: runtime.pendingStop.name,
      type: runtime.pendingStop.type,
      address: runtime.pendingStop.address,
      location: {
        name: destination.name,
        longitude: destination.longitude,
        latitude: destination.latitude,
        location: destination.location
      },
      searchKeyword: runtime.lastSearchKeyword || "",
      selectionReason: runtime.pendingStop.selectionReason,
      dwellMinutes: runtime.pendingStop.dwellMinutes,
      nextActionAt: leaveTime.toISOString(),
      dwellReason: runtime.pendingStop.dwellReason || "",
      arrivalTime: arrivalTime.toISOString(),
      leaveTime: leaveTime.toISOString(),
      candidateSnapshot: cloneJson(runtime.lastCandidates)
    };

    const segment = {
      id: `segment_${runtime.routeSegments.length + 1}`,
      provider: segmentPlan.provider,
      providerLabel: segmentPlan.providerLabel,
      mode: segmentPlan.mode,
      modeLabel: segmentPlan.modeLabel,
      from: {
        name: runtime.currentLocation.name,
        longitude: runtime.currentLocation.longitude,
        latitude: runtime.currentLocation.latitude,
        location: toLocationString(runtime.currentLocation)
      },
      to: {
        name: destination.name,
        longitude: destination.longitude,
        latitude: destination.latitude,
        location: destination.location
      },
      distance: segmentPlan.distance,
      duration: segmentPlan.duration,
      steps: segmentPlan.steps,
      pathCoordinates: segmentPlan.pathCoordinates
    };

    runtime.stops.push(stop);
    runtime.routeSegments.push(segment);
    runtime.currentLocation = {
      ...destination,
      name: destination.name
    };
    runtime.currentTime = leaveTime;
    runtime.pendingStop = null;
    runtime.lastCandidates = [];

    return {
      stop,
      routeSegment: segment,
      status: {
        stopCount: runtime.stops.length,
        elapsedMinutes: getExploreElapsedMinutes(runtime),
        remainingMinutes: getExploreRemainingMinutes(runtime)
      }
    };
  }

  throw new Error(`Unsupported tool: ${name}`);
}

function buildExploreTimeline(runtime) {
  return runtime.stops.map((stop, index) => ({
    index: index + 1,
    name: stop.name,
    type: stop.type,
    arrivalTime: stop.arrivalTime,
    leaveTime: stop.leaveTime,
    dwellMinutes: stop.dwellMinutes,
    selectionReason: stop.selectionReason
  }));
}

function normalizeStatusToken(value) {
  if (typeof value !== "string") return "";
  return value.trim().toLowerCase();
}

function pickVirtualStatus(stop, mode, finished) {
  if (finished) {
    return {
      key: "completed",
      label: VIRTUAL_STATUS_OPTIONS.completed
    };
  }

  const type = normalizeStatusToken(stop?.type);
  const keyword = normalizeStatusToken(stop?.searchKeyword);
  const combined = `${type} ${keyword}`;

  if (combined.includes("咖啡")) return { key: "cafe", label: VIRTUAL_STATUS_OPTIONS.cafe };
  if (combined.includes("书店")) return { key: "bookstore", label: VIRTUAL_STATUS_OPTIONS.bookstore };
  if (combined.includes("甜品")) return { key: "dessert", label: VIRTUAL_STATUS_OPTIONS.dessert };
  if (combined.includes("餐") || combined.includes("小吃") || combined.includes("美食")) {
    return { key: "food", label: VIRTUAL_STATUS_OPTIONS.food };
  }
  if (combined.includes("展") || combined.includes("美术馆") || combined.includes("博物馆")) {
    return { key: "exhibition", label: VIRTUAL_STATUS_OPTIONS.exhibition };
  }
  if (combined.includes("公园")) return { key: "park", label: VIRTUAL_STATUS_OPTIONS.park };
  if (combined.includes("江") || combined.includes("河") || combined.includes("湖") || combined.includes("滨")) {
    return { key: "riverside", label: VIRTUAL_STATUS_OPTIONS.riverside };
  }
  if (combined.includes("商场") || combined.includes("市集") || combined.includes("店")) {
    return { key: "shopping", label: VIRTUAL_STATUS_OPTIONS.shopping };
  }
  if (combined.includes("球") || combined.includes("健身") || combined.includes("运动")) {
    return { key: "fitness", label: VIRTUAL_STATUS_OPTIONS.fitness };
  }
  if (combined.includes("夜") || combined.includes("酒吧") || combined.includes("live")) {
    return { key: "nightlife", label: VIRTUAL_STATUS_OPTIONS.nightlife };
  }

  const modeKey = `route_${normalizeStatusToken(mode || "walking")}`;
  if (VIRTUAL_STATUS_OPTIONS[modeKey]) {
    return { key: modeKey, label: VIRTUAL_STATUS_OPTIONS[modeKey] };
  }

  return {
    key: "generic_stop",
    label: VIRTUAL_STATUS_OPTIONS.generic_stop
  };
}

function buildIdleExplorePlan(runtime) {
  return {
    provider: "idle",
    providerLabel: "Explore idle",
    mode: runtime.mode,
    modeLabel: MODE_LABELS[runtime.mode] || runtime.mode,
    distance: 0,
    duration: 0,
    points: [runtime.startLocation],
    steps: [],
    pathCoordinates: [{
      longitude: runtime.startLocation.longitude,
      latitude: runtime.startLocation.latitude
    }]
  };
}

function buildExplorePlan(runtime) {
  if (!runtime.routeSegments.length) {
    return buildIdleExplorePlan(runtime);
  }
  const points = [runtime.startLocation].concat(runtime.stops.map((stop) => ({
    id: stop.id,
    name: stop.name,
    tag: stop.type,
    stayMinutes: stop.dwellMinutes,
    location: stop.location.location,
    longitude: stop.location.longitude,
    latitude: stop.location.latitude
  })));
  const pathCoordinates = [];
  const steps = [];
  let distance = 0;
  let duration = 0;

  runtime.routeSegments.forEach((segment) => {
    distance += segment.distance;
    duration += segment.duration;
    steps.push(...segment.steps);
    mergePathCoordinates(pathCoordinates, segment.pathCoordinates);
  });

  return {
    provider: runtime.routeSegments.some((item) => item.provider === "mock") ? "mixed" : "amap",
    providerLabel: runtime.routeSegments.some((item) => item.provider === "mock") ? "探索路线（含本地回退）" : "探索路线",
    mode: runtime.mode,
    modeLabel: MODE_LABELS[runtime.mode] || runtime.mode,
    distance: Math.round(distance),
    duration: Math.round(duration),
    points,
    steps,
    pathCoordinates
  };
}

function buildExploreEvent(runtime, finalPayload) {
  const plan = buildExplorePlan(runtime);
  const latestStop = getLatestExploreStop(runtime);
  const currentStatus = pickVirtualStatus(latestStop, runtime.mode, Boolean(runtime.endedBy));
  const nearbyShops = runtime.stops.map((stop) => ({
    id: stop.id,
    name: stop.name,
    address: stop.address,
    type: stop.type,
    queryKeyword: stop.searchKeyword,
    distance: 0,
    location: {
      lng: stop.location.longitude,
      lat: stop.location.latitude
    }
  }));

  return {
    title: finalPayload.title || `${runtime.conversation.name || runtime.conversation.label} 的今日探索`,
    prompt: runtime.prompt,
    mode: runtime.mode,
    startLocation: runtime.startLocation,
    summary: finalPayload.summary || "探索已完成。",
    note: finalPayload.completion_reason || "",
    planningStartTime: runtime.startedAt.toISOString(),
    dayEndTime: runtime.dayEndTime.toISOString(),
    completionReason: finalPayload.completion_reason || runtime.completionReason || runtime.endedBy || "",
    stops: runtime.stops,
    routeSegments: runtime.routeSegments,
    timeline: buildExploreTimeline(runtime),
    plan,
    nearbyShops,
    meta: {
      developerMode: Boolean(runtime.developerMode),
      currentStatusKey: currentStatus.key,
      currentStatusLabel: currentStatus.label,
      planningStartTime: runtime.startedAt.toISOString(),
      dayEndTime: runtime.dayEndTime.toISOString(),
      completionReason: finalPayload.completion_reason || runtime.completionReason || runtime.endedBy || "",
      feasibleStopCount: runtime.stops.length,
      endedBy: runtime.endedBy || "completed",
      endedAt: runtime.currentTime.toISOString()
    }
  };
}

async function buildExploreFallback(conversation, input, runtime) {
  const searchPlan = await buildNearbySearchPlan(conversation);
  const keywords = searchPlan.queries?.map((item) => item.keyword) || ["咖啡店", "书店"];

  for (let index = 0; index < runtime.maxStops; index += 1) {
    if (isExploreLimitReached(runtime)) {
      break;
    }
    const keyword = keywords[index % keywords.length];
    runtime.lastSearchKeyword = keyword;
    const searchResult = await executeExploreTool(runtime, {
      function: {
        name: "search_nearby_shops",
        arguments: JSON.stringify({ keyword, radius: runtime.defaultRadius, max_candidates: runtime.maxCandidatesPerSearch })
      }
    });

    if (!searchResult.candidates.length) {
      runtime.endedBy = runtime.stops.length >= runtime.minStops ? "time_limit" : "no_candidates";
      break;
    }

    await executeExploreTool(runtime, {
      function: {
        name: "select_next_stop",
        arguments: JSON.stringify({
          candidate_id: searchResult.candidates[0].id,
          reason: `优先选择与“${keyword}”最贴近且当前可达的地点`
        })
      }
    });

    await executeExploreTool(runtime, {
      function: {
        name: "decide_dwell_time",
        arguments: JSON.stringify({
          minutes: getCandidateDwellMinutes(searchResult.candidates[0]),
          reason: "按节点类型和整体节奏分配停留"
        })
      }
    });

    await executeExploreTool(runtime, {
      function: {
        name: "plan_route_to_stop",
        arguments: JSON.stringify({ mode: runtime.mode })
      }
    });
  }

  if (!runtime.stops.length) {
    runtime.endedBy = runtime.endedBy || (runtime.currentTime.getTime() >= runtime.dayEndTime.getTime() ? "after_20" : "no_candidates");
    runtime.completionReason = runtime.endedBy === "after_20" ? "after_20" : "no_feasible_route";
    return {
      title: `${conversation.name || conversation.label} today explore`,
      summary: runtime.endedBy === "after_20"
        ? "Today's exploration window has ended. Start before 20:00 to generate a full route."
        : "No feasible nearby route could be completed before 20:00 from the current location.",
      completion_reason: runtime.completionReason
    };
  }

  runtime.endedBy = runtime.endedBy || "completed";

  return {
    title: `${conversation.name || conversation.label} 的今日探索`,
    summary: `围绕“${runtime.prompt || "探索"}”完成了 ${runtime.stops.length} 个节点的漫游。`,
    completion_reason: "fallback"
  };
}

function buildExploreStepPayload(conversation, runtime, previousStopCount) {
  const latestStop = getLatestExploreStop(runtime);
  const advanced = runtime.stops.length > previousStopCount && latestStop;
  const finished = Boolean(runtime.endedBy);
  const currentStatus = pickVirtualStatus(latestStop || runtime.currentLocation, runtime.mode, finished);

  if (advanced) {
    const remainingMinutes = getExploreRemainingMinutes(runtime);
    const nextActionAt = latestStop.leaveTime || runtime.currentTime.toISOString();
    return {
      title: `${conversation.name || conversation.label} step explore`,
      summary: `Next stop: ${latestStop.name}. Continue from that virtual location at ${nextActionAt}.`,
      completion_reason: finished ? (runtime.completionReason || runtime.endedBy || "completed") : "step_completed",
      phase: finished ? "completed" : "in_progress",
      nextActionAt,
      currentStopName: sanitizeLocationName(latestStop.name, "当前位置"),
      currentStatusKey: currentStatus.key,
      currentStatusLabel: currentStatus.label,
      note: remainingMinutes > 0
        ? `Virtual persona will stay until ${nextActionAt}. ${remainingMinutes} minutes remain before the day end window.`
        : "Virtual persona has reached the stop and the exploration window is nearly exhausted."
    };
  }

  return {
    title: `${conversation.name || conversation.label} step explore`,
    summary: finished
      ? "No more feasible next stop could be planned within today's time window."
      : "No feasible next stop was committed in this step.",
    completion_reason: runtime.completionReason || runtime.endedBy || "no_feasible_route",
    phase: "completed",
    nextActionAt: "",
    currentStopName: sanitizeLocationName(runtime.currentLocation?.name, "当前位置"),
    currentStatusKey: currentStatus.key,
    currentStatusLabel: currentStatus.label,
    note: finished ? `Ended by ${runtime.endedBy || "no_feasible_route"}.` : ""
  };
}

async function buildExploreSingleStepFallback(conversation, input, runtime) {
  const searchPlan = await buildNearbySearchPlan(conversation);
  const keywords = searchPlan.queries?.map((item) => item.keyword).filter(Boolean) || ["咖啡店", "书店"];

  for (const keyword of keywords) {
    if (isExploreLimitReached(runtime)) {
      break;
    }

    const searchResult = await executeExploreTool(runtime, {
      function: {
        name: "search_nearby_shops",
        arguments: JSON.stringify({ keyword, radius: runtime.defaultRadius, max_candidates: runtime.maxCandidatesPerSearch })
      }
    });

    if (!searchResult.candidates.length) {
      continue;
    }

    await executeExploreTool(runtime, {
      function: {
        name: "select_next_stop",
        arguments: JSON.stringify({
          candidate_id: searchResult.candidates[0].id,
          reason: `Pick the nearest feasible candidate for keyword ${keyword}`
        })
      }
    });

    await executeExploreTool(runtime, {
      function: {
        name: "decide_dwell_time",
        arguments: JSON.stringify({
          minutes: getCandidateDwellMinutes(searchResult.candidates[0]),
          reason: "Assign dwell time based on place type and remaining day budget."
        })
      }
    });

    const routeResult = await executeExploreTool(runtime, {
      function: {
        name: "plan_route_to_stop",
        arguments: JSON.stringify({ mode: runtime.mode })
      }
    });

    if (routeResult?.routeSegment) {
      return;
    }
  }

  runtime.endedBy = runtime.endedBy || (runtime.stops.length >= runtime.minStops ? "time_limit" : "no_candidates");
  runtime.completionReason = runtime.completionReason || "no_feasible_route";
}

async function createExploreStepResult(store, conversationId, input) {
  const conversation = store.conversations[conversationId];
  if (!conversation) {
    throw new Error("Conversation not found");
  }

  if (!input || typeof input.prompt !== "string" || !input.prompt.trim()) {
    throw new Error("Explore prompt is required");
  }

  const previousEvent = input.continueFromSaved ? getTodayEvent(store, conversationId) : null;
  const runtime = previousEvent
    ? buildExploreRuntimeFromEvent(conversation, previousEvent, input)
    : buildExploreRuntime(conversation, input);
  const previousStopCount = runtime.stops.length;

  if (runtime.currentTime.getTime() >= runtime.dayEndTime.getTime()) {
    runtime.endedBy = runtime.stops.length ? "time_limit" : "after_20";
    runtime.completionReason = runtime.endedBy;
  } else if (DEEPSEEK_API_KEY) {
    const tools = buildExploreTools();
    const messages = [
      { role: "system", content: buildExploreSingleStepSystemPrompt(conversation, runtime) },
      { role: "user", content: `Explore request: ${runtime.prompt}` }
    ];

    for (let round = 0; round < EXPLORE_DEFAULTS.maxToolRounds; round += 1) {
      const response = await fetch(`${DEEPSEEK_BASE_URL}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${DEEPSEEK_API_KEY}`
        },
        body: JSON.stringify({
          model: DEEPSEEK_MODEL,
          stream: false,
          tool_choice: "auto",
          tools,
          messages
        })
      });

      if (!response.ok) {
        await buildExploreSingleStepFallback(conversation, input, runtime);
        break;
      }

      const data = await response.json();
      const message = data?.choices?.[0]?.message || {};
      const toolCalls = Array.isArray(message.tool_calls) ? message.tool_calls : [];

      if (!toolCalls.length) {
        break;
      }

      messages.push({
        role: "assistant",
        content: message.content || "",
        tool_calls: toolCalls
      });

      let stepCommitted = false;

      for (const toolCall of toolCalls) {
        if (isExploreLimitReached(runtime)) {
          messages.push({
            role: "tool",
            tool_call_id: toolCall.id,
            content: JSON.stringify({
              halted: true,
              reason: runtime.endedBy || "limit_reached",
              stopCount: runtime.stops.length,
              elapsedMinutes: getExploreElapsedMinutes(runtime),
              remainingMinutes: getExploreRemainingMinutes(runtime)
            })
          });
          continue;
        }

        let toolResult;
        try {
          toolResult = await executeExploreTool(runtime, toolCall);
        } catch (error) {
          toolResult = {
            halted: true,
            reason: runtime.endedBy || "tool_error",
            message: error.message || "Explore tool failed",
            stopCount: runtime.stops.length,
            remainingMinutes: getExploreRemainingMinutes(runtime)
          };
        }

        if (toolResult?.routeSegment) {
          stepCommitted = true;
        }

        messages.push({
          role: "tool",
          tool_call_id: toolCall.id,
          content: JSON.stringify(toolResult)
        });
      }

      if (stepCommitted || runtime.endedBy) {
        break;
      }
    }

    if (runtime.stops.length === previousStopCount && !runtime.endedBy) {
      await buildExploreSingleStepFallback(conversation, input, runtime);
    }
  } else {
    await buildExploreSingleStepFallback(conversation, input, runtime);
  }

  const stepPayload = buildExploreStepPayload(conversation, runtime, previousStopCount);
  const eventPayload = buildExploreEvent(runtime, {
    title: stepPayload.title,
    summary: stepPayload.summary,
    completion_reason: stepPayload.completion_reason
  });
  eventPayload.note = stepPayload.note;
  eventPayload.meta = {
    ...(eventPayload.meta || {}),
    phase: stepPayload.phase,
    nextActionAt: stepPayload.nextActionAt,
    currentStopName: sanitizeLocationName(stepPayload.currentStopName, "当前位置"),
    currentStatusKey: stepPayload.currentStatusKey || eventPayload.meta?.currentStatusKey || "",
    currentStatusLabel: stepPayload.currentStatusLabel || eventPayload.meta?.currentStatusLabel || "",
    stopCount: runtime.stops.length
  };

  const event = saveTodayEvent(store, conversationId, eventPayload);
  return {
    event,
    plan: event.plan,
    summary: event.summary,
    timeline: event.timeline || [],
    meta: event.meta,
    currentStop: getLatestExploreStop(runtime),
    nextActionAt: stepPayload.nextActionAt,
    isComplete: stepPayload.phase === "completed",
    canContinue: stepPayload.phase === "in_progress"
  };
}

async function createExploreResult(store, conversationId, input) {
  const conversation = store.conversations[conversationId];
  if (!conversation) {
    throw new Error("Conversation not found");
  }

  if (!input || typeof input.prompt !== "string" || !input.prompt.trim()) {
    throw new Error("Explore prompt is required");
  }

  const runtime = buildExploreRuntime(conversation, input);
  let finalPayload = null;

  if (runtime.startedAt.getTime() >= runtime.dayEndTime.getTime()) {
    runtime.endedBy = "after_20";
    runtime.completionReason = "after_20";
    finalPayload = {
      title: `${conversation.name || conversation.label} today explore`,
      summary: "Today's exploration window has ended. Start before 20:00 to generate a full route.",
      completion_reason: "after_20"
    };
  }

  if (!finalPayload && !DEEPSEEK_API_KEY) {
    finalPayload = await buildExploreFallback(conversation, input, runtime);
  } else if (!finalPayload) {
    const tools = buildExploreTools();
    const messages = [
      { role: "system", content: buildExploreSystemPrompt(conversation, runtime) },
      { role: "user", content: `用户探索需求：${runtime.prompt}` }
    ];

    for (let round = 0; round < EXPLORE_DEFAULTS.maxToolRounds; round += 1) {
      const response = await fetch(`${DEEPSEEK_BASE_URL}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${DEEPSEEK_API_KEY}`
        },
        body: JSON.stringify({
          model: DEEPSEEK_MODEL,
          stream: false,
          tool_choice: "auto",
          tools,
          messages
        })
      });

      if (!response.ok) {
        finalPayload = await buildExploreFallback(conversation, input, runtime);
        break;
      }

      const data = await response.json();
      const message = data?.choices?.[0]?.message || {};
      const toolCalls = Array.isArray(message.tool_calls) ? message.tool_calls : [];

      if (!toolCalls.length) {
        finalPayload = parseJsonObject(message.content) || {
          title: `${conversation.name || conversation.label} 的今日探索`,
          summary: typeof message.content === "string" && message.content.trim() ? message.content.trim() : "探索已完成。",
          completion_reason: "assistant_finished"
        };
        break;
      }

      messages.push({
        role: "assistant",
        content: message.content || "",
        tool_calls: toolCalls
      });

      for (const toolCall of toolCalls) {
        if (isExploreLimitReached(runtime)) {
          messages.push({
            role: "tool",
            tool_call_id: toolCall.id,
            content: JSON.stringify({
              halted: true,
              reason: runtime.endedBy || (runtime.stops.length >= runtime.maxStops ? "max_stops_reached" : "max_total_minutes_reached"),
              stopCount: runtime.stops.length,
              elapsedMinutes: getExploreElapsedMinutes(runtime),
              remainingMinutes: getExploreRemainingMinutes(runtime)
            })
          });
          continue;
        }

        let toolResult;
        try {
          toolResult = await executeExploreTool(runtime, toolCall);
        } catch (error) {
          toolResult = {
            halted: true,
            reason: runtime.endedBy || "tool_error",
            message: error.message || "Explore tool failed",
            stopCount: runtime.stops.length,
            remainingMinutes: getExploreRemainingMinutes(runtime)
          };
          if (!runtime.endedBy) {
            runtime.endedBy = runtime.stops.length >= runtime.minStops ? "time_limit" : "no_candidates";
          }
        }
        messages.push({
          role: "tool",
          tool_call_id: toolCall.id,
          content: JSON.stringify(toolResult)
        });
      }

      if (isExploreLimitReached(runtime)) {
        messages.push({
          role: "user",
          content: "已经达到探索上限，请结束探索并输出最终 JSON。"
        });
      }
    }

    if (!finalPayload) {
      finalPayload = await buildExploreFallback(conversation, input, runtime);
    }
  }

  const eventPayload = buildExploreEvent(runtime, finalPayload);
  const event = saveTodayEvent(store, conversationId, eventPayload);
  const timeline = buildExploreTimeline(runtime);
  return {
    event,
    plan: event.plan,
    summary: event.summary,
    timeline,
    meta: event.meta
  };
}

function getStaticMapZoom(mode) {
  if (mode === "driving") return "12";
  if (mode === "bicycling" || mode === "electrobike") return "13";
  return "14";
}

function buildStaticMapUrl(plan) {
  const markers = plan.points
    .map((point) => point.location ? point.location : `${point.longitude},${point.latitude}`);

  const markerParam = `mid,0x111827,0:${markers.join("|")}`;
  const pathPoints = plan.points
    .map((point) => point.location ? point.location : `${point.longitude},${point.latitude}`)
    .join(";");

  const params = new URLSearchParams({
    key: AMAP_WEB_API_KEY,
    size: "1024*512",
    scale: "2",
    traffic: "0",
    zoom: getStaticMapZoom(plan.mode),
    markers: markerParam,
    paths: `8,0x111827,0.9,,:${pathPoints}`
  });

  return `https://restapi.amap.com/v3/staticmap?${params.toString()}`;
}

function buildStaticMapCenterUrl(longitude, latitude, zoom = "14") {
  const location = `${longitude},${latitude}`;
  const params = new URLSearchParams({
    key: AMAP_WEB_API_KEY,
    size: "1024*512",
    scale: "2",
    traffic: "0",
    zoom: String(zoom || "14"),
    markers: `mid,0x111827,0:${location}`
  });

  return `https://restapi.amap.com/v3/staticmap?${params.toString()}`;
}

function parseStaticMapRequest(conversation, searchParams) {
  const centerLng = Number(searchParams.get("centerLng"));
  const centerLat = Number(searchParams.get("centerLat"));
  const centerZoom = searchParams.get("zoom") || "14";

  if (Number.isFinite(centerLng) && Number.isFinite(centerLat)) {
    return {
      type: "center",
      url: buildStaticMapCenterUrl(centerLng, centerLat, centerZoom)
    };
  }

  const travelData = getTravelPlannerPayload(conversation);
  const placesById = new Map(travelData.places.map((place) => [place.id, place]));
  const mode = searchParams.get("mode") || travelData.preferredMode || "walking";
  const originId = searchParams.get("originId") || travelData.defaultPlan?.originId || travelData.places[0]?.id;
  const destinationId = searchParams.get("destinationId") || travelData.defaultPlan?.destinationId || travelData.places.at(-1)?.id;
  const waypointIds = (searchParams.get("waypointIds") || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  const points = buildPointSequence(placesById, originId, destinationId, waypointIds);
  return {
    type: "route",
    url: buildStaticMapUrl(buildMockTravelPlan({ mode, points }))
  };
}

function readBody(request) {
  return new Promise((resolve, reject) => {
    let raw = "";
    request.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 1_000_000) {
        reject(new Error("Payload too large"));
      }
    });
    request.on("end", () => {
      if (!raw) {
        resolve({});
        return;
      }

      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error("Invalid JSON body"));
      }
    });
    request.on("error", reject);
  });
}

function resolveStaticPath(urlPathname) {
  const relativePath = urlPathname === "/" ? "/index.html" : urlPathname;
  const normalizedPath = path.normalize(relativePath).replace(/^(\.\.[/\\])+/, "");
  return path.join(ROOT_DIR, normalizedPath);
}

function serveStaticFile(response, filePath) {
  if (!filePath.startsWith(ROOT_DIR)) {
    sendText(response, 403, "Forbidden");
    return;
  }

  fs.readFile(filePath, (error, content) => {
    if (error) {
      if (error.code === "ENOENT") {
        sendText(response, 404, "Not found");
        return;
      }

      sendText(response, 500, "Failed to read file");
      return;
    }

    const extension = path.extname(filePath).toLowerCase();
    response.writeHead(200, {
      "Content-Type": MIME_TYPES[extension] || "application/octet-stream",
      "Cache-Control": "no-store"
    });
    response.end(content);
  });
}

ensureDirectory(DATA_DIR);
ensureContextFiles();

const server = http.createServer(async (request, response) => {
  const requestUrl = new URL(request.url, `http://${request.headers.host}`);
  const pathname = requestUrl.pathname;

  try {
    if (request.method === "OPTIONS" && pathname.startsWith("/api/")) {
      response.writeHead(204, {
        ...API_CORS_HEADERS,
        "Cache-Control": "no-store"
      });
      response.end();
      return;
    }

    if (request.method === "GET" && pathname === "/api/bootstrap") {
      const store = readStore();
      const conversations = listConversationSummaries(store);
      const defaultConversationId = conversations[0]?.id;
      const conversationPayload = defaultConversationId ? buildConversationPayload(store, defaultConversationId) : null;

      sendJson(response, 200, {
        runtime: {
          provider: "deepseek",
          model: DEEPSEEK_MODEL,
          configured: Boolean(DEEPSEEK_API_KEY)
        },
        quickPrompts: store.quickPrompts,
        conversations,
        ...conversationPayload
      });
      return;
    }

    if (request.method === "GET" && pathname === "/api/amap-js-config") {
      sendJson(response, 200, {
        key: AMAP_JS_API_KEY,
        securityJsCode: AMAP_JS_SECURITY_CODE
      });
      return;
    }

    if (request.method === "GET" && pathname === "/api/weather") {
      const location = requestUrl.searchParams.get("location") || "";
      const payload = await fetchWeatherSnapshot(location);
      sendJson(response, 200, payload);
      return;
    }

    const nearbySearchMatch = pathname.match(/^\/api\/conversations\/([^/]+)\/nearby-search-plan$/);
    if (request.method === "GET" && nearbySearchMatch) {
      const store = readStore();
      const conversationId = decodeURIComponent(nearbySearchMatch[1]);
      const conversation = store.conversations[conversationId];

      if (!conversation) {
        sendJson(response, 404, { error: "Conversation not found" });
        return;
      }

      const payload = await buildNearbySearchPlan(conversation);
      sendJson(response, 200, payload);
      return;
    }

    const nearbyRouteMatch = pathname.match(/^\/api\/conversations\/([^/]+)\/nearby-route-plan$/);
    if (request.method === "POST" && nearbyRouteMatch) {
      const store = readStore();
      const conversationId = decodeURIComponent(nearbyRouteMatch[1]);
      const conversation = store.conversations[conversationId];

      if (!conversation) {
        sendJson(response, 404, { error: "Conversation not found" });
        return;
      }

      const body = await readBody(request);
      const plan = await createNearbyRoutePlan(body);
      sendJson(response, 200, { plan });
      return;
    }

    const todayEventMatch = pathname.match(/^\/api\/conversations\/([^/]+)\/today-event$/);
    if (todayEventMatch) {
      const store = readStore();
      const conversationId = decodeURIComponent(todayEventMatch[1]);
      const conversation = store.conversations[conversationId];

      if (!conversation) {
        sendJson(response, 404, { error: "Conversation not found" });
        return;
      }

      if (request.method === "GET") {
        const event = getTodayEvent(store, conversationId);
        sendJson(response, 200, { event });
        return;
      }

      if (request.method === "POST") {
        const body = await readBody(request);
        const event = saveTodayEvent(store, conversationId, body);
        writeStore(store);
        sendJson(response, 201, { event });
        return;
      }

      if (request.method === "DELETE") {
        clearTodayEvent(store, conversationId);
        writeStore(store);
        sendJson(response, 200, { ok: true });
        return;
      }
    }

    const exploreMatch = pathname.match(/^\/api\/conversations\/([^/]+)\/explore$/);
    if (request.method === "POST" && exploreMatch) {
      const store = readStore();
      const conversationId = decodeURIComponent(exploreMatch[1]);
      const body = await readBody(request);
      const payload = await createExploreResult(store, conversationId, body);
      writeStore(store);
      sendJson(response, 200, payload);
      return;
    }

    const exploreStepMatch = pathname.match(/^\/api\/conversations\/([^/]+)\/explore-step$/);
    if (request.method === "POST" && exploreStepMatch) {
      const store = readStore();
      const conversationId = decodeURIComponent(exploreStepMatch[1]);
      const body = await readBody(request);
      const payload = await createExploreStepResult(store, conversationId, body);
      writeStore(store);
      sendJson(response, 200, payload);
      return;
    }

    if (request.method === "POST" && pathname === "/api/conversations") {
      const store = readStore();
      const body = await readBody(request);
      const friendId = typeof body.friendId === "string" ? body.friendId.trim() : "";
      const label = typeof body.label === "string" ? body.label.trim() : "";
      const name = typeof body.name === "string" ? body.name.trim() : "";
      const avatar = typeof body.avatar === "string" ? body.avatar.trim() : "";
      const statusText = typeof body.statusText === "string" ? body.statusText.trim() : "";
      const avatarName = typeof body.avatarName === "string" ? body.avatarName.trim() : "";
      const persona = body.persona && typeof body.persona === "object" ? body.persona : null;
      const avatarProfile = body.avatarProfile && typeof body.avatarProfile === "object" ? body.avatarProfile : null;
      const conversation = createEmptyConversation(store, {
        friendId,
        label,
        name,
        avatar,
        statusText,
        avatarName,
        persona,
        avatarProfile
      });
      writeStore(store);
      sendJson(response, 201, buildConversationPayload(store, conversation.id));
      return;
    }

    const staticMapMatch = pathname.match(/^\/api\/conversations\/([^/]+)\/static-map$/);
    if (request.method === "GET" && staticMapMatch) {
      const store = readStore();
      const conversationId = decodeURIComponent(staticMapMatch[1]);
      const conversation = store.conversations[conversationId];

      if (!conversation) {
        sendText(response, 404, "Conversation not found");
        return;
      }

      if (!AMAP_WEB_API_KEY) {
        sendText(response, 404, "AMAP_WEB_API_KEY is not configured");
        return;
      }

      const staticMapRequest = parseStaticMapRequest(conversation, requestUrl.searchParams);
      const imageResponse = await fetch(staticMapRequest.url);
      if (!imageResponse.ok) {
        sendText(response, imageResponse.status, "Failed to fetch static map");
        return;
      }

      const contentType = imageResponse.headers.get("content-type") || "image/png";
      const arrayBuffer = await imageResponse.arrayBuffer();
      response.writeHead(200, {
        "Content-Type": contentType,
        "Cache-Control": "no-store",
        ...API_CORS_HEADERS
      });
      response.end(Buffer.from(arrayBuffer));
      return;
    }

    const travelMatch = pathname.match(/^\/api\/conversations\/([^/]+)\/travel-plan$/);
    if (travelMatch) {
      const store = readStore();
      const conversationId = decodeURIComponent(travelMatch[1]);
      const conversation = store.conversations[conversationId];

      if (!conversation) {
        sendJson(response, 404, { error: "Conversation not found" });
        return;
      }

      if (request.method === "GET") {
        const travelData = getTravelPlannerPayload(conversation);
        sendJson(response, 200, travelData);
        return;
      }

      if (request.method === "POST") {
        const body = await readBody(request);
        const plan = await createTravelPlan(conversation, body);
        sendJson(response, 200, { plan });
        return;
      }
    }

    const conversationMatch = pathname.match(/^\/api\/conversations\/([^/]+)$/);
    if (conversationMatch) {
      const store = readStore();
      const conversationId = decodeURIComponent(conversationMatch[1]);
      const conversation = store.conversations[conversationId];

      if (!conversation) {
        sendJson(response, 404, { error: "Conversation not found" });
        return;
      }

      if (request.method === "GET") {
        sendJson(response, 200, buildConversationPayload(store, conversationId));
        return;
      }

      if (request.method === "PATCH") {
        const body = await readBody(request);
        const label = typeof body.label === "string" ? body.label.trim() : "";
        if (!label) {
          sendJson(response, 400, { error: "Label is required" });
          return;
        }

        conversation.label = label;
        conversation.name = label;
        conversation.avatar = label.slice(0, 1).toUpperCase();
        conversation.updatedAt = new Date().toISOString();
        writeStore(store);
        sendJson(response, 200, buildConversationPayload(store, conversationId));
        return;
      }

      if (request.method === "DELETE") {
        delete store.conversations[conversationId];
        writeStore(store);

        const conversations = listConversationSummaries(store);
        const nextConversationId = conversations[0]?.id;
        const payload = nextConversationId ? buildConversationPayload(store, nextConversationId) : null;

        sendJson(response, 200, {
          conversations,
          ...(payload || {})
        });
        return;
      }
    }

    const messageMatch = pathname.match(/^\/api\/conversations\/([^/]+)\/messages$/);
    if (request.method === "POST" && messageMatch) {
      const store = readStore();
      const conversationId = decodeURIComponent(messageMatch[1]);
      const conversation = store.conversations[conversationId];

      if (!conversation) {
        sendJson(response, 404, { error: "Conversation not found" });
        return;
      }

      const body = await readBody(request);
      const text = typeof body.text === "string" ? body.text.trim() : "";

      if (!text) {
        sendJson(response, 400, { error: "Message text is required" });
        return;
      }

      conversation.messages.push({
        id: randomUUID(),
        role: "user",
        text,
        createdAt: new Date().toISOString()
      });
      const replyPayload = await createReply(store, conversationId, body.context);
      conversation.messages.push({
        id: randomUUID(),
        role: "agent",
        text: replyPayload.text,
        cards: Array.isArray(replyPayload.cards) ? replyPayload.cards : [],
        createdAt: new Date().toISOString()
      });
      conversation.updatedAt = new Date().toISOString();
      writeStore(store);

      sendJson(response, 200, buildConversationPayload(store, conversationId));
      return;
    }

    if (request.method === "DELETE" && messageMatch) {
      const store = readStore();
      const conversationId = decodeURIComponent(messageMatch[1]);
      const conversation = store.conversations[conversationId];

      if (!conversation) {
        sendJson(response, 404, { error: "Conversation not found" });
        return;
      }

      const body = await readBody(request);
      const messageId = typeof body.messageId === "string" ? body.messageId.trim() : "";

      if (!messageId) {
        sendJson(response, 400, { error: "Message id is required" });
        return;
      }

      const normalizedMessages = normalizeMessages(conversation.messages, conversation.updatedAt);
      const targetIndex = normalizedMessages.findIndex((message) => message.id === messageId);

      if (targetIndex === -1) {
        sendJson(response, 404, { error: "Message not found" });
        return;
      }

      conversation.messages.splice(targetIndex, 1);
      conversation.updatedAt = new Date().toISOString();
      writeStore(store);

      sendJson(response, 200, buildConversationPayload(store, conversationId));
      return;
    }

    if (request.method === "GET") {
      serveStaticFile(response, resolveStaticPath(pathname));
      return;
    }

    sendText(response, 405, "Method not allowed");
  } catch (error) {
    sendJson(response, 500, { error: error.message || "Unexpected server error" });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`CYBERME mock server running at http://localhost:${PORT}`);
});
