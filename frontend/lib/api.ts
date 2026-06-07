import type {
  BootstrapPayload,
  ConversationPayload,
  ExploreResult,
  NearbyRoutePoint,
  NearbySearchPlan,
  TodayEvent,
  TravelPlan,
  TravelPlannerPayload
} from "@/lib/types";

type RequestOptions = RequestInit & {
  bodyJson?: unknown;
};

type ChatKnowledgeContext = {
  journalHistory?: Array<{
    journal_id: string;
    date: string;
    mood: string;
    route_summary: string;
    content: string;
    city?: string;
    virtual_name?: string;
    route_points: Array<{ name: string; type: string }>;
  }>;
  memoryArchive?: Array<{
    placeId: string;
    name: string;
    type: string;
    city: string;
    date: string;
    moodTag: string;
    diaryText: string;
    image: string;
  }>;
};

const BROWSER_BACKEND_ORIGIN = "http://127.0.0.1:3001";

function resolveApiPath(path: string) {
  if (typeof window !== "undefined" && path.startsWith("/api/")) {
    return `${BROWSER_BACKEND_ORIGIN}${path}`;
  }
  return path;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { bodyJson, headers, ...rest } = options;
  const response = await fetch(resolveApiPath(path), {
    ...rest,
    headers: {
      "Content-Type": "application/json",
      ...headers
    },
    body: bodyJson === undefined ? rest.body : JSON.stringify(bodyJson),
    cache: "no-store"
  });

  const text = await response.text();
  let payload: any = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const message = payload?.error || text || `Request failed: ${response.status}`;
    throw new Error(message);
  }

  if (payload === null && text) {
    return text as T;
  }

  return payload as T;
}

export function getBootstrap() {
  return request<BootstrapPayload>("/api/bootstrap");
}

export function getAmapJsConfig() {
  return request<{ key: string; securityJsCode: string }>("/api/amap-js-config");
}

export function getConversation(conversationId: string) {
  return request<ConversationPayload>(`/api/conversations/${encodeURIComponent(conversationId)}`);
}

export function createConversation(payload: {
  friendId?: string;
  label?: string;
  name?: string;
  avatar?: string;
  statusText?: string;
}) {
  return request<ConversationPayload>("/api/conversations", {
    method: "POST",
    bodyJson: payload
  });
}

export function renameConversation(conversationId: string, label: string) {
  return request<ConversationPayload>(`/api/conversations/${encodeURIComponent(conversationId)}`, {
    method: "PATCH",
    bodyJson: { label }
  });
}

export function deleteConversation(conversationId: string) {
  return request<BootstrapPayload>(`/api/conversations/${encodeURIComponent(conversationId)}`, {
    method: "DELETE"
  });
}

export function sendMessage(conversationId: string, text: string, context?: ChatKnowledgeContext) {
  return request<ConversationPayload>(`/api/conversations/${encodeURIComponent(conversationId)}/messages`, {
    method: "POST",
    bodyJson: { text, context }
  });
}

export function deleteMessage(conversationId: string, messageId: string) {
  return request<ConversationPayload>(`/api/conversations/${encodeURIComponent(conversationId)}/messages`, {
    method: "DELETE",
    bodyJson: { messageId }
  });
}

export function getTravelPlanner(conversationId: string) {
  return request<TravelPlannerPayload>(`/api/conversations/${encodeURIComponent(conversationId)}/travel-plan`);
}

export function createTravelPlan(
  conversationId: string,
  payload: { mode: string; originId: string; destinationId: string; waypointIds: string[] }
) {
  return request<{ plan: TravelPlan }>(`/api/conversations/${encodeURIComponent(conversationId)}/travel-plan`, {
    method: "POST",
    bodyJson: payload
  });
}

export function getTodayEvent(conversationId: string) {
  return request<{ event: TodayEvent | null }>(`/api/conversations/${encodeURIComponent(conversationId)}/today-event`);
}

export function saveTodayEvent(conversationId: string, payload: TodayEvent) {
  return request<{ event: TodayEvent }>(`/api/conversations/${encodeURIComponent(conversationId)}/today-event`, {
    method: "POST",
    bodyJson: payload
  });
}

export function clearTodayEvent(conversationId: string) {
  return request<{ ok: true }>(`/api/conversations/${encodeURIComponent(conversationId)}/today-event`, {
    method: "DELETE"
  });
}

export function createExploreResult(conversationId: string, prompt: string) {
  return request<ExploreResult>(`/api/conversations/${encodeURIComponent(conversationId)}/explore`, {
    method: "POST",
    bodyJson: { prompt }
  });
}

export function createExploreRouteResult(
  conversationId: string,
  payload: {
    prompt: string;
    mode?: string;
    currentLocation?: {
      name: string;
      longitude: number;
      latitude: number;
      location: string;
    };
    startLocation?: {
      name: string;
      longitude: number;
      latitude: number;
      location: string;
    };
    planningStartTime?: string;
    dayEndTime?: string;
    developerMode?: boolean;
    minStops?: number;
    maxCandidatesPerSearch?: number;
    maxStops?: number;
    searchRadius?: number;
  }
) {
  return request<ExploreResult>(`/api/conversations/${encodeURIComponent(conversationId)}/explore`, {
    method: "POST",
    bodyJson: payload
  });
}

export function createExploreStepResult(
  conversationId: string,
  payload: {
    prompt: string;
    continueFromSaved?: boolean;
    mode?: string;
    currentLocation?: {
      name: string;
      longitude: number;
      latitude: number;
      location: string;
    };
    startLocation?: {
      name: string;
      longitude: number;
      latitude: number;
      location: string;
    };
    planningStartTime?: string;
    dayEndTime?: string;
    developerMode?: boolean;
    minStops?: number;
    maxCandidatesPerSearch?: number;
    maxStops?: number;
    searchRadius?: number;
  }
) {
  return request<ExploreResult>(`/api/conversations/${encodeURIComponent(conversationId)}/explore-step`, {
    method: "POST",
    bodyJson: payload
  });
}

export function getNearbySearchPlan(conversationId: string) {
  return request<NearbySearchPlan>(`/api/conversations/${encodeURIComponent(conversationId)}/nearby-search-plan`);
}

export function createNearbyRoutePlan(
  conversationId: string,
  payload: {
    mode: string;
    origin: NearbyRoutePoint;
    stops: NearbyRoutePoint[];
  }
) {
  return request<{ plan: TravelPlan }>(`/api/conversations/${encodeURIComponent(conversationId)}/nearby-route-plan`, {
    method: "POST",
    bodyJson: payload
  });
}

export function getStaticMapUrl(
  conversationId: string,
  payload:
    | {
        mode: string;
        originId: string;
        destinationId: string;
        waypointIds?: string[];
      }
    | {
        centerLng: number;
        centerLat: number;
        zoom?: number;
      }
) {
  const params = new URLSearchParams();

  if ("centerLng" in payload) {
    params.set("centerLng", String(payload.centerLng));
    params.set("centerLat", String(payload.centerLat));
    if (payload.zoom) {
      params.set("zoom", String(payload.zoom));
    }
  } else {
    params.set("mode", payload.mode);
    params.set("originId", payload.originId);
    params.set("destinationId", payload.destinationId);
    if (payload.waypointIds?.length) {
      params.set("waypointIds", payload.waypointIds.join(","));
    }
  }

  return resolveApiPath(`/api/conversations/${encodeURIComponent(conversationId)}/static-map?${params.toString()}`);
}
