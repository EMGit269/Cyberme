"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import {
  createConversation,
  createExploreStepResult,
  createNearbyRoutePlan,
  getAmapJsConfig,
  getBootstrap,
  getNearbySearchPlan,
  getTodayEvent,
  getTravelPlanner,
  saveTodayEvent
} from "@/lib/api";
import { buildConversationSeed, getActiveConversationId, setActiveConversationId } from "@/lib/session";
import type { CyberAvatar } from "@/lib/cyberme";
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
  上海: [121.4737, 31.2304],
  南京: [118.7969, 32.0603],
  北京: [116.4074, 39.9042],
  杭州: [120.1551, 30.2741],
  深圳: [114.0579, 22.5431],
  广州: [113.2644, 23.1291]
};

const initialState: ExplorerState = {
  conversationId: "",
  planner: null,
  event: null,
  plan: null,
  nearbySearchPlan: null,
  nearbyShops: []
};

let amapLoaderPromise: Promise<any> | null = null;

export function TodayMapExplorer({
  avatar,
  city,
  fallbackCurrentPlace,
  fallbackNextPlace,
  fallbackWaypoints,
  fallbackProgress,
  fallbackTheme
}: Props) {
  const [state, setState] = useState<ExplorerState>(initialState);
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [mapError, setMapError] = useState("");
  const [mapReady, setMapReady] = useState(false);
  const [userLocation, setUserLocation] = useState<UserLocation | null>(null);
  const [agentStatus, setAgentStatus] = useState("空闲");
  const [agentLogs, setAgentLogs] = useState<AgentLogItem[]>([]);
  const mapElementRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<any>(null);
  const routePolylinesRef = useRef<any[]>([]);
  const routeMarkerOverlaysRef = useRef<any[]>([]);
  const nearbyMarkerOverlaysRef = useRef<any[]>([]);
  const userLocationOverlaysRef = useRef<any[]>([]);

  useEffect(() => {
    setPrompt(
      `请从我当前定位出发，为${avatar.display_name}生成一条今天的城市探索路线，偏好${fallbackCurrentPlace}、${fallbackNextPlace}这样的地点，主题是：${fallbackTheme}。优先围绕我所在位置附近规划，不要默认以上海或其他固定城市作为起点。`
    );
  }, [avatar.display_name, fallbackCurrentPlace, fallbackNextPlace, fallbackTheme]);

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

  const routePoints = state.plan?.points?.length ? state.plan.points : [];
  const latestStop = state.event?.stops?.length ? state.event.stops[state.event.stops.length - 1] : null;
  const explorationInProgress = state.event?.meta?.phase === "in_progress";
  const routeMeta = state.plan
    ? `${state.plan.modeLabel} · ${formatDistance(state.plan.distance)} · ${formatDuration(state.plan.duration)}`
    : userLocation
      ? "实时位置 · 等待规划"
      : `${city} · 城市探索`;
  const currentPlace = routePoints[0]?.name || (userLocation ? "我的当前位置" : fallbackCurrentPlace);
  const nextPlace = routePoints[1]?.name || (userLocation ? "等待生成下一站" : fallbackNextPlace);
  const waypointNames = routePoints.length
    ? routePoints.map((point) => point.name)
    : state.nearbyShops.length
      ? state.nearbyShops.slice(0, 6).map((shop) => shop.name)
      : fallbackWaypoints.map((point) => point.name);
  const progressLabel = state.plan?.points?.length
    ? `路线 ${state.plan.points.length} 站`
    : `探索 ${fallbackProgress.current} / ${fallbackProgress.total}`;
  const displayCurrentPlace = latestStop?.name || routePoints[routePoints.length - 1]?.name || currentPlace;
  const displayNextPlace = state.event?.meta?.phase === "completed"
    ? "探索完成"
    : state.event?.meta?.nextActionAt
      ? `停留至 ${formatClock(state.event.meta.nextActionAt)}`
      : nextPlace;
  const stepProgressLabel = typeof state.event?.meta?.stopCount === "number"
    ? `已走 ${state.event.meta.stopCount} 站`
    : progressLabel;
  const visualSummaryItems = [
    userLocation ? "已定位" : "未定位",
    state.nearbySearchPlan?.queries?.length ? `${state.nearbySearchPlan.queries.length} 组搜索词` : "",
    state.nearbyShops.length ? `${state.nearbyShops.length} 家店铺` : "",
    state.plan ? `${state.plan.points.length} 个站点` : ""
  ].filter(Boolean);
  const mapCenter = useMemo<[number, number]>(() => {
    if (routePoints[0]) {
      return [routePoints[0].longitude, routePoints[0].latitude];
    }
    if (state.nearbyShops[0]?.location) {
      return [state.nearbyShops[0].location.lng, state.nearbyShops[0].location.lat];
    }
    if (userLocation) {
      return [userLocation.lng, userLocation.lat];
    }
    return CITY_CENTERS[city] || CITY_CENTERS["上海"];
  }, [city, routePoints, state.nearbyShops, userLocation]);
  const summary =
    state.event?.summary ||
    state.event?.note ||
    state.nearbySearchPlan?.summary ||
    (userLocation
      ? `已定位到你在 ${city} 的当前位置，可以直接按人物性格搜索附近店铺并规划路线。`
      : `当前只显示 ${city} 的城市底图，不再预载默认路线。定位后可以直接开始探索。`);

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

        const overlays: any[] = [];
        const AMap = window.AMap;
        if (!AMap) {
          throw new Error("高德地图初始化失败");
        }

        if (userLocation) {
          const avatarMarkup = `
            <div class="map-avatar-marker">
              <img src="${escapeAttribute(avatar.avatar_image)}" alt="${escapeAttribute(avatar.display_name)}" />
              <span>我</span>
            </div>
          `;
          const userMarker = new AMap.Marker({
            position: [userLocation.lng, userLocation.lat],
            title: "我的位置",
            anchor: "center",
            content: avatarMarkup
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

        if (routePoints.length) {
          const markers = routePoints.map((point, index) =>
            new AMap.Marker({
              position: [point.longitude, point.latitude],
              title: point.name,
              anchor: "center",
              label: {
                direction: "top",
                content: `<div class="amap-marker-label">${index + 1}. ${escapeHtml(point.name)}</div>`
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
  }, [avatar.avatar_image, avatar.display_name, mapCenter, routePoints, state.nearbyShops, state.plan?.pathCoordinates, userLocation]);

  useEffect(() => {
    return () => {
      clearMapOverlays(routePolylinesRef);
      clearMapOverlays(routeMarkerOverlaysRef);
      clearMapOverlays(nearbyMarkerOverlaysRef);
      clearMapOverlays(userLocationOverlaysRef);
      if (mapInstanceRef.current?.destroy) {
        mapInstanceRef.current.destroy();
      }
      mapInstanceRef.current = null;
    };
  }, []);

  async function ensureConversation() {
    const activeId = getActiveConversationId();
    if (activeId) {
      setActiveConversationId(activeId);
      return activeId;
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
      setAgentStatus("已定位");
      pushAgentLog("定位完成", `当前位置已更新到 ${nextLocation.lng.toFixed(4)}, ${nextLocation.lat.toFixed(4)}`);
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

    try {
      setAgentStatus("准备探索");
      const continueFromSaved = Boolean(
        state.event?.meta?.phase === "in_progress"
        && state.event?.prompt?.trim()
        && state.event.prompt.trim() === prompt.trim()
      );

      let result: ExploreResult;
      if (continueFromSaved) {
        pushAgentLog("继续探索", "从虚拟人物当前所在地点继续决定下一站。");
        result = await createExploreStepResult(state.conversationId, {
          prompt: prompt.trim(),
          continueFromSaved: true,
          mode: state.plan?.mode || state.planner?.preferredMode || "walking",
          minStops: 3,
          maxCandidatesPerSearch: 6,
          maxStops: 7,
          searchRadius: 3000
        });
      } else {
        pushAgentLog("开始探索", "先确认你的当前位置，再让 AI 只决定下一站。");
        const nextLocation = userLocation || (await locateUser(true));
        if (!nextLocation) {
          throw new Error("请先定位到你的当前位置，再开始地图探索。");
        }

        const currentLocation = {
          name: "我的位置",
          longitude: nextLocation.lng,
          latitude: nextLocation.lat,
          location: `${nextLocation.lng},${nextLocation.lat}`
        };

        const { planningStartTime, dayEndTime } = buildExploreWindow();
        result = await createExploreStepResult(state.conversationId, {
          prompt: prompt.trim(),
          mode: state.plan?.mode || state.planner?.preferredMode || "walking",
          currentLocation,
          planningStartTime,
          dayEndTime,
          minStops: 3,
          maxCandidatesPerSearch: 6,
          maxStops: 7,
          searchRadius: 3000
        });
      }

      await persistExploreResult(result);
      setState((current) => ({
        ...current,
        event: result.event,
        plan: result.plan,
        nearbyShops: result.event.nearbyShops || current.nearbyShops
      }));
      setAgentStatus(result.isComplete ? "探索完成" : "已确定下一站");
      pushAgentLog(
        result.isComplete ? "探索完成" : "下一站已确定",
        result.currentStop
          ? `${result.currentStop.name}，停留至 ${formatClock(result.currentStop.nextActionAt || result.nextActionAt || "")}${result.nextActionAt ? `，届时从该点继续。` : ""}`
          : (result.summary || "当前没有可继续的落脚点。")
      );
    } catch (exploreError) {
      setError(toErrorMessage(exploreError));
      setAgentStatus("探索失败");
      pushAgentLog("探索失败", toErrorMessage(exploreError));
    } finally {
      setBusy(false);
    }
  }

  async function persistExploreResult(result: ExploreResult) {
    try {
      await saveTodayEvent(state.conversationId, result.event);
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
    pushAgentLog("恢复已保存路线", "已把之前保存的路线和店铺重新显示到地图。");
  }

  function pushAgentLog(label: string, detail: string) {
    setAgentLogs((current) => [
      {
        id: `${Date.now()}_${current.length}`,
        label,
        detail
      },
      ...current
    ].slice(0, 4));
  }

  return (
    <section className="dashboard-card map-explorer-card">
      <div className="card-heading">
        <h2>城市地图</h2>
        <span className="tag-pill">{stepProgressLabel}</span>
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
          <p>{summary}</p>
          {mapError ? <span>高德地图加载失败，当前只保留路线摘要与结果卡片。</span> : null}
        </div>
      </div>

      <div className="route-grid">
        <InfoItem label="当前位置" value={displayCurrentPlace} />
        <InfoItem label="下一步" value={displayNextPlace} />
      </div>

      <div className="waypoint-list">
        {waypointNames.map((name) => (
          <span className="tag-pill" key={name}>
            {name}
          </span>
        ))}
      </div>

      {visualSummaryItems.length ? (
        <div className="map-visual-strip">
          {visualSummaryItems.map((item) => (
            <span className="map-visual-pill" key={item}>
              {item}
            </span>
          ))}
        </div>
      ) : null}

      <div className="map-quick-actions">
        <button className="secondary-button" type="button" onClick={() => void locateUser(true)} disabled={busy}>
          定位到我
        </button>
        <button className="secondary-button" type="button" onClick={() => void handleNearbySearch()} disabled={busy || !state.conversationId}>
          按人格找店
        </button>
        <button className="secondary-button" type="button" onClick={() => void handleRandomRoutePlan()} disabled={busy || !state.nearbyShops.length}>
          随机排序规划路线
        </button>
        <button className="secondary-button" type="button" onClick={() => void handleSaveTodayEvent()} disabled={busy || !state.plan}>
          保存今日事件
        </button>
        <button className="secondary-button" type="button" onClick={handleRestoreTodayEvent} disabled={!state.event?.plan}>
          查看已保存路线
        </button>
      </div>

      <div className="map-agent-panel">
        <div className="agent-output-panel">
          <div className="agent-output-head">
            <strong>AI 工作区</strong>
            <span>{agentStatus}</span>
          </div>
          <div className="agent-output-list">
            {agentLogs.length ? (
              agentLogs.map((item) => (
                <article className="agent-output-item" key={item.id}>
                  <strong>{item.label}</strong>
                  <p>{item.detail}</p>
                </article>
              ))
            ) : (
              <article className="agent-output-item is-empty">
                <strong>等待执行</strong>
                <p>这里会显示定位、找店、规划路线和探索阶段的即时状态。</p>
              </article>
            )}
          </div>
        </div>

        <label className="field-label" htmlFor="today-map-prompt">
          地图探索指令
        </label>
        <textarea
          id="today-map-prompt"
          className="text-input textarea"
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          placeholder="告诉 Agent 你想探索怎样的路线、节奏和店铺类型。"
        />
        {error ? <p className="console-error">{error}</p> : null}
        <div className="map-agent-actions">
          <button className="primary-button" type="button" onClick={() => void handleRunExplore()} disabled={busy || !state.conversationId}>
            {busy ? "处理中..." : (explorationInProgress ? "继续前往下一站" : "开始地图探索")}
          </button>
          <Link
            className={state.conversationId ? "secondary-button" : "secondary-button is-disabled"}
            href={state.conversationId ? `/map?conversationId=${encodeURIComponent(state.conversationId)}` : "/map"}
          >
            打开完整地图页
          </Link>
        </div>
        <p className="soft-note">
          首页只保留地图可视化结果，不再展示默认上海路线。搜索词、店铺明细、路线步骤和时间线文本请在完整地图页查看。
        </p>
      </div>
    </section>
  );
}

function InfoItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="info-item">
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

function buildExploreWindow() {
  const planningStart = new Date();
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
  if (minutes < 60) return `${minutes} 分钟`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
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
