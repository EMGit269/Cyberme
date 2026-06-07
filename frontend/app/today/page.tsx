"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CyberBackdrop } from "@/components/CyberBackdrop";
import { TodayMapExplorer } from "@/components/today/TodayMapExplorer";
import { createConversation, getAmapJsConfig, getBootstrap, getConversation, getTodayEvent } from "@/lib/api";
import { getCurrentAccount, logoutLocalAccount, syncCurrentProfileToActiveAccount } from "@/lib/auth";
import type { CyberAvatar, PersonaSnapshot } from "@/lib/cyberme";
import { STORAGE_KEYS, buildCyberAvatar, display, saveToLocalStorage } from "@/lib/cyberme";
import type { DailyStory, TodayContext } from "@/lib/cybermeApi";
import {
  clearCyberMeLocalData,
  generateDailyStory,
  getCyberMeProfile,
  getExploreButtonText,
  getTodayContext
} from "@/lib/cybermeApi";
import type { TodayEvent } from "@/lib/types";
import { buildConversationSeed, getActiveConversationId, setActiveConversationId } from "@/lib/session";
import { getWeatherSnapshot } from "@/lib/weather";

type ActiveTab = "explore" | "social" | "features" | "profile";

declare global {
  interface Window {
    AMap?: any;
    _AMapSecurityConfig?: {
      securityJsCode?: string;
    };
  }
}

const fallbackAvatar: CyberAvatar = {
  avatar_id: "mock_avatar",
  persona_id: "mock_persona",
  user_id: "mock_user",
  display_name: "CyberMe-01",
  status_line: "正在城市里替你慢慢移动。",
  archetype_id: 2,
  archetype_key: "night_wanderer",
  archetype_name: "夜色漫游者",
  gender_version: "neutral",
  avatar_image: "/cyberme-avatars/male_02_night_wanderer.png",
  visual_style: "night_walker",
  avatar_prompt: "",
  persona_summary: "安静、敏锐，擅长在城市边缘收集情绪。",
  city_summary: "偏好慢路线和夜色。",
  tone_summary: "温柔但克制。",
  created_at: new Date().toISOString()
};

let amapLoaderPromise: Promise<any> | null = null;

async function loadAmapJsApi() {
  if (typeof window === "undefined") {
    throw new Error("Map is only available in the browser.");
  }

  if (window.AMap) {
    return window.AMap;
  }

  if (!amapLoaderPromise) {
    amapLoaderPromise = getAmapJsConfig().then((config) => {
      if (!config?.key || !config?.securityJsCode) {
        throw new Error("AMap JS config is missing.");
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
          existing.addEventListener("error", () => reject(new Error("Failed to load AMap script.")), { once: true });
          return;
        }

        const script = document.createElement("script");
        script.dataset.amapJs = "true";
        script.src = `https://webapi.amap.com/maps?v=2.0&key=${encodeURIComponent(config.key)}`;
        script.async = true;
        script.onload = () => resolve(window.AMap);
        script.onerror = () => reject(new Error("Failed to load AMap script."));
        document.head.appendChild(script);
      });
    });
  }

  return amapLoaderPromise;
}

async function resolveCurrentCity() {
  if (typeof navigator === "undefined" || !navigator.geolocation) {
    return "";
  }

  const position = await new Promise<GeolocationPosition>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 10000,
      maximumAge: 300000
    });
  });

  const AMap = await loadAmapJsApi();
  await new Promise<void>((resolve) => {
    AMap.plugin(["AMap.Geocoder"], () => resolve());
  });

  const geocoder = new AMap.Geocoder({});
  const address = await new Promise<any>((resolve) => {
    geocoder.getAddress(
      [position.coords.longitude, position.coords.latitude],
      (_status: string, result: any) => resolve(result?.regeocode || null)
    );
  });

  const component = address?.addressComponent;
  const city = Array.isArray(component?.city) ? component.city[0] : component?.city;
  return city || component?.district || component?.province || "";
}

function buildDailyStoryFromTodayEvent(
  event: TodayEvent,
  fallbackStory: DailyStory,
  todayContext: TodayContext
): DailyStory {
  const planPoints = event.plan?.points ?? [];
  const stops = event.stops ?? [];
  const latestStop = stops[stops.length - 1];
  const currentPlace =
    latestStop?.name ||
    event.meta?.currentStopName ||
    planPoints[Math.max(0, stops.length - 1)]?.name ||
    event.startLocation?.name ||
    fallbackStory.current_place;
  const nextPointIndex = latestStop ? Math.min(stops.length, planPoints.length - 1) : 1;
  const nextPlace =
    event.meta?.phase === "completed"
      ? "今日探索已结束"
      : planPoints[nextPointIndex]?.name || fallbackStory.next_place;
  const routeWaypoints = planPoints.length
    ? planPoints.slice(0, 5).map((point) => ({ name: point.name, type: point.tag || point.name }))
    : stops.slice(0, 5).map((stop) => ({ name: stop.name, type: stop.type || stop.searchKeyword || stop.name }));
  const keywords = Array.from(
    new Set(
      [
        ...stops.slice(0, 3).flatMap((stop) => [stop.searchKeyword, stop.type]),
        ...routeWaypoints.slice(0, 3).map((point) => point.name),
        ...(event.nearbyShops ?? []).slice(0, 2).map((shop) => shop.type || shop.name)
      ].filter((value): value is string => Boolean(value && value.trim()))
    )
  ).slice(0, 5);
  const progressCurrent = Math.max(stops.length, event.meta?.stopCount ?? 0, routeWaypoints.length ? 1 : 0);
  const progressTotal = Math.max(planPoints.length || 0, progressCurrent || 0, fallbackStory.progress.total);

  return {
    story_id: `${fallbackStory.story_id}_event`,
    date: todayContext.date,
    mood: event.meta?.currentStatusLabel || (event.meta?.phase === "completed" ? "已收工" : fallbackStory.mood),
    theme: event.title || fallbackStory.theme,
    keywords: keywords.length ? keywords : fallbackStory.keywords,
    current_place: currentPlace,
    next_place: nextPlace,
    waypoints: routeWaypoints.length ? routeWaypoints : fallbackStory.waypoints,
    progress: {
      current: progressCurrent,
      total: progressTotal
    },
    story_summary: event.summary || event.note || fallbackStory.story_summary
  };
}

async function ensureTodayConversationId() {
  const activeId = getActiveConversationId();
  if (activeId) {
    try {
      const payload = await getConversation(activeId);
      if (payload?.conversation?.id) {
        setActiveConversationId(payload.conversation.id);
        return payload.conversation.id;
      }
    } catch {
      // Ignore stale local ids and continue.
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

export default function TodayPage() {
  const router = useRouter();
  const [initState, setInitState] = useState<"loading" | "ready" | "unauthenticated">("loading");
  const [activeTab, setActiveTab] = useState<ActiveTab>("explore");
  const [persona, setPersona] = useState<PersonaSnapshot | null>(null);
  const [avatar, setAvatar] = useState<CyberAvatar>(fallbackAvatar);
  const [todayContext, setTodayContext] = useState<TodayContext>(() => getTodayContext(null));
  const [dailyStory, setDailyStory] = useState<DailyStory>(() => generateDailyStory(null, getTodayContext(null)));

  useEffect(() => {
    let cancelled = false;

    async function initializeToday() {
      try {
        const account = getCurrentAccount();
        if (!account) {
          setInitState("unauthenticated");
          return;
        }

        const profile = getCyberMeProfile();
        const nextAvatar = profile.avatar ?? (profile.persona ? buildCyberAvatar(profile.persona) : fallbackAvatar);

        if (profile.persona && !profile.avatar) {
          saveToLocalStorage(STORAGE_KEYS.cyberAvatar, nextAvatar);
          syncCurrentProfileToActiveAccount();
        }

        let fallbackContext = getTodayContext(profile.persona);
        try {
          const locatedCity = await resolveCurrentCity();
          if (locatedCity) {
            fallbackContext = {
              ...fallbackContext,
              city: locatedCity
            };
          }
        } catch {
          // Fall back to persona/default city when live location is unavailable.
        }
        const fallbackStory = generateDailyStory(profile.persona, fallbackContext);

        if (cancelled) return;
        setPersona(profile.persona);
        setAvatar(nextAvatar);
        setTodayContext(fallbackContext);
        setDailyStory(fallbackStory);
        setInitState("ready");

        let resolvedStory = fallbackStory;
        let hasRealStory = false;

        try {
          const conversationId = await ensureTodayConversationId();
          if (conversationId) {
            const todayPayload = await getTodayEvent(conversationId);
            if (!cancelled && todayPayload.event) {
              resolvedStory = buildDailyStoryFromTodayEvent(todayPayload.event, fallbackStory, fallbackContext);
              hasRealStory = true;
              setDailyStory(resolvedStory);
            }
          }
        } catch (error) {
          console.error("Failed to load today event", error);
        }

        try {
          const weatherSnapshot = await getWeatherSnapshot(fallbackContext.city);
          const weatherContext = {
            ...fallbackContext,
            city: weatherSnapshot.cityName || fallbackContext.city,
            weather: weatherSnapshot.weather || fallbackContext.weather
          };
          if (cancelled) return;
          setTodayContext(weatherContext);
          if (!hasRealStory) {
            setDailyStory(generateDailyStory(profile.persona, weatherContext));
          } else {
            setDailyStory((current) => ({
              ...current,
              date: weatherContext.date
            }));
          }
        } catch (error) {
          console.error("Failed to load weather context", error);
        }
      } catch (error) {
        console.error("Failed to initialize /today", error);
        if (!cancelled) {
          setInitState("unauthenticated");
        }
      }
    }

    void initializeToday();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (initState === "unauthenticated") {
      router.replace("/login");
    }
  }, [initState, router]);

  function handleExploreAction() {
    router.push(new Date().getHours() < 21 ? "/journal/today?start=waypoint" : "/journal/today");
  }

  function handleClearData() {
    logoutLocalAccount();
    clearCyberMeLocalData();
    router.push("/");
  }

  function handleUpdateAvatarName(nextName: string) {
    const trimmedName = nextName.trim();
    if (!trimmedName || !persona) return;

    const nextPersona: PersonaSnapshot = {
      ...persona,
      basic_identity: {
        ...persona.basic_identity,
        avatar_name: trimmedName
      }
    };

    const nextAvatar: CyberAvatar = {
      ...avatar,
      display_name: trimmedName
    };

    saveToLocalStorage(STORAGE_KEYS.personaSnapshot, nextPersona);
    saveToLocalStorage(STORAGE_KEYS.cyberAvatar, nextAvatar);
    syncCurrentProfileToActiveAccount();
    setPersona(nextPersona);
    setAvatar(nextAvatar);
  }

  if (initState === "loading") {
    return (
      <main className="cyber-screen app-screen">
        <CyberBackdrop />
        <section className="phone-frame main-app-frame">
          <div className="main-tab-panel">
            <div className="main-header">
              <p className="eyebrow">CYBERME</p>
              <h1 className="page-title">正在进入</h1>
              <p className="page-subtitle">正在检查登录状态并恢复你的虚拟人物档案。</p>
            </div>
          </div>
        </section>
      </main>
    );
  }

  if (initState === "unauthenticated") {
    return (
      <main className="cyber-screen app-screen">
        <CyberBackdrop />
        <section className="phone-frame main-app-frame">
          <div className="main-tab-panel">
            <div className="main-header">
              <p className="eyebrow">CYBERME</p>
              <h1 className="page-title">需要登录</h1>
              <p className="page-subtitle">正在跳转到登录页。如果没有自动跳转，可以手动进入。</p>
            </div>
            <Link className="primary-button full" href="/login">
              前往登录
            </Link>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="cyber-screen app-screen">
      <CyberBackdrop />
      <section className="phone-frame main-app-frame">
        <nav className="top-tabs" aria-label="CYBERME 主导航">
          {[
            { key: "explore", label: "探索", icon: "🗺️" },
            { key: "social", label: "社交", icon: "💬" },
            { key: "features", label: "功能", icon: "✦" },
            { key: "profile", label: "我的", icon: "👤" }
          ].map((tab) => (
            <button
              key={tab.key}
              className={activeTab === tab.key ? "top-tab active" : "top-tab"}
              type="button"
              onClick={() => setActiveTab(tab.key as ActiveTab)}
            >
              <span>{tab.icon}</span>
              {tab.label}
            </button>
          ))}
        </nav>

        {activeTab === "explore" ? (
          <ExploreTab
            avatar={avatar}
            todayContext={todayContext}
            dailyStory={dailyStory}
            onExploreAction={handleExploreAction}
          />
        ) : null}
        {activeTab === "social" ? <SocialTab avatar={avatar} /> : null}
        {activeTab === "features" ? <FeaturesTab /> : null}
        {activeTab === "profile" ? (
          <ProfileTab
            persona={persona}
            avatar={avatar}
            onClearData={handleClearData}
            onUpdateAvatarName={handleUpdateAvatarName}
          />
        ) : null}
      </section>
    </main>
  );
}

function ExploreTab({
  avatar,
  todayContext,
  dailyStory,
  onExploreAction
}: {
  avatar: CyberAvatar;
  todayContext: TodayContext;
  dailyStory: DailyStory;
  onExploreAction: () => void;
}) {
  return (
    <div className="main-tab-panel">
      <div className="main-header">
        <p className="eyebrow">CYBERME CITY ENGINE</p>
        <h1 className="page-title">今日探索</h1>
        <p className="page-subtitle">今天的城市线索、路线与状态都可以从这里开始查看。</p>
      </div>

      <section className="dashboard-card">
        <div className="card-heading">
          <h2>今日基础信息</h2>
          <span className="tag-pill">{todayContext.time}</span>
        </div>
        <div className="context-grid">
          <InfoItem label="日期" value={todayContext.date} />
          <InfoItem label="星期" value={todayContext.weekday} />
          <InfoItem label="城市" value={todayContext.city} />
          <InfoItem label="天气" value={todayContext.weather} />
        </div>
        <p className="soft-note">节日 / 特殊日子：{todayContext.festival}</p>
      </section>

      <TodayMapExplorer
        avatar={avatar}
        city={todayContext.city}
        statusMood={dailyStory.mood}
        statusTheme={dailyStory.theme}
        statusKeywords={dailyStory.keywords}
        statusSummary={dailyStory.story_summary}
        fallbackCurrentPlace={dailyStory.current_place}
        fallbackNextPlace={dailyStory.next_place}
        fallbackWaypoints={dailyStory.waypoints}
        fallbackProgress={dailyStory.progress}
        fallbackTheme={dailyStory.theme}
      />


      <button className="primary-button full explore-action-button" type="button" onClick={onExploreAction}>
        {getExploreButtonText()}
      </button>
    </div>
  );
}

function SocialTab({ avatar }: { avatar: CyberAvatar }) {
  const features = [
    {
      key: "chat",
      title: "聊天",
      description: "进入对话页，继续今天的交流。",
      href: "/chat",
      button: "进入聊天"
    },
    {
      key: "friends",
      title: "朋友广场",
      description: "看看别人的城市动态和路线灵感。",
      href: "/friends",
      button: "进入广场"
    }
  ];

  return (
    <div className="main-tab-panel social-tab-panel">
      <div className="main-header">
        <p className="eyebrow">CYBERME SOCIAL GRID</p>
        <h1 className="page-title">社交</h1>
        <p className="page-subtitle">从这里进入聊天、地图和朋友广场。</p>
      </div>

      <section className="dashboard-card social-status-card">
        <div className="social-avatar-mini">
          <Image src={avatar.avatar_image} alt={avatar.archetype_name} width={84} height={84} />
        </div>
        <div>
          <p className="eyebrow">SOCIAL SIGNAL</p>
          <h2>{avatar.display_name}</h2>
          <p className="soft-note">{avatar.status_line}</p>
        </div>
      </section>

      <div className="feature-grid social-feature-grid">
        {features.map((feature) => (
          <Link className="feature-card feature-card-link social-feature-card" href={feature.href} key={feature.key}>
            <div className="feature-card-head">
              <h2>{feature.title}</h2>
            </div>
            <p>{feature.description}</p>
            <span className="feature-card-entry">{feature.button}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

function FeaturesTab() {
  const features = [
    { key: "map", title: "出行规划", description: "查看路线与地图详情。", href: "/map" },
    { key: "achievements", title: "城市成就", description: "查看探索中掉落的成就徽章。", href: "/achievements" },
    { key: "emotion", title: "情绪状态", description: "看看今天的情绪变化。", href: "/emotion" },
    { key: "history", title: "历史日志", description: "查看过去的本地日志记录。", href: "/history" },
    { key: "memory", title: "记忆档案", description: "预留给长期记忆与情绪关键词。", href: "/memory" }
  ];
  const emotionFeature = features.find((feature) => feature.key === "emotion")!;
  const otherFeatures = features.filter((feature) => feature.key !== "emotion");

  return (
    <div className="main-tab-panel">
      <div className="main-header">
        <p className="eyebrow">FEATURE HUB</p>
        <h1 className="page-title">更多功能</h1>
        <p className="page-subtitle">把更完整的前端页面整合进来，同时保留真实聊天和地图链路。</p>
      </div>

      <div className="feature-hub-layout">
        <Link className="feature-card feature-card-link feature-card-hero" href={emotionFeature.href}>
          <span className="feature-card-kicker">TODAY FEELING</span>
          <div className="feature-card-head">
            <h2>{emotionFeature.title}</h2>
          </div>
          <p>{emotionFeature.description}</p>
          <div className="feature-card-highlight">
            <strong>今日情绪曲线</strong>
            <span>查看距离感、情绪波动和今天留下来的感受痕迹。</span>
          </div>
          <span className="feature-card-entry">进入页面</span>
        </Link>

        <div className="feature-grid feature-grid-quad">
          {otherFeatures.map((feature) => (
            <Link className="feature-card feature-card-link" href={feature.href} key={feature.key}>
              <div className="feature-card-head">
                <h2>{feature.title}</h2>
              </div>
              <p>{feature.description}</p>
              <span className="feature-card-entry">点击进入</span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

function ProfileTab({
  persona,
  avatar,
  onClearData,
  onUpdateAvatarName
}: {
  persona: PersonaSnapshot | null;
  avatar: CyberAvatar;
  onClearData: () => void;
  onUpdateAvatarName: (nextName: string) => void;
}) {
  const [avatarNameDraft, setAvatarNameDraft] = useState(avatar.display_name);

  useEffect(() => {
    setAvatarNameDraft(avatar.display_name);
  }, [avatar.display_name]);

  if (!persona) {
    return (
      <div className="main-tab-panel">
        <div className="main-header">
          <p className="eyebrow">PROFILE</p>
          <h1 className="page-title">个人中心</h1>
          <p className="page-subtitle">这里会保存你的基础信息与偏好。</p>
        </div>
        <section className="dashboard-card empty-profile-card">
          <h2>还没有完成档案</h2>
          <p className="soft-note">先完成定制问卷，再回来查看这里。</p>
          <Link className="primary-button full" href="/questionnaire">
            去定制
          </Link>
        </section>
      </div>
    );
  }

  return (
    <div className="main-tab-panel">
      <div className="main-header">
        <p className="eyebrow">PROFILE</p>
        <h1 className="page-title">个人中心</h1>
        <p className="page-subtitle">查看当前档案与偏好设置。</p>
      </div>

      <section className="dashboard-card profile-hero-card">
        <div className="profile-avatar-wrap">
          <Image src={avatar.avatar_image} alt={avatar.archetype_name} width={120} height={120} />
        </div>
        <h2>{avatar.display_name}</h2>
        <p className="status-line">{avatar.status_line}</p>
        <label className="field-label" style={{ marginTop: "1rem", textAlign: "left", width: "100%" }}>
          虚拟人物名称
          <input
            className="text-input"
            value={avatarNameDraft}
            onChange={(event) => setAvatarNameDraft(event.target.value)}
            placeholder="输入新的虚拟人物名称"
          />
        </label>
        <button
          className="secondary-button full"
          type="button"
          disabled={!avatarNameDraft.trim() || avatarNameDraft.trim() === avatar.display_name}
          onClick={() => onUpdateAvatarName(avatarNameDraft)}
        >
          保存虚拟人物名称
        </button>
        <div className="stats-grid">
          <InfoItem label="形象名称" value={avatar.archetype_name} />
          <InfoItem label="默认城市" value={persona.basic_identity.base_city || "未填写"} />
          <InfoItem label="用户称呼" value={persona.basic_identity.nickname || "未填写"} />
          <InfoItem label="MBTI" value={persona.basic_identity.mbti || "未填写"} />
          <InfoItem label="语气风格" value={display("voice", persona.tone_style.voice)} />
          <InfoItem label="探索风格" value={display("exploration_style", persona.core_traits.exploration_style)} />
        </div>
        <TagGroup title="兴趣标签" tags={persona.preference_tags} />
      </section>

      <section className="dashboard-card settings-card">
        <h2>设置</h2>
        <Link className="secondary-button full" href="/questionnaire">
          重新定制档案
        </Link>
        <button className="secondary-button full" type="button" onClick={onClearData}>
          退出登录并清除本地数据
        </button>
      </section>
    </div>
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

function TagGroup({ title, tags }: { title: string; tags: string[] }) {
  return (
    <div className="tag-section">
      <h3>{title}</h3>
      <div className="tag-list">
        {(tags.length ? tags : ["未填写"]).map((tag) => (
          <span className="tag-pill" key={tag}>
            {tag}
          </span>
        ))}
      </div>
    </div>
  );
}
