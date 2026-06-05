"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CyberBackdrop } from "@/components/CyberBackdrop";
import { TodayMapExplorer } from "@/components/today/TodayMapExplorer";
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

type ActiveTab = "explore" | "social" | "features" | "profile";

const fallbackAvatar: CyberAvatar = {
  avatar_id: "mock_avatar",
  persona_id: "mock_persona",
  user_id: "mock_user",
  display_name: "CyberMe-01",
  status_line: "正在城市里替你缓慢移动。",
  archetype_id: 2,
  archetype_key: "night_wanderer",
  archetype_name: "夜色漫游者",
  gender_version: "neutral",
  avatar_image: "/cyberme-avatars/male_02_night_wanderer.png",
  visual_style: "night_walker",
  avatar_prompt: "",
  persona_summary: "安静、敏感，擅长在城市边缘收集情绪。",
  city_summary: "偏好慢路线和夜色。",
  tone_summary: "温柔但克制。",
  created_at: new Date().toISOString()
};

export default function TodayPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<ActiveTab>("explore");
  const [persona, setPersona] = useState<PersonaSnapshot | null>(null);
  const [avatar, setAvatar] = useState<CyberAvatar>(fallbackAvatar);
  const [todayContext, setTodayContext] = useState<TodayContext>(() => getTodayContext(null));
  const [dailyStory, setDailyStory] = useState<DailyStory>(() => generateDailyStory(null, getTodayContext(null)));

  useEffect(() => {
    const profile = getCyberMeProfile();
    const nextAvatar = profile.avatar ?? (profile.persona ? buildCyberAvatar(profile.persona) : fallbackAvatar);

    if (profile.persona && !profile.avatar) {
      saveToLocalStorage(STORAGE_KEYS.cyberAvatar, nextAvatar);
    }

    const context = getTodayContext(profile.persona);
    setPersona(profile.persona);
    setAvatar(nextAvatar);
    setTodayContext(context);
    setDailyStory(generateDailyStory(profile.persona, context));
  }, []);

  function handleExploreAction() {
    router.push("/journal/today");
  }

  function handleClearData() {
    clearCyberMeLocalData();
    router.push("/");
  }

  return (
    <main className="cyber-screen app-screen">
      <CyberBackdrop />
      <section className="phone-frame main-app-frame">
        <nav className="top-tabs" aria-label="CYBERME 主导航">
          {[
            { key: "explore", label: "探索", icon: "🗺️" },
            { key: "social", label: "社交", icon: "💬" },
            { key: "features", label: "更多功能", icon: "✦" },
            { key: "profile", label: "个人中心", icon: "👤" }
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
            persona={persona}
            todayContext={todayContext}
            dailyStory={dailyStory}
            onExploreAction={handleExploreAction}
          />
        ) : null}
        {activeTab === "social" ? <SocialTab avatar={avatar} /> : null}
        {activeTab === "features" ? <FeaturesTab /> : null}
        {activeTab === "profile" ? <ProfileTab persona={persona} avatar={avatar} onClearData={handleClearData} /> : null}
      </section>
    </main>
  );
}

function ExploreTab({
  avatar,
  persona,
  todayContext,
  dailyStory,
  onExploreAction
}: {
  avatar: CyberAvatar;
  persona: PersonaSnapshot | null;
  todayContext: TodayContext;
  dailyStory: DailyStory;
  onExploreAction: () => void;
}) {
  return (
    <div className="main-tab-panel">
      <div className="main-header">
        <p className="eyebrow">CYBERME CITY ENGINE</p>
        <h1 className="page-title">今日探索</h1>
        <p className="page-subtitle">你的 CyberMe 正在城市里替你生活一小段，也可以直接发起地图探索。</p>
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
        fallbackCurrentPlace={dailyStory.current_place}
        fallbackNextPlace={dailyStory.next_place}
        fallbackWaypoints={dailyStory.waypoints}
        fallbackProgress={dailyStory.progress}
        fallbackTheme={dailyStory.theme}
      />

      <section className="dashboard-card">
        <div className="card-heading">
          <h2>今日状态</h2>
          <span className="tag-pill">{dailyStory.mood}</span>
        </div>
        <InfoItem label="今日主题" value={dailyStory.theme} />
        <div className="tag-section">
          <h3>今日关键词</h3>
          <div className="tag-list">
            {dailyStory.keywords.map((keyword) => (
              <span className="tag-pill" key={keyword}>
                {keyword}
              </span>
            ))}
          </div>
        </div>
        <p className="soft-note">{dailyStory.story_summary}</p>
      </section>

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
      title: "和 CyberMe 聊天",
      description: "进入已经接好后端的真实对话页。",
      href: "/chat",
      button: "进入聊天"
    },
    {
      key: "map",
      title: "城市地图规划",
      description: "进入真实地图和路线页，查看今日事件与路线结果。",
      href: "/map",
      button: "打开地图"
    },
    {
      key: "friends",
      title: "遇见其他 CyberMe",
      description: "查看本地 mock 的朋友广场页面。",
      href: "/friends",
      button: "进入交友"
    }
  ];

  return (
    <div className="main-tab-panel social-tab-panel">
      <div className="main-header">
        <p className="eyebrow">CYBERME SOCIAL GRID</p>
        <h1 className="page-title">社交</h1>
        <p className="page-subtitle">和你的 CyberMe 对话，也可以进入更多外围页面。</p>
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
          <section className="feature-card social-feature-card" key={feature.key}>
            <h2>{feature.title}</h2>
            <p>{feature.description}</p>
            <span className="soon-pill">{feature.key === "chat" || feature.key === "map" ? "已开放" : "即将开放"}</span>
            <Link className="secondary-button full" href={feature.href}>
              {feature.button}
            </Link>
          </section>
        ))}
      </div>
    </div>
  );
}

function FeaturesTab() {
  const features = [
    { key: "map", title: "出行规划", description: "使用已接入后端的真实地图能力。", href: "/map" },
    { key: "achievements", title: "城市成就", description: "查看探索中掉落的成就徽章。", href: "/achievements" },
    { key: "emotion", title: "情绪系统", description: "对比 CyberMe 与你的今日情绪状态。", href: "/emotion" },
    { key: "history", title: "历史日志", description: "查看过去的本地日志记录。", href: "/history" },
    { key: "memory", title: "记忆档案", description: "预留给长期记忆与情绪关键词。", href: "/memory" }
  ];

  return (
    <div className="main-tab-panel">
      <div className="main-header">
        <p className="eyebrow">FEATURE HUB</p>
        <h1 className="page-title">更多功能</h1>
        <p className="page-subtitle">把更完整的前端页面整合进来，同时保留真实聊天和地图链路。</p>
      </div>

      <div className="feature-grid">
        {features.map((feature) => (
          <section className="feature-card" key={feature.key}>
            <h2>{feature.title}</h2>
            <p>{feature.description}</p>
            <span className="soon-pill">
              {feature.key === "map" || feature.key === "achievements" || feature.key === "emotion" ? "已开放" : "即将开放"}
            </span>
            <Link className="secondary-button full" href={feature.href}>
              进入
            </Link>
          </section>
        ))}
      </div>
    </div>
  );
}

function ProfileTab({
  persona,
  avatar,
  onClearData
}: {
  persona: PersonaSnapshot | null;
  avatar: CyberAvatar;
  onClearData: () => void;
}) {
  if (!persona) {
    return (
      <div className="main-tab-panel">
        <div className="main-header">
          <p className="eyebrow">PROFILE</p>
          <h1 className="page-title">个人中心</h1>
          <p className="page-subtitle">这里会保存你和 CyberMe 的基础信息。</p>
        </div>
        <section className="dashboard-card empty-profile-card">
          <h2>还没有生成 CyberMe</h2>
          <p className="soft-note">请先完成定制问卷，让系统认识你。</p>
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
        <p className="page-subtitle">查看你和 CyberMe 的当前档案。</p>
      </div>

      <section className="dashboard-card profile-hero-card">
        <div className="profile-avatar-wrap">
          <Image src={avatar.avatar_image} alt={avatar.archetype_name} width={120} height={120} />
        </div>
        <h2>{avatar.display_name}</h2>
        <p className="status-line">{avatar.status_line}</p>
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
          重新定制 CyberMe
        </Link>
        <button className="secondary-button full" type="button" onClick={onClearData}>
          清除本地数据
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
