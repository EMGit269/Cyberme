"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import {
  createExploreResult,
  createTravelPlan,
  getBootstrap,
  getNearbySearchPlan,
  getTodayEvent,
  getTravelPlanner,
  saveTodayEvent
} from "@/lib/api";
import { getActiveConversationId, setActiveConversationId } from "@/lib/session";
import type {
  ConversationSummary,
  ExploreResult,
  NearbySearchPlan,
  TodayEvent,
  TravelPlan,
  TravelPlannerPayload
} from "@/lib/types";

type MapState = {
  conversations: ConversationSummary[];
  selectedConversationId: string;
  planner: TravelPlannerPayload | null;
  currentPlan: TravelPlan | null;
  nearbySearchPlan: NearbySearchPlan | null;
  todayEvent: TodayEvent | null;
};

const initialState: MapState = {
  conversations: [],
  selectedConversationId: "",
  planner: null,
  currentPlan: null,
  nearbySearchPlan: null,
  todayEvent: null
};

export function MapPageClient() {
  const searchParams = useSearchParams();
  const requestedConversationId = searchParams.get("conversationId") || "";
  const [state, setState] = useState<MapState>(initialState);
  const [mode, setMode] = useState("walking");
  const [originId, setOriginId] = useState("");
  const [destinationId, setDestinationId] = useState("");
  const [waypointIds, setWaypointIds] = useState<string[]>([]);
  const [explorePrompt, setExplorePrompt] = useState("帮我安排一条偏安静、适合逛店和散步的路线。");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void bootstrap();
  }, [requestedConversationId]);

  async function bootstrap() {
    setBusy(true);
    setError("");
    try {
      const payload = await getBootstrap();
      const nextConversationId = requestedConversationId || getActiveConversationId() || payload.conversation?.id || payload.conversations?.[0]?.id || "";
      setState((current) => ({
        ...current,
        conversations: payload.conversations || [],
        selectedConversationId: nextConversationId
      }));

      if (nextConversationId) {
        await loadConversationResources(nextConversationId);
      }
    } catch (loadError) {
      setError(toErrorMessage(loadError));
    } finally {
      setBusy(false);
    }
  }

  async function loadConversationResources(conversationId: string) {
    try {
      setError("");
      setBusy(true);
      const [plannerPayload, todayPayload, nearbyPayload] = await Promise.all([
        getTravelPlanner(conversationId),
        getTodayEvent(conversationId),
        getNearbySearchPlan(conversationId)
      ]);

      setState((current) => ({
        ...current,
        selectedConversationId: conversationId,
        planner: plannerPayload,
        nearbySearchPlan: nearbyPayload,
        todayEvent: todayPayload.event,
        currentPlan: current.currentPlan && current.selectedConversationId === conversationId ? current.currentPlan : null
      }));
      setMode(plannerPayload.defaultPlan?.mode || plannerPayload.preferredMode || "walking");
      setOriginId(plannerPayload.defaultPlan?.originId || plannerPayload.places[0]?.id || "");
      setDestinationId(plannerPayload.defaultPlan?.destinationId || plannerPayload.places.at(-1)?.id || "");
      setWaypointIds(plannerPayload.defaultPlan?.waypointIds || []);
      setActiveConversationId(conversationId);
    } catch (resourceError) {
      setError(toErrorMessage(resourceError));
    } finally {
      setBusy(false);
    }
  }

  async function handleGeneratePlan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!state.selectedConversationId || !originId || !destinationId) return;

    try {
      setBusy(true);
      setError("");
      const payload = await createTravelPlan(state.selectedConversationId, {
        mode,
        originId,
        destinationId,
        waypointIds
      });
      setState((current) => ({
        ...current,
        currentPlan: payload.plan
      }));
    } catch (planError) {
      setError(toErrorMessage(planError));
    } finally {
      setBusy(false);
    }
  }

  async function handleRunExplore() {
    if (!state.selectedConversationId || !explorePrompt.trim()) return;

    try {
      setBusy(true);
      setError("");
      const payload = await createExploreResult(state.selectedConversationId, explorePrompt.trim());
      applyExploreResult(payload);
    } catch (exploreError) {
      setError(toErrorMessage(exploreError));
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveTodayEvent() {
    if (!state.selectedConversationId || !state.currentPlan || !state.planner) return;

    const conversation = state.planner.conversation;
    const payload: TodayEvent = {
      title: `${conversation.name} 的今日路线`,
      summary: `已生成 ${state.currentPlan.modeLabel} 方案，覆盖 ${state.currentPlan.points.length} 个站点。`,
      note: state.planner.description,
      mode: state.currentPlan.mode,
      plan: state.currentPlan,
      timeline: state.currentPlan.points.map((point, index) => ({
        title: point.name,
        summary: point.tag || "路线节点",
        note: `停留 ${point.stayMinutes || 0} 分钟`,
        timeLabel: `STOP ${index + 1}`
      }))
    };

    try {
      setBusy(true);
      setError("");
      const saved = await saveTodayEvent(state.selectedConversationId, payload);
      setState((current) => ({
        ...current,
        todayEvent: saved.event
      }));
    } catch (saveError) {
      setError(toErrorMessage(saveError));
    } finally {
      setBusy(false);
    }
  }

  function applyExploreResult(result: ExploreResult) {
    setState((current) => ({
      ...current,
      todayEvent: result.event,
      currentPlan: result.plan
    }));
  }

  function handleToggleWaypoint(pointId: string) {
    setWaypointIds((current) => (
      current.includes(pointId)
        ? current.filter((item) => item !== pointId)
        : [...current, pointId]
    ));
  }

  const activeConversation = state.conversations.find((item) => item.id === state.selectedConversationId) || null;
  const places = state.planner?.places || [];

  return (
    <main className="console-screen">
      <section className="map-shell">
        <aside className="map-sidebar">
          <div className="map-panel">
            <p className="console-kicker">CYBERME / MAP</p>
            <h1>出行与探索规划</h1>
            <p>{activeConversation?.label || "选择一个会话，查看对应的人格路线。"}</p>
            <Link className="console-link" href="/chat">
              返回聊天
            </Link>
          </div>

          <div className="map-panel">
            <h2>人物列表</h2>
            <div className="map-persona-list">
              {state.conversations.map((conversation) => (
                <button
                  key={conversation.id}
                  className={conversation.id === state.selectedConversationId ? "map-persona is-active" : "map-persona"}
                  type="button"
                  onClick={() => void loadConversationResources(conversation.id)}
                >
                  <span>{conversation.avatar}</span>
                  <div>
                    <strong>{conversation.label || conversation.name}</strong>
                    <p>{conversation.statusText || `ID ${conversation.friendId}`}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </aside>

        <section className="map-main">
          {error ? <section className="console-error">{error}</section> : null}
          {busy ? <section className="console-empty">正在同步路线数据…</section> : null}

          {state.planner ? (
            <>
              <section className="map-hero">
                <div>
                  <p className="console-kicker">CITY PROFILE</p>
                  <h2>{state.planner.city || "未配置城市"}</h2>
                  <p>{state.planner.description || "当前人物还没有附加城市路线描述。"}</p>
                </div>
                <div className="map-hero-meta">
                  <span>默认方式 {state.planner.preferredMode}</span>
                  <span>{state.planner.journeys.length} 条预设路线</span>
                  <span>{state.planner.places.length} 个地点</span>
                </div>
              </section>

              <div className="map-grid">
                <section className="map-panel large">
                  <h2>路线设置</h2>
                  <form className="planner-form" onSubmit={handleGeneratePlan}>
                    <label className="planner-field">
                      <span>出行方式</span>
                      <select value={mode} onChange={(event) => setMode(event.target.value)}>
                        <option value="walking">步行</option>
                        <option value="driving">驾车</option>
                        <option value="bicycling">骑行</option>
                        <option value="electrobike">电动车</option>
                      </select>
                    </label>

                    <label className="planner-field">
                      <span>起点</span>
                      <select value={originId} onChange={(event) => setOriginId(event.target.value)}>
                        {places.map((place) => (
                          <option key={place.id} value={place.id}>{place.name}</option>
                        ))}
                      </select>
                    </label>

                    <label className="planner-field">
                      <span>终点</span>
                      <select value={destinationId} onChange={(event) => setDestinationId(event.target.value)}>
                        {places.map((place) => (
                          <option key={place.id} value={place.id}>{place.name}</option>
                        ))}
                      </select>
                    </label>

                    <div className="planner-field">
                      <span>途经点</span>
                      <div className="waypoint-grid">
                        {places.map((place) => (
                          <button
                            key={place.id}
                            type="button"
                            className={waypointIds.includes(place.id) ? "waypoint-pill is-active" : "waypoint-pill"}
                            onClick={() => handleToggleWaypoint(place.id)}
                          >
                            {place.name}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="planner-actions">
                      <button className="console-action strong" type="submit">
                        生成路线
                      </button>
                      <button className="console-action" type="button" onClick={() => void handleSaveTodayEvent()}>
                        保存今日事件
                      </button>
                    </div>
                  </form>
                </section>

                <section className="map-panel large">
                  <h2>探索提示</h2>
                  <div className="explore-shell">
                    <textarea
                      className="composer-textarea"
                      rows={5}
                      value={explorePrompt}
                      onChange={(event) => setExplorePrompt(event.target.value)}
                    />
                    <button className="console-action strong" type="button" onClick={() => void handleRunExplore()}>
                      生成探索
                    </button>
                  </div>

                  {state.nearbySearchPlan?.queries?.length ? (
                    <div className="query-list">
                      {state.nearbySearchPlan.queries.map((query, index) => (
                        <article key={`${query.keyword}-${index}`} className="query-card">
                          <strong>{query.keyword}</strong>
                          <p>{query.reason}</p>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <div className="console-empty">当前没有附近搜索清单。</div>
                  )}
                </section>
              </div>

              <div className="map-grid">
                <section className="map-panel large">
                  <h2>当前路线</h2>
                  {state.currentPlan ? (
                    <>
                      <div className="route-meta">
                        <span>{state.currentPlan.providerLabel}</span>
                        <span>{state.currentPlan.modeLabel}</span>
                        <span>{Math.round(state.currentPlan.distance)} 米</span>
                        <span>{Math.round(state.currentPlan.duration / 60)} 分钟</span>
                      </div>
                      <div className="route-points">
                        {state.currentPlan.points.map((point, index) => (
                          <article key={`${point.id}-${index}`} className="route-point-card">
                            <strong>{point.name}</strong>
                            <p>{point.tag || "路线节点"}</p>
                          </article>
                        ))}
                      </div>
                      <div className="step-list">
                        {state.currentPlan.steps.map((step, index) => (
                          <article key={`${step.instruction}-${index}`} className="step-card">
                            <strong>{index + 1}. {step.instruction}</strong>
                            <span>{Math.round(step.distance)} 米 / {Math.round(step.duration / 60)} 分钟</span>
                          </article>
                        ))}
                      </div>
                    </>
                  ) : (
                    <div className="console-empty">生成一条路线后，这里会显示结果。</div>
                  )}
                </section>

                <section className="map-panel large">
                  <h2>今日事件</h2>
                  {state.todayEvent ? (
                    <>
                      <div className="event-head">
                        <strong>{state.todayEvent.title}</strong>
                        <p>{state.todayEvent.summary || "已生成今日事件。"}</p>
                      </div>
                      <div className="timeline-list">
                        {(state.todayEvent.timeline || []).map((item, index) => (
                          <article key={`${item.title}-${index}`} className="timeline-card">
                            <strong>{item.title || item.locationName || `节点 ${index + 1}`}</strong>
                            <p>{item.summary || item.note || "暂无备注"}</p>
                            <span>{item.timeLabel || "事件"}</span>
                          </article>
                        ))}
                      </div>
                      <div className="query-list">
                        {(state.todayEvent.nearbyShops || []).map((shop) => (
                          <article key={shop.id} className="query-card">
                            <strong>{shop.name}</strong>
                            <p>{shop.address || shop.type}</p>
                          </article>
                        ))}
                      </div>
                    </>
                  ) : (
                    <div className="console-empty">还没有保存的今日事件。</div>
                  )}
                </section>
              </div>
            </>
          ) : null}
        </section>
      </section>
    </main>
  );
}

function toErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "请求失败";
}
