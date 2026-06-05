const state = {
  conversations: [],
  activeConversationId: "",
  travelData: null,
  currentPlan: null,
  nearbyShops: [],
  todayEvent: null
};

const mapPageTitle = document.getElementById("mapPageTitle");
const mapPageSubtitle = document.getElementById("mapPageSubtitle");
const mapErrorBanner = document.getElementById("mapErrorBanner");
const mapConversationList = document.getElementById("mapConversationList");
const plannerForm = document.getElementById("plannerForm");
const plannerIntro = document.getElementById("plannerIntro");
const plannerMeta = document.getElementById("plannerMeta");
const plannerEmptyState = document.getElementById("plannerEmptyState");
const plannerResult = document.getElementById("plannerResult");
const amapContainer = document.getElementById("amapContainer");
const plannerSummary = document.getElementById("plannerSummary");
const plannerSteps = document.getElementById("plannerSteps");
const plannerPlaces = document.getElementById("plannerPlaces");
const nearbyQueryList = document.getElementById("nearbyQueryList");
const nearbyShopList = document.getElementById("nearbyShopList");
const todayEventPanel = document.getElementById("todayEventPanel");
const exploreSummaryPanel = document.getElementById("exploreSummaryPanel");
const exploreTimelinePanel = document.getElementById("exploreTimelinePanel");
const explorePromptInput = document.getElementById("explorePromptInput");
const journeyPresetSelect = document.getElementById("journeyPresetSelect");
const travelModeSelect = document.getElementById("travelModeSelect");
const originSelect = document.getElementById("originSelect");
const destinationSelect = document.getElementById("destinationSelect");
const waypointList = document.getElementById("waypointList");
const plannerSubmitButton = document.getElementById("plannerSubmitButton");
const locateMeButton = document.getElementById("locateMeButton");
const nearbySearchButton = document.getElementById("nearbySearchButton");
const randomRouteButton = document.getElementById("randomRouteButton");
const saveTodayEventButton = document.getElementById("saveTodayEventButton");
const viewTodayEventButton = document.getElementById("viewTodayEventButton");
const startExploreButton = document.getElementById("startExploreButton");

let amapLoader = null;
let amapInstance = null;
let nearbyMarkers = [];
let userLocationMarker = null;
let routePolylines = [];
let activePlan = null;

const MAP_THEME = {
  style: "amap://styles/whitesmoke",
  routeOuter: "#fde68a",
  routeInner: "#111827",
  routeGlow: "#f59e0b"
};

async function request(path, options = {}) {
  const response = await fetch(path, {
    headers: {
      "Content-Type": "application/json"
    },
    ...options
  });

  const text = await response.text();
  let payload = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    let message = `Request failed: ${response.status}`;
    if (payload && typeof payload === "object") {
      message = payload.error || message;
    } else if (text) {
      message = text;
    }
    throw new Error(message);
  }

  return payload;
}

function showError(message) {
  mapErrorBanner.textContent = message;
  mapErrorBanner.hidden = false;
}

function clearError() {
  mapErrorBanner.hidden = true;
  mapErrorBanner.textContent = "";
}

function escapeHtml(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatDistance(value) {
  const num = Number(value || 0);
  if (!Number.isFinite(num) || num <= 0) return "-";
  if (num >= 1000) return `${(num / 1000).toFixed(1)} km`;
  return `${Math.round(num)} m`;
}

function formatDuration(value) {
  const num = Number(value || 0);
  if (!Number.isFinite(num) || num <= 0) return "-";
  const minutes = Math.round(num / 60);
  if (minutes < 60) return `${minutes} 分钟`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours} 小时 ${rest} 分钟` : `${hours} 小时`;
}

function formatDateTime(value) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  }).format(date);
}

function resetNearbyPanels() {
  nearbyQueryList.innerHTML = '<div class="planner-muted">点击按钮后生成搜索清单。</div>';
  nearbyShopList.innerHTML = '<div class="planner-muted">点击“搜索附近店铺”后显示结果。</div>';
}

function resetExplorePanels() {
  exploreSummaryPanel.innerHTML = '<div class="planner-muted">输入探索提示后，让 Agent 自动挑选节点并生成路线。</div>';
  exploreTimelinePanel.innerHTML = '<div class="planner-muted">探索完成后，这里会显示每个节点的停留和时间线。</div>';
}

function renderTodayEventPanel() {
  if (!state.todayEvent) {
    todayEventPanel.innerHTML = '<div class="planner-muted">今天还没有保存轨迹。</div>';
    viewTodayEventButton.disabled = true;
    return;
  }

  const event = state.todayEvent;
  todayEventPanel.innerHTML = `
    <div class="planner-place">
      <div class="planner-place-index">今</div>
      <div class="planner-place-body">
        <div class="planner-place-title">${escapeHtml(event.title || "今日轨迹")}</div>
        <div class="planner-place-meta">保存时间 ${escapeHtml(formatDateTime(event.savedAt))}</div>
      </div>
    </div>
  `;
  viewTodayEventButton.disabled = false;
}

function renderExploreSummary(summary) {
  if (!summary) {
    resetExplorePanels();
    return;
  }

  exploreSummaryPanel.innerHTML = `
    <div class="planner-place">
      <div class="planner-place-index">AI</div>
      <div class="planner-place-body">
        <div class="planner-place-title">本次探索摘要</div>
        <div class="planner-place-meta">${escapeHtml(summary)}</div>
      </div>
    </div>
  `;
}

function renderExploreTimeline(timeline) {
  if (!Array.isArray(timeline) || !timeline.length) {
    exploreTimelinePanel.innerHTML = '<div class="planner-muted">还没有探索时间线。</div>';
    return;
  }

  exploreTimelinePanel.innerHTML = timeline.map((item) => `
    <div class="planner-place">
      <div class="planner-place-index">${escapeHtml(String(item.index || ""))}</div>
      <div class="planner-place-body">
        <div class="planner-place-title">${escapeHtml(item.name || "节点")}</div>
        <div class="planner-place-meta">${escapeHtml(item.type || "地点")} · 到达 ${escapeHtml(formatDateTime(item.arrivalTime))} · 停留 ${escapeHtml(String(item.dwellMinutes || 0))} 分钟</div>
        <div class="planner-place-meta">${escapeHtml(item.selectionReason || "")}</div>
      </div>
    </div>
  `).join("");
}

function clearPlannerState(message = "当前还没有路线结果，先选择一条线路生成规划。") {
  state.travelData = null;
  state.currentPlan = null;
  state.nearbyShops = [];
  activePlan = null;

  plannerIntro.textContent = "选择起点、终点和出行方式。";
  plannerMeta.textContent = "";
  plannerEmptyState.textContent = message;
  plannerEmptyState.hidden = false;
  plannerResult.hidden = true;
  journeyPresetSelect.innerHTML = '<option value="">暂无预设路线</option>';
  originSelect.innerHTML = '<option value="">暂无起点</option>';
  destinationSelect.innerHTML = '<option value="">暂无终点</option>';
  waypointList.innerHTML = '<div class="planner-muted">暂无可选途经点</div>';
  plannerSummary.innerHTML = "";
  plannerSteps.innerHTML = "";
  plannerPlaces.innerHTML = "";
  resetNearbyPanels();
  resetExplorePanels();

  if (amapInstance) {
    amapInstance.clearMap();
  }
  nearbyMarkers = [];
  userLocationMarker = null;
  routePolylines = [];
}

async function loadAmapJsApi() {
  if (window.AMap) return window.AMap;
  if (amapLoader) return amapLoader;

  amapLoader = request("/api/amap-js-config").then((config) => {
    if (!config?.key || !config?.securityJsCode) {
      throw new Error("高德 JS API 未配置");
    }

    window._AMapSecurityConfig = {
      securityJsCode: config.securityJsCode
    };

    return new Promise((resolve, reject) => {
      const existing = document.querySelector('script[data-amap-js="true"]');
      if (existing) {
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

  return amapLoader;
}

async function ensureMap() {
  const AMap = await loadAmapJsApi();
  if (amapInstance) return amapInstance;

  amapInstance = new AMap.Map("amapContainer", {
    resizeEnable: true,
    zoom: 13,
    viewMode: "2D",
    mapStyle: MAP_THEME.style
  });

  return amapInstance;
}

function clearRouteOverlays() {
  routePolylines.forEach((polyline) => polyline.setMap(null));
  routePolylines = [];
}

function fitMapView(map) {
  const overlays = [...nearbyMarkers];
  if (userLocationMarker) overlays.push(userLocationMarker);
  overlays.push(...routePolylines);

  if (overlays.length) {
    map.setFitView(overlays, false, [60, 60, 60, 60], 14);
  }
}

function createNearbyMarker(poi) {
  return new window.AMap.Marker({
    position: [poi.location.lng, poi.location.lat],
    title: poi.name,
    anchor: "center",
    content: '<div class="map-marker map-marker-nearby"></div>'
  });
}

function createUserLocationMarker(lng, lat) {
  return new window.AMap.Marker({
    position: [lng, lat],
    title: "我的位置",
    anchor: "center",
    content: '<div class="map-marker map-marker-user"></div>'
  });
}

async function renderPlanOnMap(plan) {
  const points = plan?.points || [];
  if (!points.length) return;

  try {
    const map = await ensureMap();
    const AMap = window.AMap;

    clearRouteOverlays();

    if (Array.isArray(plan.pathCoordinates) && plan.pathCoordinates.length > 1) {
      const path = plan.pathCoordinates.map((point) => [point.longitude, point.latitude]);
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
      routePolylines = [glowLine, outerLine, innerLine];
      map.add(routePolylines);
    }

    fitMapView(map);
  } catch (error) {
    showError(`地图加载失败：${error.message}`);
    amapContainer.innerHTML = '<div class="planner-empty">地图加载失败，请检查高德 JS Key 与安全密钥配置。</div>';
  }
}

function getNearbySearchCenter(plan) {
  const points = plan?.points || [];
  if (!points.length) return null;

  const sum = points.reduce((acc, point) => {
    acc.longitude += point.longitude;
    acc.latitude += point.latitude;
    return acc;
  }, { longitude: 0, latitude: 0 });

  return [sum.longitude / points.length, sum.latitude / points.length];
}

function getUserLocationCenter() {
  if (!userLocationMarker) return null;
  const position = userLocationMarker.getPosition();
  if (!position) return null;
  return [position.lng, position.lat];
}

function shuffle(items) {
  const next = [...items];
  for (let index = next.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [next[index], next[randomIndex]] = [next[randomIndex], next[index]];
  }
  return next;
}

function pickDisplayedNearbyShops(shops) {
  if (shops.length <= 2) return shops;
  const maxCount = Math.min(6, shops.length);
  const minCount = Math.min(2, maxCount);
  const count = Math.floor(Math.random() * (maxCount - minCount + 1)) + minCount;
  return shuffle(shops).slice(0, count);
}

function toNearbyRoutePoint(shop, index) {
  const longitude = Number(shop?.location?.lng);
  const latitude = Number(shop?.location?.lat);
  if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) return null;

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

function renderNearbyShops(shops) {
  state.nearbyShops = shops;

  if (!shops.length) {
    nearbyShopList.innerHTML = '<div class="planner-muted">附近没有搜索到店铺。</div>';
    return;
  }

  nearbyShopList.innerHTML = shops.map((shop, index) => `
    <div class="planner-place">
      <div class="planner-place-index">${index + 1}</div>
      <div class="planner-place-body">
        <div class="planner-place-title">${escapeHtml(shop.name || "未命名店铺")}</div>
        <div class="planner-place-meta">${escapeHtml(shop.address || shop.type || "附近商铺")}${shop.distance ? ` · ${escapeHtml(formatDistance(shop.distance))}` : ""}</div>
      </div>
    </div>
  `).join("");
}

async function renderSavedNearbyShopsOnMap(shops) {
  if (!Array.isArray(shops) || !shops.length) {
    return;
  }

  const map = await ensureMap();
  nearbyMarkers.forEach((marker) => marker.setMap(null));
  nearbyMarkers = shops
    .filter((shop) => shop.location)
    .map((shop) => createNearbyMarker(shop));

  if (nearbyMarkers.length) {
    map.add(nearbyMarkers);
    fitMapView(map);
  }
}

function renderNearbyQueries(items) {
  if (!items.length) {
    nearbyQueryList.innerHTML = '<div class="planner-muted">没有生成人物搜索清单。</div>';
    return;
  }

  nearbyQueryList.innerHTML = items.map((item, index) => `
    <div class="planner-place">
      <div class="planner-place-index">${index + 1}</div>
      <div class="planner-place-body">
        <div class="planner-place-title">${escapeHtml(item.keyword || "未命名关键词")}</div>
        <div class="planner-place-meta">${escapeHtml(item.reason || "根据人物特征生成")}</div>
      </div>
    </div>
  `).join("");
}

async function fetchTodayEvent() {
  if (!state.activeConversationId) {
    state.todayEvent = null;
    renderTodayEventPanel();
    return;
  }

  try {
    const payload = await request(`/api/conversations/${encodeURIComponent(state.activeConversationId)}/today-event`);
    state.todayEvent = payload?.event || null;
  } catch {
    state.todayEvent = null;
  }
  renderTodayEventPanel();
  renderExploreSummary(state.todayEvent?.summary || "");
  renderExploreTimeline(state.todayEvent?.timeline || []);
}

async function handleSaveTodayEvent() {
  if (!activePlan || !state.activeConversationId) {
    showError("请先生成一条可保存的轨迹。");
    return;
  }

  saveTodayEventButton.disabled = true;
  clearError();

  try {
    const payload = await request(`/api/conversations/${encodeURIComponent(state.activeConversationId)}/today-event`, {
      method: "POST",
      body: JSON.stringify({
        title: `${state.travelData?.conversation?.name || "好友"} 的今日轨迹`,
        plan: activePlan,
        nearbyShops: state.nearbyShops
      })
    });
    state.todayEvent = payload?.event || null;
    renderTodayEventPanel();
  } catch (error) {
    showError(`保存今天事件失败：${error.message}`);
  } finally {
    saveTodayEventButton.disabled = false;
  }
}

function handleViewTodayEvent() {
  if (!state.todayEvent?.plan) {
    showError("今天还没有已保存轨迹。");
    return;
  }
  if (Array.isArray(state.todayEvent.nearbyShops) && state.todayEvent.nearbyShops.length) {
    renderNearbyShops(state.todayEvent.nearbyShops);
    renderSavedNearbyShopsOnMap(state.todayEvent.nearbyShops).catch((error) => {
      showError(`恢复今日节点失败：${error.message}`);
    });
  }
  renderExploreSummary(state.todayEvent.summary || "");
  renderExploreTimeline(state.todayEvent.timeline || []);
  renderTravelPlan(state.todayEvent.plan);
}

async function handleStartExplore() {
  const prompt = explorePromptInput.value.trim();
  if (!prompt) {
    showError("请先输入探索提示。");
    explorePromptInput.focus();
    return;
  }

  const currentCenter = getUserLocationCenter();
  if (!currentCenter) {
    showError("请先完成定位，再开始探索。");
    return;
  }

  const [longitude, latitude] = currentCenter;
  startExploreButton.disabled = true;
  clearError();

  try {
    const payload = await request(`/api/conversations/${encodeURIComponent(state.activeConversationId)}/explore`, {
      method: "POST",
      body: JSON.stringify({
        prompt,
        mode: travelModeSelect.value,
        currentLocation: {
          name: "我的位置",
          longitude,
          latitude,
          location: `${longitude},${latitude}`
        },
        maxCandidatesPerSearch: 6,
        maxStops: 6
      })
    });

    state.todayEvent = payload.event || null;
    renderTodayEventPanel();
    renderExploreSummary(payload.summary || state.todayEvent?.summary || "");
    renderExploreTimeline(payload.timeline || state.todayEvent?.timeline || []);

    if (state.todayEvent?.nearbyShops?.length) {
      renderNearbyShops(state.todayEvent.nearbyShops);
      await renderSavedNearbyShopsOnMap(state.todayEvent.nearbyShops);
    }

    renderTravelPlan(payload.plan);
  } catch (error) {
    showError(`开始探索失败：${error.message}`);
  } finally {
    startExploreButton.disabled = false;
  }
}

async function handleNearbySearch() {
  clearError();

  try {
    const map = await ensureMap();
    const AMap = window.AMap;
    const center = getNearbySearchCenter(activePlan) || getUserLocationCenter();

    if (!center) {
      showError("请先生成路线，或先定位到我的位置。");
      return;
    }

    const planPayload = await request(`/api/conversations/${encodeURIComponent(state.activeConversationId)}/nearby-search-plan`);
    const queries = planPayload?.queries || [];
    renderNearbyQueries(queries);

    if (!queries.length) {
      showError("没有生成人物搜索清单。");
      return;
    }

    await new Promise((resolve) => {
      AMap.plugin(["AMap.PlaceSearch"], async () => {
        const placeSearch = new AMap.PlaceSearch({
          pageSize: 8,
          pageIndex: 1
        });

        const collected = [];
        const seen = new Set();

        for (const item of queries) {
          // eslint-disable-next-line no-await-in-loop
          const pois = await new Promise((innerResolve, innerReject) => {
            placeSearch.searchNearBy(item.keyword, center, 3000, (status, result) => {
              if (status !== "complete") {
                innerReject(new Error(`关键词 ${item.keyword} 搜索失败`));
                return;
              }
              innerResolve(result?.poiList?.pois || []);
            });
          }).catch(() => []);

          pois.forEach((poi) => {
            const dedupeKey = `${poi.id || ""}_${poi.name || ""}_${poi.address || ""}`;
            if (!seen.has(dedupeKey)) {
              seen.add(dedupeKey);
              collected.push({
                ...poi,
                queryKeyword: item.keyword
              });
            }
          });
        }

        const displayedShops = pickDisplayedNearbyShops(collected);

        nearbyMarkers.forEach((marker) => marker.setMap(null));
        nearbyMarkers = displayedShops
          .filter((poi) => poi.location)
          .map((poi) => createNearbyMarker(poi));

        if (nearbyMarkers.length) {
          map.add(nearbyMarkers);
          fitMapView(map);
        }

        renderNearbyShops(displayedShops);
        resolve();
      });
    });
  } catch (error) {
    showError(`搜索附近店铺失败：${error.message}`);
  }
}

async function handleLocateMe() {
  if (!navigator.geolocation) {
    showError("当前浏览器不支持定位。");
    return;
  }

  clearError();
  locateMeButton.disabled = true;

  try {
    const position = await new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(resolve, reject, {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0
      });
    });

    const map = await ensureMap();
    const lng = position.coords.longitude;
    const lat = position.coords.latitude;

    if (userLocationMarker) {
      userLocationMarker.setMap(null);
    }

    userLocationMarker = createUserLocationMarker(lng, lat);
    map.add(userLocationMarker);

    if (nearbyMarkers.length || routePolylines.length) {
      fitMapView(map);
    } else {
      map.setCenter([lng, lat]);
      map.setZoom(15);
    }
  } catch (error) {
    showError(`定位失败：${error.message || "请检查浏览器定位权限"}`);
  } finally {
    locateMeButton.disabled = false;
  }
}

async function tryAutoLocate() {
  if (!navigator.geolocation) return;
  try {
    await handleLocateMe();
  } catch {
    // Ignore auto-locate errors.
  }
}

function renderConversationList() {
  if (!state.conversations.length) {
    mapConversationList.innerHTML = '<div class="history-empty">还没有好友，先回到对话页创建。</div>';
    return;
  }

  mapConversationList.innerHTML = state.conversations.map((conversation) => `
    <button class="history-item ${conversation.id === state.activeConversationId ? "is-active" : ""}" data-id="${escapeHtml(conversation.id)}" type="button">
      <span class="history-item-avatar">${escapeHtml(conversation.avatar || "E")}</span>
      <span class="history-item-body">
        <span class="history-item-head">
          <span class="history-item-title">${escapeHtml(conversation.name || conversation.label)}</span>
        </span>
        <span class="history-item-preview">${escapeHtml(conversation.lastMessage || conversation.statusText || "暂无消息")}</span>
      </span>
    </button>
  `).join("");

  Array.from(mapConversationList.querySelectorAll(".history-item")).forEach((button) => {
    button.addEventListener("click", () => {
      const id = button.dataset.id;
      if (id && id !== state.activeConversationId) {
        state.activeConversationId = id;
        renderConversationList();
        loadTravelData(id);
      }
    });
  });
}

function getSelectedWaypointIds() {
  return Array.from(waypointList.querySelectorAll('input[type="checkbox"]:checked')).map((input) => input.value);
}

function renderJourneyPresets() {
  const journeys = state.travelData?.journeys || [];
  const options = ['<option value="">自定义路线</option>']
    .concat(journeys.map((journey) => `<option value="${escapeHtml(journey.id)}">${escapeHtml(journey.title)}</option>`));
  journeyPresetSelect.innerHTML = options.join("");
}

function renderPlaceOptions() {
  const places = state.travelData?.places || [];
  if (!places.length) {
    originSelect.innerHTML = '<option value="">暂无起点</option>';
    destinationSelect.innerHTML = '<option value="">暂无终点</option>';
    waypointList.innerHTML = '<div class="planner-muted">暂无可选途经点</div>';
    return;
  }

  const options = places.map((place) => `<option value="${escapeHtml(place.id)}">${escapeHtml(place.name)}</option>`);
  originSelect.innerHTML = options.join("");
  destinationSelect.innerHTML = options.join("");
  waypointList.innerHTML = places.map((place) => `
    <label class="waypoint-item">
      <input type="checkbox" value="${escapeHtml(place.id)}">
      <span>${escapeHtml(place.name)}</span>
    </label>
  `).join("");
}

function applyJourneyPreset(presetId) {
  const journeys = state.travelData?.journeys || [];
  const preset = journeys.find((item) => item.id === presetId);
  if (!preset) return;

  if (preset.mode) travelModeSelect.value = preset.mode;
  if (preset.originId) originSelect.value = preset.originId;
  if (preset.destinationId) destinationSelect.value = preset.destinationId;

  const waypointIds = new Set(preset.waypointIds || []);
  Array.from(waypointList.querySelectorAll('input[type="checkbox"]')).forEach((input) => {
    input.checked = waypointIds.has(input.value);
  });
}

function renderTravelPlan(plan) {
  state.currentPlan = plan;
  activePlan = plan;
  plannerEmptyState.hidden = true;
  plannerResult.hidden = false;
  plannerMeta.textContent = `${plan.providerLabel} · ${plan.modeLabel}`;

  plannerSummary.innerHTML = `
    <div class="planner-stat">
      <span class="planner-stat-label">总距离</span>
      <strong>${escapeHtml(formatDistance(plan.distance))}</strong>
    </div>
    <div class="planner-stat">
      <span class="planner-stat-label">预计时长</span>
      <strong>${escapeHtml(formatDuration(plan.duration))}</strong>
    </div>
    <div class="planner-stat">
      <span class="planner-stat-label">途经节点</span>
      <strong>${escapeHtml(String((plan.points || []).length))}</strong>
    </div>
  `;

  plannerSteps.innerHTML = (plan.steps || []).map((step, index) => `
    <div class="planner-step">
      <div class="planner-step-index">${index + 1}</div>
      <div class="planner-step-body">
        <div class="planner-step-title">${escapeHtml(step.instruction || step.road || "继续前进")}</div>
        <div class="planner-step-meta">${escapeHtml(formatDistance(step.distance))}${step.duration ? ` · ${escapeHtml(formatDuration(step.duration))}` : ""}</div>
      </div>
    </div>
  `).join("");

  plannerPlaces.innerHTML = (plan.points || []).map((point, index) => `
    <div class="planner-place">
      <div class="planner-place-index">${index + 1}</div>
      <div class="planner-place-body">
        <div class="planner-place-title">${escapeHtml(point.name)}</div>
        <div class="planner-place-meta">${escapeHtml(point.tag || "游览节点")}${point.stayMinutes ? ` · 停留 ${escapeHtml(String(point.stayMinutes))} 分钟` : ""}</div>
      </div>
    </div>
  `).join("");

  if (!state.nearbyShops.length) {
    nearbyShopList.innerHTML = '<div class="planner-muted">点击“搜索附近店铺”后显示结果。</div>';
  }

  renderPlanOnMap(plan);
}

function renderPlannerData() {
  if (!state.travelData) {
    clearPlannerState("当前好友还没有可用的游览数据。");
    return;
  }

  mapPageTitle.textContent = `${state.travelData.conversation.name} 的游览规划`;
  mapPageSubtitle.textContent = state.travelData.description || "查看这个虚拟人物的路线与游览节点。";
  plannerIntro.textContent = state.travelData.description || "选择起点、终点和出行方式。";
  plannerMeta.textContent = state.travelData.city ? `活动城市：${state.travelData.city}` : "";

  renderJourneyPresets();
  renderPlaceOptions();

  if (state.travelData.defaultPlan) {
    applyJourneyPreset(state.travelData.defaultPlan.id);
  } else {
    const places = state.travelData.places || [];
    if (places[0]) originSelect.value = places[0].id;
    if (places[1]) destinationSelect.value = places[places.length - 1].id;
  }

  if (!state.currentPlan) {
    plannerEmptyState.hidden = false;
    plannerResult.hidden = false;
    plannerMeta.textContent = "无默认路线";
    plannerSummary.innerHTML = "";
    plannerSteps.innerHTML = '<div class="planner-muted">当前没有默认轨迹，可直接定位并搜索附近店铺。</div>';
    plannerPlaces.innerHTML = '<div class="planner-muted">当前没有默认游览节点。</div>';
    resetNearbyPanels();
  }
}

async function loadTravelData(conversationId) {
  if (!conversationId) {
    clearPlannerState("先选择一个好友。");
    return;
  }

  clearError();

  try {
    const payload = await request(`/api/conversations/${encodeURIComponent(conversationId)}/travel-plan`);
    state.travelData = payload;
    state.currentPlan = null;
    state.nearbyShops = [];
    renderPlannerData();
    await fetchTodayEvent();

    if (payload.defaultPlan) {
      const preview = await request(`/api/conversations/${encodeURIComponent(conversationId)}/travel-plan`, {
        method: "POST",
        body: JSON.stringify({
          mode: payload.defaultPlan.mode,
          originId: payload.defaultPlan.originId,
          destinationId: payload.defaultPlan.destinationId,
          waypointIds: payload.defaultPlan.waypointIds || []
        })
      });
      renderTravelPlan(preview.plan);
    }
  } catch (error) {
    state.travelData = null;
    state.currentPlan = null;
    state.nearbyShops = [];
    state.todayEvent = null;
    clearPlannerState("加载游览规划失败。");
    renderTodayEventPanel();
    resetExplorePanels();
    showError(`加载游览规划失败：${error.message}`);
  }
}

async function handlePlannerSubmit(event) {
  event.preventDefault();
  if (!state.activeConversationId) return;

  const originId = originSelect.value;
  const destinationId = destinationSelect.value;
  if (!originId || !destinationId) {
    showError("请先选择起点和终点。");
    return;
  }

  clearError();
  plannerSubmitButton.disabled = true;

  try {
    const payload = await request(`/api/conversations/${encodeURIComponent(state.activeConversationId)}/travel-plan`, {
      method: "POST",
      body: JSON.stringify({
        mode: travelModeSelect.value,
        originId,
        destinationId,
        waypointIds: getSelectedWaypointIds()
      })
    });
    renderTravelPlan(payload.plan);
  } catch (error) {
    showError(`生成路线失败：${error.message}`);
  } finally {
    plannerSubmitButton.disabled = false;
  }
}

async function handleRandomRoutePlan() {
  clearError();

  const originCenter = getUserLocationCenter();
  if (!originCenter) {
    showError("请先点击定位，确认当前出发位置。");
    return;
  }

  const candidateStops = state.nearbyShops
    .map((shop, index) => toNearbyRoutePoint(shop, index))
    .filter(Boolean);

  if (!candidateStops.length) {
    showError("请先搜索附近店铺，再生成随机路线。");
    return;
  }

  const selectedStops = shuffle(candidateStops).slice(0, Math.min(4, candidateStops.length));
  const [longitude, latitude] = originCenter;
  const origin = {
    id: "my_location",
    name: "我的位置",
    tag: "出发点",
    stayMinutes: 0,
    location: `${longitude},${latitude}`,
    longitude,
    latitude
  };

  clearRouteOverlays();
  randomRouteButton.disabled = true;

  try {
    const payload = await request(`/api/conversations/${encodeURIComponent(state.activeConversationId)}/nearby-route-plan`, {
      method: "POST",
      body: JSON.stringify({
        mode: travelModeSelect.value,
        origin,
        stops: selectedStops
      })
    });
    renderTravelPlan(payload.plan);
  } catch (error) {
    showError(`随机路线规划失败：${error.message}`);
  } finally {
    randomRouteButton.disabled = false;
  }
}

async function bootstrap() {
  const payload = await request("/api/bootstrap");
  state.conversations = payload.conversations || [];

  const params = new URLSearchParams(window.location.search);
  const preferredId = params.get("conversationId");
  state.activeConversationId = preferredId || payload.conversation?.id || state.conversations[0]?.id || "";

  renderConversationList();
  renderTodayEventPanel();
  resetExplorePanels();

  if (state.activeConversationId) {
    await loadTravelData(state.activeConversationId);
  } else {
    clearPlannerState("还没有好友，先回到对话页创建。");
  }

  await tryAutoLocate();
}

plannerForm.addEventListener("submit", handlePlannerSubmit);
journeyPresetSelect.addEventListener("change", () => {
  applyJourneyPreset(journeyPresetSelect.value);
});
locateMeButton.addEventListener("click", handleLocateMe);
nearbySearchButton.addEventListener("click", handleNearbySearch);
randomRouteButton.addEventListener("click", handleRandomRoutePlan);
saveTodayEventButton.addEventListener("click", handleSaveTodayEvent);
viewTodayEventButton.addEventListener("click", handleViewTodayEvent);
startExploreButton.addEventListener("click", handleStartExplore);

bootstrap().catch((error) => {
  showError(`初始化失败：${error.message}`);
});
