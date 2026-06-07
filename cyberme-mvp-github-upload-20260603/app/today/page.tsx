"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CyberBackdrop } from "@/components/CyberBackdrop";
import {
  CyberAvatar,
  PersonaSnapshot,
  STORAGE_KEYS,
  buildCyberAvatar,
  copyToClipboard,
  display,
  saveToLocalStorage
} from "@/lib/cyberme";
import {
  DailyStory,
  TodayContext,
  clearCyberMeLocalData,
  generateDailyStory,
  getCyberMeProfile,
  getExploreButtonText,
  hasCompletedTodayExploration,
  getTodayContext
} from "@/lib/cybermeApi";

type ActiveTab = "explore" | "social" | "features" | "profile";
type ModalState =
  | { type: "none" }
  | { type: "comingSoon" }
  | { type: "endExplore" }
  | { type: "about" }
  | { type: "clearData" };

const mockAvatar: CyberAvatar = {
  avatar_id: "mock_avatar",
  persona_id: "mock_persona",
  user_id: "mock_user",
  cybermeId: "00000001",
  display_name: "CyberMe-01",
  status_line: "正在城市的夜色里替你收集城市碎片。",
  archetype_id: 2,
  archetype_key: "night_wanderer",
  archetype_name: "夜色漫游者",
  gender_version: "neutral",
  avatar_image: "/cyberme-avatars/male_02_night_wanderer.png",
  visual_style: "night_walker",
  avatar_prompt: "A pixel cyber avatar walking in a neon city.",
  persona_summary: "夜色漫游者会带着安静好奇的能量，在城市里慢慢行动。",
  city_summary: "默认探索城市是墨尔本。TA 更容易被咖啡、河边和夜景吸引。",
  tone_summary: "CyberMe 会用温柔陪伴型的方式，以简洁中文和你对话。",
  created_at: new Date().toISOString()
};

export default function MainAppPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<ActiveTab>("explore");
  const [persona, setPersona] = useState<PersonaSnapshot | null>(null);
  const [avatar, setAvatar] = useState<CyberAvatar>(mockAvatar);
  const [todayContext, setTodayContext] = useState<TodayContext>(() => getTodayContext(null));
  const [dailyStory, setDailyStory] = useState<DailyStory>(() => generateDailyStory(null, getTodayContext(null)));
  const [todayExplorationCompleted, setTodayExplorationCompleted] = useState(false);
  const [modal, setModal] = useState<ModalState>({ type: "none" });

  useEffect(() => {
    const profile = getCyberMeProfile();
    const nextAvatar = profile.avatar ?? (profile.persona ? buildCyberAvatar(profile.persona) : mockAvatar);
    if (profile.persona && !profile.avatar) saveToLocalStorage(STORAGE_KEYS.cyberAvatar, nextAvatar);

    const context = getTodayContext(profile.persona);
    setPersona(profile.persona);
    setAvatar(nextAvatar);
    setTodayContext(context);
    setDailyStory(generateDailyStory(profile.persona, context));
    setTodayExplorationCompleted(hasCompletedTodayExploration(context.date));
  }, []);

  const exploreButtonText = todayExplorationCompleted ? "查看今日情况" : getExploreButtonText(todayContext.date);

  function handleExploreAction() {
    if (todayExplorationCompleted) {
      router.push("/journal/today?mode=normal&view=complete");
      return;
    }

    if (new Date().getHours() < 21) {
      setModal({ type: "endExplore" });
      return;
    }
    router.push("/journal/today?mode=normal");
  }

  function goToFeature() {
    setModal({ type: "comingSoon" });
  }

  function handleClearData() {
    clearCyberMeLocalData();
    router.push("/");
  }

  return (
    <main className="cyber-screen app-screen">
      <CyberBackdrop />
      <section className="phone-frame main-app-frame">
        <TopTabs activeTab={activeTab} onChange={setActiveTab} />

        {activeTab === "explore" ? (
          <ExploreTab
            avatar={avatar}
            todayContext={todayContext}
            dailyStory={dailyStory}
            buttonText={exploreButtonText}
            onExploreAction={handleExploreAction}
          />
        ) : null}
        {activeTab === "social" ? <SocialTab avatar={avatar} /> : null}
        {activeTab === "features" ? <FeaturesTab onFeatureClick={goToFeature} /> : null}
        {activeTab === "profile" ? (
          <ProfileTab
            persona={persona}
            avatar={avatar}
            onComingSoon={goToFeature}
            onAbout={() => setModal({ type: "about" })}
            onClearData={() => setModal({ type: "clearData" })}
          />
        ) : null}
      </section>

      <ComingSoonModal modal={modal} onClose={() => setModal({ type: "none" })} onConfirmEnd={() => router.push("/journal/today?mode=early")} onConfirmClear={handleClearData} />
    </main>
  );
}

function TopTabs({ activeTab, onChange }: { activeTab: ActiveTab; onChange: (tab: ActiveTab) => void }) {
  const tabs: Array<{ key: ActiveTab; label: string; icon: string }> = [
    { key: "explore", label: "探索", icon: "🗺️" },
    { key: "social", label: "社交", icon: "💬" },
    { key: "features", label: "更多功能", icon: "✨" },
    { key: "profile", label: "个人中心", icon: "👤" }
  ];

  return (
    <nav className="top-tabs" aria-label="CYBERME 主菜单">
      {tabs.map((tab) => (
        <button className={activeTab === tab.key ? "top-tab active" : "top-tab"} key={tab.key} type="button" onClick={() => onChange(tab.key)}>
          <span>{tab.icon}</span>
          {tab.label}
        </button>
      ))}
    </nav>
  );
}

function ExploreTab({
  avatar,
  todayContext,
  dailyStory,
  buttonText,
  onExploreAction
}: {
  avatar: CyberAvatar;
  todayContext: TodayContext;
  dailyStory: DailyStory;
  buttonText: string;
  onExploreAction: () => void;
}) {
  return (
    <div className="main-tab-panel">
      <HeaderBlock title="今日探索" subtitle="你的 CyberMe 正在城市中替你生活。" />
      <TodayContextCard context={todayContext} />
      <MiniMapCard avatar={avatar} story={dailyStory} />
      <DailyStatusCard story={dailyStory} />
      <button className="primary-button full explore-action-button" type="button" onClick={onExploreAction}>
        {buttonText}
      </button>
    </div>
  );
}

function HeaderBlock({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="main-header">
      <p className="eyebrow">CYBERME CITY ENGINE</p>
      <h1 className="page-title">{title}</h1>
      <p className="page-subtitle">{subtitle}</p>
    </div>
  );
}

function SocialTab({ avatar }: { avatar: CyberAvatar }) {
  const socialFeatures = [
    {
      key: "chat",
      icon: "⌁",
      title: "和 CyberMe 聊天",
      description: "问问你的赛博分身今天去了哪里、看见了什么，或者只是让它陪你说几句话。",
      href: "/chat",
      button: "进入聊天"
    },
    {
      key: "friends",
      icon: "◎",
      title: "遇见其他 CyberMe",
      description: "未来你可以遇见其他用户的赛博分身，交换城市故事、路线和今日心情。",
      href: "/friends",
      button: "进入交友"
    }
  ];

  return (
    <div className="main-tab-panel social-tab-panel">
      <HeaderBlock title="社交" subtitle="和你的 CyberMe 说说话，也可以遇见其他城市里的分身。" />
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
        {socialFeatures.map((feature) => (
          <section className="feature-card social-feature-card" key={feature.key}>
            <span className="feature-icon">{feature.icon}</span>
            <h2>{feature.title}</h2>
            <p>{feature.description}</p>
            <span className="soon-pill">即将开放</span>
            <Link className="secondary-button full" href={feature.href}>{feature.button}</Link>
          </section>
        ))}
      </div>
    </div>
  );
}

function TodayContextCard({ context }: { context: TodayContext }) {
  return (
    <section className="dashboard-card">
      <div className="card-heading">
        <h2>今日基础信息</h2>
        <span className="tag-pill">{context.time}</span>
      </div>
      <div className="context-grid">
        <InfoItem label="日期" value={context.date} />
        <InfoItem label="星期" value={context.weekday} />
        <InfoItem label="城市" value={context.city} />
        <InfoItem label="天气" value={context.weather} />
      </div>
      <p className="soft-note">节日 / 特殊日子：{context.festival}</p>
    </section>
  );
}

function MiniMapCard({ avatar, story }: { avatar: CyberAvatar; story: DailyStory }) {
  return (
    <section className="dashboard-card">
      <div className="card-heading">
        <h2>城市地图</h2>
        <span className="tag-pill">探索 {story.progress.current} / {story.progress.total}</span>
      </div>
      <div className="mini-map">
        <div className="map-route" />
        <span className="map-dot dot-a" />
        <span className="map-dot dot-b" />
        <span className="map-dot dot-c" />
        <div className="map-avatar">
          <Image src={avatar.avatar_image} alt={avatar.archetype_name} width={70} height={70} />
        </div>
      </div>
      <div className="route-grid">
        <InfoItem label="当前地点" value={story.current_place} />
        <InfoItem label="下一站" value={story.next_place} />
      </div>
      <div className="waypoint-list">
        {story.waypoints.map((point, index) => (
          <span className="tag-pill" key={`${point.name}-${index}`}>{point.name}</span>
        ))}
      </div>
    </section>
  );
}

function DailyStatusCard({ story }: { story: DailyStory }) {
  return (
    <section className="dashboard-card">
      <div className="card-heading">
        <h2>今日状态</h2>
        <span className="tag-pill">{story.mood}</span>
      </div>
      <InfoItem label="今日主题" value={story.theme} />
      <div className="tag-section">
        <h3>今日关键词</h3>
        <div className="tag-list">
          {story.keywords.map((keyword) => (
            <span className="tag-pill" key={keyword}>{keyword}</span>
          ))}
        </div>
      </div>
      <p className="soft-note">{story.story_summary}</p>
    </section>
  );
}

function FeaturesTab({ onFeatureClick }: { onFeatureClick: (featureKey: string) => void }) {
  const features = [
    { key: "achievements", icon: "✦", title: "城市成就", description: "查看 CyberMe 在每日探索中收集到的成就徽章。", href: "/achievements" },
    { key: "emotion", icon: "◒", title: "情绪系统", description: "对比 CyberMe 今天在城市里的情绪状态，和你现实生活中的心情状态。", href: "/emotion" },
    { key: "wardrobe", icon: "◈", title: "分身换装", description: "为你的 CyberMe 更换衣服、配饰和不同赛博风格。", href: "/wardrobe", open: false },
    { key: "memory", icon: "▣", title: "记忆档案", description: "查看 CyberMe 收藏的长期城市记忆、地点片段和情绪关键词。", href: "/memory", open: true },
    { key: "city-dex", icon: "⌖", title: "城市图鉴", description: "查看已点亮的地点、隐藏路线和城市碎片。", href: "/city-dex", open: true }
  ];

  return (
    <div className="main-tab-panel">
      <HeaderBlock title="更多功能" subtitle="更多和 CyberMe 互动的方式，将在后续开放。" />
      <div className="feature-grid">
        {features.map((feature) => (
          <section className="feature-card" key={feature.key}>
            <span className="feature-icon">{feature.icon}</span>
            <h2>{feature.title}</h2>
            <p>{feature.description}</p>
            <span className="soon-pill">{feature.open === false ? "即将开放" : "已开放"}</span>
            {feature.href ? (
              <Link className="secondary-button full" href={feature.href}>进入</Link>
            ) : (
              <button className="secondary-button full" type="button" onClick={() => onFeatureClick(feature.key)}>
                进入
              </button>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}

function ProfileTab({
  persona,
  avatar,
  onComingSoon,
  onAbout,
  onClearData
}: {
  persona: PersonaSnapshot | null;
  avatar: CyberAvatar;
  onComingSoon: () => void;
  onAbout: () => void;
  onClearData: () => void;
}) {
  const [idCopied, setIdCopied] = useState(false);

  async function handleCopyCyberMeId() {
    await copyToClipboard(avatar.cybermeId);
    setIdCopied(true);
    window.setTimeout(() => setIdCopied(false), 1600);
  }

  if (!persona) {
    return (
      <div className="main-tab-panel">
        <HeaderBlock title="个人中心" subtitle="这里会保存你和 CyberMe 的基础信息。" />
        <section className="dashboard-card empty-profile-card">
          <h2>还没有生成 CyberMe</h2>
          <p className="soft-note">请先完成定制问卷，让系统认识你。</p>
          <Link className="primary-button full" href="/questionnaire">去定制</Link>
        </section>
      </div>
    );
  }

  return (
    <div className="main-tab-panel">
      <HeaderBlock title="个人中心" subtitle="查看你和 CyberMe 的城市探索档案。" />
      <section className="dashboard-card profile-hero-card">
        <div className="profile-avatar-wrap">
          <Image src={avatar.avatar_image} alt={avatar.archetype_name} width={120} height={120} />
        </div>
        <h2>{avatar.display_name}</h2>
        <div className="cyberme-id-card compact-id-card">
          <div>
            <span>CyberMe ID</span>
            <strong>{avatar.cybermeId}</strong>
          </div>
          <button type="button" onClick={handleCopyCyberMeId}>{idCopied ? "已复制" : "复制 ID"}</button>
        </div>
        <p className="status-line">{avatar.status_line}</p>
        <div className="stats-grid">
          <InfoItem label="形象名称" value={avatar.archetype_name} />
          <InfoItem label="CyberMe ID" value={avatar.cybermeId} />
          <InfoItem label="默认城市" value={persona.basic_identity.base_city || "未填写"} />
          <InfoItem label="用户称呼" value={persona.basic_identity.nickname || "未填写"} />
          <InfoItem label="MBTI" value={persona.basic_identity.mbti || "未填写"} />
          <InfoItem label="语气风格" value={display("voice", persona.tone_style.voice)} />
          <InfoItem label="探索风格" value={display("exploration_style", persona.core_traits.exploration_style)} />
        </div>
        <TagGroup title="兴趣标签" tags={persona.preference_tags} />
      </section>

      <section className="dashboard-card">
        <div className="card-heading">
          <h2>城市成就</h2>
          <span className="soon-pill">收藏</span>
        </div>
        <p className="soft-note">查看 CyberMe 已获得的城市徽章，以及还没有被城市交到你手里的隐藏成就。</p>
        <Link className="secondary-button full" href="/achievements">进入城市成就</Link>
      </section>

      <section className="dashboard-card">
        <div className="card-heading">
          <h2>情绪系统</h2>
          <span className="soon-pill">今日状态</span>
        </div>
        <p className="soft-note">查看你和 CyberMe 的每日情绪距离，记录现实生活和城市分身之间的微妙错位。</p>
        <Link className="secondary-button full" href="/emotion">进入情绪系统</Link>
      </section>

      <section className="dashboard-card">
        <div className="card-heading">
          <h2>历史路线</h2>
          <span className="soon-pill">路线档案</span>
        </div>
        <p className="soft-note">查看 CyberMe 过去的城市探索路线、地点收藏和晚间日志片段。</p>
        <Link className="secondary-button full" href="/history">进入历史路线</Link>
      </section>

      <section className="dashboard-card settings-card">
        <h2>设置</h2>
        <Link className="secondary-button full" href="/questionnaire">重新定制 CyberMe</Link>
        <button className="secondary-button full" type="button" onClick={onClearData}>清除本地数据</button>
        <button className="secondary-button full" type="button" onClick={onAbout}>关于 CYBERME</button>
        <button className="secondary-button full" type="button" onClick={onComingSoon}>更多设置</button>
      </section>
    </div>
  );
}

function ComingSoonModal({
  modal,
  onClose,
  onConfirmEnd,
  onConfirmClear
}: {
  modal: ModalState;
  onClose: () => void;
  onConfirmEnd: () => void;
  onConfirmClear: () => void;
}) {
  if (modal.type === "none") return null;

  if (modal.type === "endExplore") {
    return (
      <div className="modal-backdrop">
        <section className="cyber-modal">
          <h2>提前结束探索</h2>
          <p>现在结束探索后，CyberMe 会根据目前的路线生成一篇提前日志。</p>
          <div className="modal-actions">
            <button className="secondary-button full" type="button" onClick={onClose}>取消</button>
            <button className="primary-button full" type="button" onClick={onConfirmEnd}>确认结束</button>
          </div>
        </section>
      </div>
    );
  }

  if (modal.type === "clearData") {
    return (
      <div className="modal-backdrop">
        <section className="cyber-modal">
          <h2>清除本地数据</h2>
          <p>确定要清除本地 CyberMe 数据吗？</p>
          <div className="modal-actions">
            <button className="secondary-button full" type="button" onClick={onClose}>取消</button>
            <button className="primary-button full" type="button" onClick={onConfirmClear}>确认清除</button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="modal-backdrop">
      <section className="cyber-modal">
        <h2>{modal.type === "about" ? "关于 CYBERME" : "功能等待开发，尽情期待"}</h2>
        <p>{modal.type === "about" ? "CYBERME 是你的赛博分身，它会在城市中替你探索、记录和生活。" : "功能等待开发，尽情期待"}</p>
        <button className="primary-button full" type="button" onClick={onClose}>知道了</button>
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
          <span className="tag-pill" key={tag}>{tag}</span>
        ))}
      </div>
    </div>
  );
}
