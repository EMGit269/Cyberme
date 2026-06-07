"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import {
  createConversation,
  createExploreStepResult,
  getConversation,
  createNearbyRoutePlan,
  getAmapJsConfig,
  getBootstrap,
  getNearbySearchPlan,
  getTodayEvent,
  getTravelPlanner,
  saveTodayEvent,
  clearTodayEvent
} from "@/lib/api";
import { buildConversationSeed, getActiveConversationId, setActiveConversationId } from "@/lib/session";
import type { CyberAvatar } from "@/lib/cyberme";
import { getCyberMeProfile, saveJournalEntryFromTodayEvent } from "@/lib/cybermeApi";
import type {
  ExploreResult,
  NearbyRoutePoint,
  NearbySearchPlan,
  NearbyShop,
  TodayEvent,
  TravelPlan,
  TravelPlannerPayload,
  TravelMode
} from "@/lib/types";

type Props = {
  avatar: CyberAvatar;
  city: string;
  statusMood: string;
  statusTheme: string;
  statusKeywords: string[];
  statusSummary: string;
  fallbackCurrentPlace: string;
  fallbackNextPlace: string;
  fallbackWaypoints: Array<{ name: string; type: string }>;
  fallbackProgress: { current: number; total: number };
  fallbackTheme: string;
};

type ExplorerState = {
  conversationId: string;
  planner: TravelPlannerPayload | null;
  event: TodayEvent | null;
  plan: TravelPlan | null;
  nearbySearchPlan: NearbySearchPlan | null;
  nearbyShops: NearbyShop[];
};

type UserLocation = {
  lng: number;
  lat: number;
};

type VirtualStatusOption =
  | "准备出发"
  | "赶路中"
  | "探店中"
  | "喝咖啡中"
  | "阅读中"
  | "觅食中"
  | "休息中"
  | "逛展中"
  | "散步中"
  | "观景中"
  | "逛店中"
  | "运动中"
  | "夜游中"
  | "已收工";

type AgentLogItem = {
  id: string;
  label: string;
  detail: string;
};

type AMapJsConfig = {
  key: string;
  securityJsCode: string;
};

declare global {
  interface Window {
    AMap?: any;
    _AMapSecurityConfig?: {
      securityJsCode?: string;
    };
  }
}

const MAP_THEME = {
  style: "amap://styles/whitesmoke",
  routeOuter: "#fde68a",
  routeInner: "#111827",
  routeGlow: "#f59e0b"
};

const CITY_CENTERS: Record<string, [number, number]> = {
  "上海": [121.4737, 31.2304],
  "南京": [118.7969, 32.0603],
  "北京": [116.4074, 39.9042],
  "杭州": [120.1551, 30.2741],
  "深圳": [114.0579, 22.5431],
  "广州": [113.2644, 23.1291]
};

const initialState: ExplorerState = {
  conversationId: "",
  planner: null,
  event: null,
  plan: null,
  nearbySearchPlan: null,
  nearbyShops: []
};

function isInvalidPlaceName(value?: string | null) {
  if (typeof value !== "string") {
    return true;
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return true;
  }

  return /^[???s]+$/.test(trimmed);
}

function pickPlaceName(...candidates: Array<string | null | undefined>) {
  for (const candidate of candidates) {
    if (!isInvalidPlaceName(candidate)) {
      return candidate!.trim();
    }
  }

  return "";
}

function shouldStartWaypointReview(result: ExploreResult) {
  const phaseCompleted = result.event?.meta?.phase === "completed";
  const hasExplicitEnd = Boolean(result.event?.meta?.endedAt || result.event?.meta?.endedBy);
  const hasUpcomingAction = Boolean(result.nextActionAt || result.event?.meta?.nextActionAt);

  return Boolean(result.isComplete) && (phaseCompleted || hasExplicitEnd) && !result.canContinue && !hasUpcomingAction;
}

function normalizeStatusSummary(summary: string, status: string) {
  const trimmed = summary.trim();
  if (!trimmed) {
    return status === "已收工"
      ? "天色刚好，脚步也刚好。今天这条线走到这里，城市替你留住了最后一段余温。"
      : "路线已经接上，接下来只要顺着今天的节奏继续往前走。";
  }

  if (trimmed === "No more feasible next stop could be planned within today's time window.") {
    return "今天的路线在这里轻轻收尾。剩下的天光和风声，就当作这座城市替你保留的尾韵。";
  }

  return trimmed;
}

let amapLoaderPromise: Promise<any> | null = null;

function buildVisibleExplorePrompt(
  avatar: CyberAvatar,
  fallbackCurrentPlace: string,
  fallbackNextPlace: string,
  fallbackTheme: string
) {
  return [
    `和${avatar.display_name}一起出门探索。`,
    `从${fallbackCurrentPlace}出发，下一站考虑去${fallbackNextPlace}。`,
    `偏好主题：${fallbackTheme}。`,
    "帮我规划今天的城市探索。"
  ].join("");
}

function buildHiddenPersonaPrompt(avatar: CyberAvatar) {
  return [
    "以下内容来自用户在应用开头填写的人格量表与画像结果，请作为隐性偏好使用，不要在对外文案中复述这些提示来源。",
    `人格摘要：${avatar.persona_summary}。`,
    `城市偏好：${avatar.city_summary}。`,
    `表达与节奏：${avatar.tone_summary}。`
  ].join("");
}

function buildExploreRequestPrompt(visiblePrompt: string, avatar: CyberAvatar) {
  return `${buildHiddenPersonaPrompt(avatar)}\n\n用户当前探索指令：${visiblePrompt.trim()}`;
}

export function TodayMapExplorer({
  avatar,
  city,
  statusMood,
  statusTheme,
  statusKeywords,
  statusSummary,
  fallbackCurrentPlace,
  fallbackNextPlace,
  fallbackWaypoints,
  fallbackProgress,
  fallbackTheme
}: Props) {
  const router = useRouter();
  const [state, setState] = useState<ExplorerState>(initialState);
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [mapError, setMapError] = useState("");
  const [mapReady, setMapReady] = useState(false);
  const [userLocation, setUserLocation] = useState<UserLocation | null>(null);
  const [userLocationLabel, setUserLocationLabel] = useState("");
  const [developerMode, setDeveloperMode] = useState(false);
  const [agentStatus, setAgentStatus] = useState("待出发");
  const [agentLogs, setAgentLogs] = useState<AgentLogItem[]>([]);
  const mapElementRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<any>(null);
  const routePolylinesRef = useRef<any[]>([]);
  const routeMarkerOverlaysRef = useRef<any[]>([]);
  const nearbyMarkerOverlaysRef = useRef<any[]>([]);
  const userLocationOverlaysRef = useRef<any[]>([]);
  const virtualAvatarOverlaysRef = useRef<any[]>([]);

  useEffect(() => {
    setPrompt(
      buildVisibleExplorePrompt(avatar, fallbackCurrentPlace, fallbackNextPlace, fallbackTheme)
    );
  }, [avatar, fallbackCurrentPlace, fallbackNextPlace, fallbackTheme]);

  useEffect(() => {
    let cancelled = false;

    async function loadInitialState() {
      setBusy(true);
      setError("");

      try {
        const conversationId = await ensureConversation();
        if (!conversationId || cancelled) return;

        const [plannerPayload, todayPayload] = await Promise.all([
          getTravelPlanner(conversationId),
          getTodayEvent(conversationId)
        ]);

        if (cancelled) return;

        setState({
          conversationId,
          planner: plannerPayload,
          event: todayPayload.event,
          plan: todayPayload.event?.plan || null,
          nearbySearchPlan: null,
          nearbyShops: todayPayload.event?.nearbyShops || []
        });
      } catch (bootstrapError) {
        if (!cancelled) {
          setError(toErrorMessage(bootstrapError));
        }
      } finally {
        if (!cancelled) {
          setBusy(false);
        }
      }
    }

    void loadInitialState();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    void locateUser(false);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function resolveUserLocationLabel() {
      if (!userLocation) {
        setUserLocationLabel("");
        return;
      }

      try {
        const AMap = await loadAmapJsApi();
        await new Promise<void>((resolve) => {
          AMap.plugin(["AMap.Geocoder"], () => resolve());
        });

        const geocoder = new AMap.Geocoder({});
        const address = await new Promise<string>((resolve) => {
          geocoder.getAddress([userLocation.lng, userLocation.lat], (_status: string, result: any) => {
            resolve(result?.regeocode?.formattedAddress || "");
          });
        });

        if (!cancelled) {
          setUserLocationLabel(address || "我的当前位置");
        }
      } catch {
        if (!cancelled) {
          setUserLocationLabel("我的当前位置");
        }
      }
    }

    void resolveUserLocationLabel();
    return () => {
      cancelled = true;
    };
  }, [userLocation]);

  const routePoints = state.plan?.points?.length ? state.plan.points : [];
  const latestStop = state.event?.stops?.length ? state.event.stops[state.event.stops.length - 1] : null;
  const hasExplorationStarted = Boolean(state.event || routePoints.length);
  const routeMeta = state.plan
    ? `${state.plan.modeLabel} · ${formatDistance(state.plan.distance)} · ${formatDuration(state.plan.duration)}`
    : userLocation
      ? "实时位置"
      : `${city} · 城市探索`;
  const userCurrentPlace = pickPlaceName(
    userLocationLabel,
    userLocation ? "我的当前位置" : fallbackCurrentPlace
  );
  const virtualCurrentPlace = hasExplorationStarted
    ? (pickPlaceName(
        latestStop?.name,
        state.event?.meta?.currentStopName,
        routePoints[routePoints.length - 1]?.name,
        state.event?.startLocation?.name,
        routePoints[0]?.name
      ) || "探索中")
    : "尚未开始探索";
  const waypointNames = routePoints.length
    ? routePoints.slice(1).map((point) => point.name)
    : state.nearbyShops.length
      ? state.nearbyShops.slice(0, 6).map((shop) => shop.name)
      : fallbackWaypoints.map((point) => point.name);
  const virtualStatus = state.event?.meta?.currentStatusLabel || getVirtualStatus({
    latestStop,
    plan: state.plan,
    event: state.event,
    userLocation
  });
  const virtualAvatarLocation = latestStop?.location
    ? [latestStop.location.longitude, latestStop.location.latitude] as [number, number]
    : routePoints.length > 1
      ? [routePoints[routePoints.length - 1].longitude, routePoints[routePoints.length - 1].latitude] as [number, number]
        : state.event?.startLocation
          ? [state.event.startLocation.longitude, state.event.startLocation.latitude] as [number, number]
          : userLocation
            ? [userLocation.lng, userLocation.lat] as [number, number]
            : null;
  const mapCenter = useMemo<[number, number]>(() => {
    if (virtualAvatarLocation) {
      return virtualAvatarLocation;
    }
    if (state.nearbyShops[0]?.location) {
      return [state.nearbyShops[0].location.lng, state.nearbyShops[0].location.lat];
    }
    if (userLocation) {
      return [userLocation.lng, userLocation.lat];
    }
    return CITY_CENTERS[city] || CITY_CENTERS["上海"];
  }, [city, state.nearbyShops, userLocation, virtualAvatarLocation]);
  const summary =
    state.event?.summary ||
    state.event?.note ||
    state.nearbySearchPlan?.summary ||
    (userLocation
      ? `当前位置已同步，接下来可以直接开始探索。`
      : `定位后即可开始探索。`);
  const statusCardSummary = normalizeStatusSummary(state.event?.summary || state.event?.note || statusSummary, virtualStatus);

  useEffect(() => {
    let cancelled = false;

    async function renderMap() {
      const container = mapElementRef.current;
      if (!container) return;

      try {
        const map = await ensureMap(container, mapInstanceRef);
        if (cancelled) return;

        clearMapOverlays(routePolylinesRef);
        clearMapOverlays(routeMarkerOverlaysRef);
        clearMapOverlays(nearbyMarkerOverlaysRef);
        clearMapOverlays(userLocationOverlaysRef);
        clearMapOverlays(virtualAvatarOverlaysRef);

        const overlays: any[] = [];
        const AMap = window.AMap;
        if (!AMap) {
          throw new Error("高德地图初始化失败");
        }

        if (userLocation) {
          const userMarker = new AMap.Marker({
            position: [userLocation.lng, userLocation.lat],
            title: "我的位置",
            anchor: "center",
            content: '<div class="map-marker map-marker-user"></div>'
          });
          const userCircle = new AMap.Circle({
            center: [userLocation.lng, userLocation.lat],
            radius: 90,
            strokeColor: MAP_THEME.routeGlow,
            strokeOpacity: 0.35,
            strokeWeight: 2,
            fillColor: "#fde68a",
            fillOpacity: 0.2
          });
          userLocationOverlaysRef.current = [userMarker, userCircle];
          map.add(userLocationOverlaysRef.current);
          overlays.push(...userLocationOverlaysRef.current);
        }

        if (virtualAvatarLocation) {
          const virtualAvatarMarker = new AMap.Marker({
            position: virtualAvatarLocation,
            title: avatar.display_name,
            anchor: "bottom-center",
            content: `
              <div class="map-avatar-marker">
                <div class="map-avatar-marker-image">
                  <img src="${escapeAttribute(avatar.avatar_image)}" alt="${escapeAttribute(avatar.display_name)}" />
                </div>
                <span>${escapeHtml(avatar.display_name)}</span>
              </div>
            `
          });
          virtualAvatarOverlaysRef.current = [virtualAvatarMarker];
          map.add(virtualAvatarOverlaysRef.current);
          overlays.push(...virtualAvatarOverlaysRef.current);
        }

        if (routePoints.length > 1) {
          const markers = routePoints.slice(1).map((point, index) =>
            new AMap.Marker({
              position: [point.longitude, point.latitude],
              title: point.name,
              anchor: "center",
              label: {
                direction: "right",
                offset: new AMap.Pixel(18, -6),
                content: `<div class="amap-marker-label">第${index + 1}站 · ${escapeHtml(point.name)}</div>`
              }
            })
          );
          routeMarkerOverlaysRef.current = markers;
          map.add(markers);
          overlays.push(...markers);
        }

        if (state.nearbyShops.length) {
          const nearbyMarkers = state.nearbyShops
            .filter((shop) => shop.location)
            .map((shop) => new AMap.Marker({
              position: [shop.location.lng, shop.location.lat],
              title: shop.name,
              anchor: "bottom-center",
              content: '<div class="map-marker map-marker-route"></div>'
            }));
          nearbyMarkerOverlaysRef.current = nearbyMarkers;
          map.add(nearbyMarkers);
          overlays.push(...nearbyMarkers);
        }

        if (state.plan?.pathCoordinates?.length && state.plan.pathCoordinates.length > 1) {
          const path = state.plan.pathCoordinates.map((point) => [point.longitude, point.latitude]);
          const glowLine = new AMap.Polyline({
            path,
            strokeColor: MAP_THEME.routeGlow,
            strokeWeight: 12,
            strokeOpacity: 0.18,
            lineJoin: "round",
            lineCap: "round",
            zIndex: 9
          });
          const outerLine = new AMap.Polyline({
            path,
            strokeColor: MAP_THEME.routeOuter,
            strokeWeight: 8,
            strokeOpacity: 0.92,
            lineJoin: "round",
            lineCap: "round",
            zIndex: 10
          });
          const innerLine = new AMap.Polyline({
            path,
            strokeColor: MAP_THEME.routeInner,
            strokeWeight: 4,
            strokeOpacity: 0.96,
            lineJoin: "round",
            lineCap: "round",
            zIndex: 11
          });
          routePolylinesRef.current = [glowLine, outerLine, innerLine];
          map.add(routePolylinesRef.current);
          overlays.push(...routePolylinesRef.current);
        }

        if (overlays.length) {
          map.setFitView(overlays, false, [60, 60, 120, 60], 14);
        } else {
          map.setCenter(mapCenter);
          map.setZoom(userLocation ? 15 : 13);
        }

        setMapReady(true);
        setMapError("");
      } catch (renderError) {
        if (!cancelled) {
          setMapReady(false);
          setMapError(toErrorMessage(renderError));
        }
      }
    }

    void renderMap();
    return () => {
      cancelled = true;
    };
  }, [avatar.avatar_image, avatar.display_name, mapCenter, routePoints, state.nearbyShops, state.plan?.pathCoordinates, userLocation, virtualAvatarLocation]);

  useEffect(() => {
    return () => {
      clearMapOverlays(routePolylinesRef);
      clearMapOverlays(routeMarkerOverlaysRef);
      clearMapOverlays(nearbyMarkerOverlaysRef);
      clearMapOverlays(userLocationOverlaysRef);
      clearMapOverlays(virtualAvatarOverlaysRef);
      if (mapInstanceRef.current?.destroy) {
        mapInstanceRef.current.destroy();
      }
      mapInstanceRef.current = null;
    };
  }, []);

  async function ensureConversation() {
    const activeId = getActiveConversationId();
    if (activeId) {
      try {
        const payload = await getConversation(activeId);
        if (payload?.conversation?.id) {
          setActiveConversationId(payload.conversation.id);
          return payload.conversation.id;
        }
      } catch {
        // Ignore stale local ids and continue to bootstrap/create a fresh conversation.
      }
    }

    const bootstrapPayload = await getBootstrap();
    const bootstrapId = bootstrapPayload.conversation?.id || bootstrapPayload.conversations?.[0]?.id || "";
    if (bootstrapId) {
      setActiveConversationId(bootstrapId);
      return bootstrapId;
    }

    const seed = buildConversationSeed();
    if (!seed) return "";

    const created = await createConversation({
      friendId: seed.friendId,
      label: seed.label,
      name: seed.name,
      avatar: seed.avatar,
      statusText: seed.statusText
    });

    setActiveConversationId(created.conversation.id);
    return created.conversation.id;
  }

  async function locateUser(showErrors = true) {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      if (showErrors) {
        setError("当前浏览器不支持定位。");
      }
      return null;
    }

    try {
      const position = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 300000
        });
      });
      const nextLocation = {
        lng: position.coords.longitude,
        lat: position.coords.latitude
      };
      setUserLocation(nextLocation);
      setAgentStatus("位置已更新");
      pushAgentLog("位置已更新", `当前位置已更新到 ${nextLocation.lng.toFixed(4)}, ${nextLocation.lat.toFixed(4)}`);
      return nextLocation;
    } catch (locationError) {
      if (showErrors) {
        setError(toErrorMessage(locationError) || "定位失败，请检查浏览器权限。");
      }
      return null;
    }
  }

  async function handleRunExplore() {
    if (!state.conversationId || !prompt.trim()) return;

    setBusy(true);
    setError("");
      setAgentStatus("准备探索");
    try {
      setAgentStatus("鍑嗗鎺㈢储");
      const plannerMode = state.plan?.mode || state.planner?.preferredMode || "walking";
      const effectivePrompt = buildExploreRequestPrompt(prompt, avatar);
      let currentEvent = state.event;
      let currentLocation = userLocation;
      let autoStepCount = 0;

      while (true) {
        const continueFromSaved = Boolean(
          currentEvent?.meta?.phase === "in_progress"
          && currentEvent?.prompt?.trim()
          && currentEvent.prompt.trim() === effectivePrompt
        );

        let result: ExploreResult;
        if (continueFromSaved) {
          if (developerMode && autoStepCount > 0) {
            pushAgentLog(
              "时间已到",
              `模拟时间推进到 ${formatClock(currentEvent?.meta?.nextActionAt || "")}，立刻从当前虚拟地点继续。`
            );
          } else {
            pushAgentLog("继续出发", "从当前位置继续安排接下来的行程。");
          }

          result = await createExploreStepResult(state.conversationId, {
            prompt: effectivePrompt,
            continueFromSaved: true,
            developerMode,
            mode: plannerMode,
            minStops: 3,
            maxCandidatesPerSearch: 6,
            maxStops: 7,
            searchRadius: 3000
          });
        } else {
          pushAgentLog("开始探索", "先确认当前位置，再生成接下来的去处安排。");
          const nextLocation = currentLocation || (await locateUser(true));
          if (!nextLocation) {
            throw new Error("请先定位到你的当前位置，再开始地图探索。");
          }

          currentLocation = nextLocation;
          const exploreLocation = {
            name: "我的当前位置",
            longitude: nextLocation.lng,
            latitude: nextLocation.lat,
            location: `${nextLocation.lng},${nextLocation.lat}`
          };

          const { planningStartTime, dayEndTime } = buildExploreWindow(developerMode);
          result = await createExploreStepResult(state.conversationId, {
            prompt: effectivePrompt,
            developerMode,
            mode: plannerMode,
            currentLocation: exploreLocation,
            planningStartTime,
            dayEndTime,
            minStops: 3,
            maxCandidatesPerSearch: 6,
            maxStops: 7,
            searchRadius: 3000
          });
        }

        await persistExploreResult(result);
        currentEvent = result.event;
        setState((current) => ({
          ...current,
          event: result.event,
          plan: result.plan,
          nearbyShops: result.event.nearbyShops || current.nearbyShops
        }));
        setAgentStatus(result.isComplete ? "探索完成" : "行程已更新");
        pushAgentLog(
          result.isComplete ? "探索完成" : "下一站已确定",
          result.currentStop
            ? `${result.currentStop.name}，停留至 ${formatClock(result.currentStop.nextActionAt || result.nextActionAt || "")}${result.nextActionAt ? "，稍后可以从这里继续出发。" : ""}`
            : (result.summary || "当前没有可继续的落脚点。")
        );

        if (shouldStartWaypointReview(result)) {
          router.push("/journal/today?start=waypoint");
          break;
        }

        if (!developerMode || !result.canContinue) {
          break;
        }

        autoStepCount += 1;
        if (autoStepCount >= 12) {
          pushAgentLog("行程已暂停", "本轮行程已暂停，可以稍后继续。");
          break;
        }
      }
    } catch (exploreError) {
      setAgentStatus("探索失败");
      pushAgentLog("探索失败", toErrorMessage(exploreError));
      pushAgentLog("鎺㈢储澶辫触", toErrorMessage(exploreError));
    } finally {
      setBusy(false);
    }
  }

  async function persistExploreResult(result: ExploreResult) {
    try {
      await saveTodayEvent(state.conversationId, result.event);
      const profile = getCyberMeProfile();
      saveJournalEntryFromTodayEvent({
        userId: profile.persona?.user_id,
        avatarName: avatar.display_name,
        city,
        conversationId: state.conversationId,
        event: result.event
      });
    } catch {
      // Keep inline state even if persistence fails.
    }
  }

  async function handleNearbySearch() {
    if (!state.conversationId) return;

    setBusy(true);
    setError("");

    try {
      setAgentStatus("搜索附近店铺");
      pushAgentLog("人格检索", "正在根据当前人物特征生成搜索词并查询附近店铺。");
      const center = getNearbySearchCenter(state.plan, userLocation);
      if (!center) {
        throw new Error("请先定位，或先生成一条路线。");
      }

      const searchPlan = await getNearbySearchPlan(state.conversationId);
      const queries = searchPlan.queries || [];
      if (!queries.length) {
        throw new Error("当前没有可用的人格搜索词。");
      }

      const AMap = await loadAmapJsApi();
      const collected = await searchNearbyPois(AMap, center, queries);
      const displayedShops = pickDisplayedNearbyShops(collected);

      setState((current) => ({
        ...current,
        nearbySearchPlan: searchPlan,
        nearbyShops: displayedShops
      }));
      setAgentStatus("店铺已更新");
      pushAgentLog("店铺已更新", `已在地图上放置 ${displayedShops.length} 个候选店铺点位。`);
    } catch (searchError) {
      setError(toErrorMessage(searchError));
      setAgentStatus("搜索失败");
      pushAgentLog("搜索失败", toErrorMessage(searchError));
    } finally {
      setBusy(false);
    }
  }

  async function handleRandomRoutePlan() {
    if (!state.conversationId) return;

    setBusy(true);
    setError("");

    try {
      setAgentStatus("规划路线");
      pushAgentLog("路线规划", "正在把候选店铺重排后生成路线。");
      const originLocation = userLocation || (await locateUser(true));
      if (!originLocation) {
        throw new Error("请先定位后再规划随机路线。");
      }

      const candidateStops = state.nearbyShops
        .map((shop, index) => toNearbyRoutePoint(shop, index))
        .filter(Boolean) as NearbyRoutePoint[];

      if (!candidateStops.length) {
        throw new Error("请先按人物性格搜索附近店铺。");
      }

      const selectedStops = shuffle(candidateStops).slice(0, Math.min(4, candidateStops.length));
      const origin: NearbyRoutePoint = {
        id: "my_location",
        name: "我的位置",
        tag: "出发点",
        stayMinutes: 0,
        location: `${originLocation.lng},${originLocation.lat}`,
        longitude: originLocation.lng,
        latitude: originLocation.lat
      };

      const payload = await createNearbyRoutePlan(state.conversationId, {
        mode: (state.plan?.mode || state.planner?.preferredMode || "walking") as TravelMode,
        origin,
        stops: selectedStops
      });

      setState((current) => ({
        ...current,
        plan: payload.plan
      }));
      setAgentStatus("路线已生成");
      pushAgentLog("路线已生成", `${payload.plan.points.length} 个站点，${formatDistance(payload.plan.distance)}。`);
    } catch (routeError) {
      setError(toErrorMessage(routeError));
      setAgentStatus("规划失败");
      pushAgentLog("规划失败", toErrorMessage(routeError));
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveTodayEvent() {
    if (!state.conversationId || !state.plan) {
      setError("请先生成一条可保存的路线。");
      return;
    }

    setBusy(true);
    setError("");

    try {
      const payload: TodayEvent = {
        ...(state.event || {}),
        title: state.event?.title || `${state.planner?.conversation?.name || "CyberMe"} 的今日路线`, 
        summary: state.event?.summary || `已生成 ${state.plan.modeLabel} 路线，覆盖 ${state.plan.points.length} 个站点。`, 
        note: state.event?.note || state.planner?.description,
        mode: state.plan.mode,
        plan: state.plan,
        nearbyShops: state.nearbyShops,
        timeline: state.event?.timeline || []
      };
      const saved = await saveTodayEvent(state.conversationId, payload);
      const profile = getCyberMeProfile();
      saveJournalEntryFromTodayEvent({
        userId: profile.persona?.user_id,
        avatarName: avatar.display_name,
        city,
        conversationId: state.conversationId,
        event: saved.event
      });
      setState((current) => ({
        ...current,
        event: saved.event
      }));
      setAgentStatus("已保存");
      pushAgentLog("今日事件已保存", "当前路线和店铺结果已保存。");
    } catch (saveError) {
      setError(toErrorMessage(saveError));
      setAgentStatus("保存失败");
      pushAgentLog("保存失败", toErrorMessage(saveError));
    } finally {
      setBusy(false);
    }
  }

  async function handleResetTodayExplore() {
    if (!state.conversationId) return;

    setBusy(true);
    setError("");

    try {
      await clearTodayEvent(state.conversationId);
      setState((current) => ({
        ...current,
        event: null,
        plan: null,
        nearbySearchPlan: null,
        nearbyShops: []
      }));
      setAgentLogs([]);
      setAgentStatus("待出发");
      setPrompt(buildVisibleExplorePrompt(avatar, fallbackCurrentPlace, fallbackNextPlace, fallbackTheme));
    } catch (resetError) {
      setError(toErrorMessage(resetError));
    } finally {
      setBusy(false);
    }
  }

  function handleRestoreTodayEvent() {
    if (!state.event?.plan) {
      setError("当前还没有已保存的今日事件。");
      return;
    }

    setError("");
    setState((current) => ({
      ...current,
      plan: current.event?.plan || current.plan,
      nearbyShops: current.event?.nearbyShops || current.nearbyShops
    }));
    setAgentStatus("已恢复");
    pushAgentLog("???????", "????????????????????");
  }

  function pushAgentLog(label: string, detail: string) {
    setAgentLogs((current) => [
      {
        id: `${Date.now()}_${current.length}`,
        label,
        detail
      },
      ...current
    ].slice(0, 24));
  }

  return (
    <section className="dashboard-card map-explorer-card">
      <div className="card-heading">
        <h2>{"城市地图"}</h2>
      </div>

      <div className="map-agent-panel">
        <label className="field-label" htmlFor="today-map-prompt">
          {"探索偏好"}
        </label>
        <textarea
          id="today-map-prompt"
          className="text-input textarea"
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          placeholder={"输入你想去的区域、节奏和偏好的店铺类型。"}
        />
        <label className="field-label" style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <input
            type="checkbox"
            checked={developerMode}
            onChange={(event) => setDeveloperMode(event.target.checked)}
          />
          <span>{"开发者模式：固定从 08:00 开始，并在到达下一时间点后自动续跑"}</span>
        </label>
        {error ? <p className="console-error">{error}</p> : null}
        <div className="map-agent-actions">
          <button className="primary-button" type="button" onClick={() => void handleRunExplore()} disabled={busy || !state.conversationId}>
            {busy ? "生成中..." : "开始地图探索"}
          </button>
          <button className="secondary-button" type="button" onClick={() => void handleResetTodayExplore()} disabled={busy || !state.conversationId}>
            {"重置今日探索"}
          </button>
          <Link
            className={state.conversationId ? "secondary-button" : "secondary-button is-disabled"}
            href={state.conversationId ? `/map?conversationId=${encodeURIComponent(state.conversationId)}` : "/map"}
          >
            {"查看完整地图"}
          </Link>
        </div>
      </div>

      <div className={mapReady ? "mini-map live-map is-live" : "mini-map live-map is-loading"}>
        <div className="live-map-canvas" ref={mapElementRef} />
        {!mapReady ? (
          <>
            <div className="map-route" />
            <span className="map-dot dot-a" />
            <span className="map-dot dot-b" />
            <span className="map-dot dot-c" />
          </>
        ) : null}

        <div className="map-overlay-copy">
          <strong>{routeMeta}</strong>
          <p>{virtualStatus}</p>
          {mapError ? <span>{"地图暂时无法加载，当前先展示路线摘要。"}</span> : null}
        </div>
      </div>

      <div className="map-summary-card">
        <div className="map-summary-head">
          <div>
            <p className="map-summary-kicker">{"当前概况"}</p>
            <h3>{virtualStatus}</h3>
          </div>
          <div className="map-summary-badges">
            <span className="map-summary-badge">{routeMeta}</span>
            <span className="map-summary-badge is-soft">{statusMood}</span>
          </div>
        </div>

        <div className="map-summary-section">
          <span className="map-summary-section-label">{"今日主题"}</span>
          <div className="map-summary-theme-card">
            <strong>{statusTheme}</strong>
            <p>{statusCardSummary}</p>
          </div>
        </div>

        {statusKeywords.length ? (
          <div className="map-summary-section">
            <span className="map-summary-section-label">{"今日关键词"}</span>
            <div className="waypoint-list compact">
              {statusKeywords.map((keyword) => (
                <span className="tag-pill" key={keyword}>
                  {keyword}
                </span>
              ))}
            </div>
          </div>
        ) : null}

        <div className="map-summary-grid">
          <InfoItem label={`${avatar.display_name || "虚拟人物"}地点`} value={virtualCurrentPlace} />
          <InfoItem label={"用户位置"} value={userCurrentPlace} />
        </div>

        {waypointNames.length ? (
          <div className="map-summary-section">
            <span className="map-summary-section-label">{"沿途节点"}</span>
            <div className="waypoint-list compact">
              {waypointNames.map((name) => (
                <span className="tag-pill" key={name}>
                  {name}
                </span>
              ))}
            </div>
          </div>
        ) : null}

        <p className="map-summary-copy">{statusCardSummary}</p>

        {mapError ? (
          <p className="map-summary-alert">{"地图暂时无法加载，当前先展示路线概况与地点摘要。"}</p>
        ) : null}
      </div>
    </section>
  );
}

function InfoItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="info-item map-summary-item">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function clearMapOverlays(overlaysRef: MutableRefObject<any[]>) {
  overlaysRef.current.forEach((overlay) => overlay?.setMap?.(null));
  overlaysRef.current = [];
}

async function loadAmapJsApi() {
  if (typeof window === "undefined") {
    throw new Error("地图仅支持在浏览器中加载");
  }

  if (window.AMap) {
    return window.AMap;
  }

  if (!amapLoaderPromise) {
    amapLoaderPromise = getAmapJsConfig().then((config: AMapJsConfig) => {
      if (!config?.key || !config?.securityJsCode) {
        throw new Error("高德 JS API 未配置");
      }

      window._AMapSecurityConfig = {
        securityJsCode: config.securityJsCode
      };

      return new Promise((resolve, reject) => {
        const existing = document.querySelector<HTMLScriptElement>("script[data-amap-js='true']");
        if (existing) {
          if (window.AMap) {
            resolve(window.AMap);
            return;
          }
          existing.addEventListener("load", () => resolve(window.AMap), { once: true });
          existing.addEventListener("error", () => reject(new Error("高德地图脚本加载失败")), { once: true });
          return;
        }

        const script = document.createElement("script");
        script.dataset.amapJs = "true";
        script.src = `https://webapi.amap.com/maps?v=2.0&key=${encodeURIComponent(config.key)}`;
        script.async = true;
        script.onload = () => resolve(window.AMap);
        script.onerror = () => reject(new Error("高德地图脚本加载失败"));
        document.head.appendChild(script);
      });
    });
  }

  return amapLoaderPromise;
}

async function ensureMap(container: HTMLDivElement, mapInstanceRef: MutableRefObject<any>) {
  const AMap = await loadAmapJsApi();
  if (mapInstanceRef.current) {
    return mapInstanceRef.current;
  }

  mapInstanceRef.current = new AMap.Map(container, {
    resizeEnable: true,
    zoom: 13,
    viewMode: "2D",
    mapStyle: MAP_THEME.style
  });

  return mapInstanceRef.current;
}

async function searchNearbyPois(AMap: any, center: [number, number], queries: NearbySearchPlan["queries"]) {
  await new Promise<void>((resolve) => {
    AMap.plugin(["AMap.PlaceSearch"], () => resolve());
  });

  const placeSearch = new AMap.PlaceSearch({
    pageSize: 8,
    pageIndex: 1
  });

  const collected: NearbyShop[] = [];
  const seen = new Set<string>();

  for (const query of queries) {
    // eslint-disable-next-line no-await-in-loop
    const pois = await new Promise<any[]>((resolve) => {
      placeSearch.searchNearBy(query.keyword, center, query.radius || 3000, (_status: string, result: any) => {
        resolve(result?.poiList?.pois || []);
      });
    });

    pois.forEach((poi) => {
      const lng = Number(poi?.location?.lng);
      const lat = Number(poi?.location?.lat);
      if (!Number.isFinite(lng) || !Number.isFinite(lat)) return;

      const dedupeKey = `${poi.id || ""}_${poi.name || ""}_${poi.address || ""}`;
      if (seen.has(dedupeKey)) return;

      seen.add(dedupeKey);
      collected.push({
        id: poi.id || dedupeKey,
        name: poi.name || query.keyword,
        address: poi.address || poi.pname || "",
        type: poi.type || query.keyword,
        queryKeyword: query.keyword,
        distance: Number(poi.distance || 0),
        location: {
          lng,
          lat
        }
      });
    });
  }

  return collected;
}

function getNearbySearchCenter(plan: TravelPlan | null, userLocation: UserLocation | null): [number, number] | null {
  if (plan?.points?.length) {
    const sum = plan.points.reduce(
      (acc, point) => ({
        longitude: acc.longitude + point.longitude,
        latitude: acc.latitude + point.latitude
      }),
      { longitude: 0, latitude: 0 }
    );
    return [sum.longitude / plan.points.length, sum.latitude / plan.points.length];
  }

  if (userLocation) {
    return [userLocation.lng, userLocation.lat];
  }

  return null;
}

function shuffle<T>(items: T[]) {
  const next = [...items];
  for (let index = next.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [next[index], next[randomIndex]] = [next[randomIndex], next[index]];
  }
  return next;
}

function pickDisplayedNearbyShops(shops: NearbyShop[]) {
  if (shops.length <= 2) return shops;
  const maxCount = Math.min(6, shops.length);
  const minCount = Math.min(2, maxCount);
  const count = Math.floor(Math.random() * (maxCount - minCount + 1)) + minCount;
  return shuffle(shops).slice(0, count);
}

function toNearbyRoutePoint(shop: NearbyShop, index: number): NearbyRoutePoint | null {
  const longitude = Number(shop?.location?.lng);
  const latitude = Number(shop?.location?.lat);
  if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) {
    return null;
  }

  return {
    id: shop.id || `nearby_${index + 1}`,
    name: shop.name || `店铺 ${index + 1}`,
    tag: shop.type || shop.queryKeyword || "附近店铺",
    stayMinutes: 20,
    location: `${longitude},${latitude}`,
    longitude,
    latitude
  };
}

function formatClock(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" });
}

function formatDistance(value: number) {
  const num = Number(value || 0);
  if (!Number.isFinite(num) || num <= 0) return "-";
  if (num >= 1000) return `${(num / 1000).toFixed(1)} km`;
  return `${Math.round(num)} m`;
}

function getVirtualStatus({
  latestStop,
  plan,
  event,
  userLocation
}: {
  latestStop: {
    type?: string;
    searchKeyword?: string;
    name?: string;
    dwellMinutes?: number;
  } | null;
  plan: TravelPlan | null;
  event: TodayEvent | null;
  userLocation: UserLocation | null;
}): VirtualStatusOption {
  if (event?.meta?.phase === "completed") {
    return "已收工";
  }

  const source = `${latestStop?.type || ""} ${latestStop?.searchKeyword || ""} ${latestStop?.name || ""}`.toLowerCase();
  if (source.includes("咖啡")) return "喝咖啡中";
  if (source.includes("书")) return "阅读中";
  if (source.includes("餐") || source.includes("小吃") || source.includes("甜品") || source.includes("奶茶")) return "觅食中";
  if (source.includes("展") || source.includes("美术馆") || source.includes("博物馆")) return "逛展中";
  if (source.includes("公园")) return "散步中";
  if (source.includes("江") || source.includes("河") || source.includes("湖") || source.includes("海")) return "观景中";
  if (source.includes("商场") || source.includes("市集") || source.includes("mall")) return "逛店中";
  if (source.includes("健身") || source.includes("运动") || source.includes("球")) return "运动中";
  if (source.includes("酒吧") || source.includes("live") || source.includes("夜")) return "夜游中";
  if (latestStop?.dwellMinutes && latestStop.dwellMinutes >= 45) return "休息中";
  if (latestStop) return "探店中";
  if (plan?.mode === "bicycling" || plan?.mode === "electrobike") return "赶路中";
  if (plan?.mode === "walking" || plan?.mode === "driving") return "赶路中";
  if (userLocation) return "准备出发";
  return "准备出发";
}

function buildExploreWindow(developerMode = false) {
  const planningStart = new Date();
  if (developerMode) {
    planningStart.setHours(8, 0, 0, 0);
  }
  const dayEnd = new Date(planningStart);
  dayEnd.setHours(20, 0, 0, 0);
  return {
    planningStartTime: planningStart.toISOString(),
    dayEndTime: dayEnd.toISOString()
  };
}

function formatDuration(value: number) {
  const num = Number(value || 0);
  if (!Number.isFinite(num) || num <= 0) return "-";
  const minutes = Math.round(num / 60);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (minutes < 60) return `${minutes} 分钟`;
  return rest ? `${hours} 小时 ${rest} 分钟` : `${hours} 小时`;
}

function escapeHtml(text: string) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function escapeAttribute(text: string) {
  return escapeHtml(text);
}

function toErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "请求失败";
}
