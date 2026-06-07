export type ChatMessageCard = {
  kind: "journal_share" | "memory_share";
  title: string;
  subtitle?: string;
  summary: string;
  chips?: string[];
  href?: string;
};

export type Message = {
  id: string;
  role: "user" | "agent";
  text: string;
  createdAt: string;
  cards?: ChatMessageCard[];
};

export type ConversationSummary = {
  id: string;
  name: string;
  avatar: string;
  label: string;
  friendId: string;
  statusText: string;
  updatedAt: string;
  lastMessage: string;
};

export type ConversationDetail = {
  id: string;
  name: string;
  avatar: string;
  label: string;
  friendId: string;
  statusText: string;
  updatedAt: string;
  messages: Message[];
};

export type ConversationPayload = {
  summary: ConversationSummary;
  conversation: ConversationDetail;
};

export type BootstrapPayload = {
  runtime: {
    provider: string;
    model: string;
    configured: boolean;
  };
  quickPrompts: string[];
  conversations: ConversationSummary[];
  summary?: ConversationSummary;
  conversation?: ConversationDetail;
};

export type Place = {
  id: string;
  name: string;
  tag: string;
  stayMinutes: number;
  location: string;
  longitude: number;
  latitude: number;
};

export type Journey = {
  id: string;
  title: string;
  mode: TravelMode;
  originId: string;
  destinationId: string;
  waypointIds: string[];
};

export type TravelMode = "walking" | "driving" | "bicycling" | "electrobike";

export type TravelPlannerPayload = {
  conversation: {
    id: string;
    name: string;
    friendId: string;
  };
  city: string;
  description: string;
  preferredMode: TravelMode;
  places: Place[];
  journeys: Journey[];
  defaultPlan: Journey | null;
};

export type RouteStep = {
  instruction: string;
  road?: string;
  distance: number;
  duration: number;
};

export type RoutePoint = Place;

export type RouteCoordinate = {
  longitude: number;
  latitude: number;
};

export type TravelPlan = {
  provider: string;
  providerLabel: string;
  mode: TravelMode;
  modeLabel: string;
  distance: number;
  duration: number;
  points: RoutePoint[];
  steps: RouteStep[];
  pathCoordinates?: RouteCoordinate[];
};

export type NearbySearchQuery = {
  keyword: string;
  reason: string;
  radius?: number;
};

export type NearbySearchPlan = {
  provider?: string;
  title?: string;
  summary?: string;
  queries: NearbySearchQuery[];
};

export type NearbyShop = {
  id: string;
  name: string;
  address: string;
  type: string;
  queryKeyword?: string;
  distance: number;
  location: {
    lng: number;
    lat: number;
  };
};

export type NearbyRoutePoint = {
  id: string;
  name: string;
  tag: string;
  stayMinutes: number;
  location: string;
  longitude: number;
  latitude: number;
};

export type ExploreStop = {
  id: string;
  name: string;
  address: string;
  type: string;
  searchKeyword: string;
  dwellMinutes: number;
  nextActionAt?: string;
  selectionReason?: string;
  location: {
    location: string;
    longitude: number;
    latitude: number;
  };
};

export type ExploreTimelineItem = {
  index?: number;
  title?: string;
  timeLabel?: string;
  summary?: string;
  note?: string;
  locationName?: string;
  dwellMinutes?: number;
  arrivalTime?: string;
  leaveTime?: string;
  selectionReason?: string;
};

export type ExploreMeta = {
  planningStartTime?: string;
  dayEndTime?: string;
  completionReason?: string;
  feasibleStopCount?: number;
  developerMode?: boolean;
  phase?: "in_progress" | "completed";
  nextActionAt?: string;
  currentStopName?: string;
  currentStatusKey?: string;
  currentStatusLabel?: string;
  stopCount?: number;
  endedBy?: "time_limit" | "max_stops" | "no_candidates" | "after_20" | "completed";
  endedAt?: string;
};

export type TodayEvent = {
  title: string;
  prompt?: string;
  mode?: TravelMode;
  startLocation?: {
    name: string;
    longitude: number;
    latitude: number;
    location: string;
  };
  stops?: ExploreStop[];
  routeSegments?: Array<{
    id: string;
    provider: string;
    providerLabel: string;
    mode: TravelMode;
    modeLabel: string;
    from: {
      name: string;
      longitude: number;
      latitude: number;
      location: string;
    };
    to: {
      name: string;
      longitude: number;
      latitude: number;
      location: string;
    };
    distance: number;
    duration: number;
    steps: RouteStep[];
    pathCoordinates: RouteCoordinate[];
  }>;
  summary?: string;
  note?: string;
  timeline?: ExploreTimelineItem[];
  plan?: TravelPlan;
  nearbyShops?: NearbyShop[];
  planningStartTime?: string;
  dayEndTime?: string;
  completionReason?: string;
  meta?: ExploreMeta;
};

export type ExploreResult = {
  event: TodayEvent;
  plan: TravelPlan;
  summary: string;
  timeline: ExploreTimelineItem[];
  meta?: ExploreMeta;
  currentStop?: ExploreStop | null;
  nextActionAt?: string;
  isComplete?: boolean;
  canContinue?: boolean;
};
