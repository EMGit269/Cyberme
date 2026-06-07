"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { CyberBackdrop } from "@/components/CyberBackdrop";
import { AchievementWithUnlockInfo } from "@/lib/achievements";
import { CyberAvatar, STORAGE_KEYS, buildCyberAvatar, loadFromLocalStorage, saveToLocalStorage } from "@/lib/cyberme";
import { getCyberMeProfile, getTodayContext } from "@/lib/cybermeApi";
import { MockCyberFriend } from "@/data/mockCyberFriends";
import { getTodayDroppedFriend, tryDropFriendFromExploration } from "@/lib/cybermeSocial";
import {
  DailyJournal,
  JournalWaypoint,
  collectPlaceToMemoryArchive,
  generatePlaceImage,
  getMemoryArchive,
  getOrCreateTodayJournal,
  markJournalAchievement,
  markJournalCityDexUnlocked,
  markJournalPlaceCollected,
  markJournalSavedToHistory,
  saveRouteToHistory,
  tryDropAchievementFromWaypoint,
  unlockCityDexPlace
} from "@/lib/dailyJournal";

type JournalStage = "overview" | "waypoint" | "complete";

const fallbackAvatar: CyberAvatar = {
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

export default function TodayJournalPage() {
  const [journal, setJournal] = useState<DailyJournal | null>(null);
  const [avatar, setAvatar] = useState<CyberAvatar>(fallbackAvatar);
  const [stage, setStage] = useState<JournalStage>("overview");
  const [waypointIndex, setWaypointIndex] = useState(0);
  const [toast, setToast] = useState("");
  const [droppedAchievement, setDroppedAchievement] = useState<AchievementWithUnlockInfo | null>(null);
  const [droppedFriend, setDroppedFriend] = useState<MockCyberFriend | null>(null);
  const [showDropModal, setShowDropModal] = useState(false);

  useEffect(() => {
    const { persona, avatar: storedAvatar } = getCyberMeProfile();
    const nextAvatar = storedAvatar ?? (persona ? buildCyberAvatar(persona) : fallbackAvatar);
    if (persona && !storedAvatar) saveToLocalStorage(STORAGE_KEYS.cyberAvatar, nextAvatar);

    const context = getTodayContext(persona);
    const params = new URLSearchParams(window.location.search);
    const mode = params.get("mode") === "early" ? "early" : "normal";

    const nextJournal = getOrCreateTodayJournal(persona, nextAvatar, context, mode);
    setAvatar(nextAvatar);
    setJournal(nextJournal);
    setDroppedFriend(getTodayDroppedFriend(nextJournal.date));
    if (params.get("view") === "complete" && nextJournal.savedToHistory) {
      setStage("complete");
    }
  }, []);

  const currentWaypoint = useMemo(() => journal?.route.waypoints[waypointIndex] ?? null, [journal, waypointIndex]);

  useEffect(() => {
    if (!journal || !currentWaypoint || stage !== "waypoint") return;
    if (journal.unlockedCityDexPlaces.includes(currentWaypoint.placeId)) return;

    const { created } = unlockCityDexPlace(currentWaypoint, journal);
    const nextJournal = markJournalCityDexUnlocked(journal, currentWaypoint.placeId);
    setJournal(nextJournal);
    setToast(created ? `城市图鉴已点亮：${currentWaypoint.name}` : `城市图鉴已更新：${currentWaypoint.name}`);
  }, [currentWaypoint, journal, stage]);

  if (!journal) {
    return (
      <main className="cyber-screen app-screen">
        <CyberBackdrop />
        <section className="phone-frame main-app-frame">
          <div className="main-tab-panel">
            <section className="dashboard-card empty-profile-card">
              <h1 className="page-title">今日日志</h1>
              <p className="soft-note">CyberMe 正在整理今晚的城市记录。</p>
            </section>
          </div>
        </section>
      </main>
    );
  }

  function startWaypointReview() {
    setStage("waypoint");
    setWaypointIndex(0);
    setToast("");
  }

  function collectCurrentPlace() {
    if (!journal || !currentWaypoint) return;
    const { created } = collectPlaceToMemoryArchive(currentWaypoint, journal);
    if (created || !journal.collectedPlaces.includes(currentWaypoint.placeId)) {
      setJournal(markJournalPlaceCollected(journal, currentWaypoint.placeId));
    }
    setToast(created ? `已收藏到记忆档案：${currentWaypoint.name}` : "这个地点已经在记忆档案里了");
  }

  function continueFromWaypoint() {
    if (!journal || !currentWaypoint) return;

    let nextJournal = journal;
    const { persona } = getCyberMeProfile();
    const achievement = tryDropAchievementFromWaypoint(nextJournal, currentWaypoint, persona);
    if (achievement && !nextJournal.unlockedAchievements.includes(achievement.id)) {
      nextJournal = markJournalAchievement(nextJournal, achievement.id);
      setDroppedAchievement(achievement);
      setShowDropModal(true);
    }

    if (waypointIndex < nextJournal.route.waypoints.length - 1) {
      setJournal(nextJournal);
      setWaypointIndex((index) => index + 1);
      setToast("");
      return;
    }

    const newFriend = tryDropFriendFromExploration(nextJournal, persona);
    if (newFriend) setDroppedFriend(newFriend);

    const saved = markJournalSavedToHistory(nextJournal);
    saveRouteToHistory(saved);
    setJournal(saved);
    setStage("complete");
    setToast("历史路线已保存");
  }

  return (
    <main className="cyber-screen app-screen">
      <CyberBackdrop />
      <section className="phone-frame main-app-frame journal-frame">
        <div className="main-tab-panel">
          <div className="main-header">
            <p className="eyebrow">CYBERME DAILY JOURNAL</p>
            <h1 className="page-title">{stage === "complete" ? "今日日志已保存" : "今日日志"}</h1>
            <p className="page-subtitle">
              {journal.date} · {journal.city} · {journal.mode === "early" ? "提前结束探索" : "夜间完整日志"}
            </p>
          </div>

          {stage === "overview" ? (
            <JournalOverview journal={journal} avatar={avatar} onContinue={startWaypointReview} />
          ) : null}

          {stage === "waypoint" && currentWaypoint ? (
            <PolaroidJournalDeck
              waypoints={journal.route.waypoints}
              currentIndex={waypointIndex}
              journal={journal}
              cyberAvatar={avatar}
              onCollectPlace={collectCurrentPlace}
              onNext={continueFromWaypoint}
            />
          ) : null}

          {stage === "complete" ? (
            <JournalComplete journal={journal} droppedAchievement={droppedAchievement} droppedFriend={droppedFriend} />
          ) : null}

          {toast ? <p className="journal-toast">{toast}</p> : null}
        </div>
      </section>
      {showDropModal && droppedAchievement ? (
        <AchievementDropModal achievement={droppedAchievement} onClose={() => setShowDropModal(false)} />
      ) : null}
    </main>
  );
}

function JournalOverview({ journal, avatar, onContinue }: { journal: DailyJournal; avatar: CyberAvatar; onContinue: () => void }) {
  return (
    <>
      <section className="dashboard-card journal-overview-card">
        <div className="card-heading">
          <h2>今日路线总览</h2>
          <span className="tag-pill">{journal.route.waypoints.length} 个地点</span>
        </div>
        <JournalRouteMap journal={journal} avatar={avatar} />
        <p className="journal-content">{journal.overviewText}</p>
      </section>
      <button className="primary-button full" type="button" onClick={onContinue}>继续</button>
    </>
  );
}

function JournalRouteMap({ journal, avatar }: { journal: DailyJournal; avatar: CyberAvatar }) {
  return (
    <div className="journal-map">
      <div className="journal-route-line" />
      {journal.route.waypoints.map((point, index) => (
        <div className={`journal-map-point point-${index + 1}`} key={point.placeId}>
          <span>{point.order}</span>
          <strong>{point.name}</strong>
        </div>
      ))}
      <div className="journal-map-avatar">
        <Image src={avatar.avatar_image} alt={avatar.archetype_name} width={92} height={92} />
      </div>
    </div>
  );
}

function PolaroidJournalDeck({
  waypoints,
  journal,
  cyberAvatar,
  currentIndex,
  onCollectPlace,
  onNext
}: {
  waypoints: JournalWaypoint[];
  journal: DailyJournal;
  cyberAvatar: CyberAvatar;
  currentIndex: number;
  onCollectPlace: () => void;
  onNext: () => void;
}) {
  const [isAnimating, setIsAnimating] = useState(false);
  const [leavingIndex, setLeavingIndex] = useState<number | null>(null);

  function handleNextPolaroid() {
    if (isAnimating) return;
    setIsAnimating(true);
    setLeavingIndex(currentIndex);

    window.setTimeout(() => {
      onNext();
      setLeavingIndex(null);
      setIsAnimating(false);
    }, 430);
  }

  return (
    <section className="dashboard-card polaroid-section">
      <div className="polaroid-progress-row">
        <div>
          <p className="eyebrow">CYBERME CITY ALBUM</p>
          <h2>CyberMe 的城市相册 · {currentIndex + 1} / {waypoints.length}</h2>
        </div>
        <div className="progress-dots" aria-label={`今日拍立得 ${currentIndex + 1} / ${waypoints.length}`}>
          {waypoints.map((point, index) => (
            <span
              className={`dot ${index < currentIndex ? "done" : index === currentIndex ? "active" : "pending"}`}
              key={point.placeId}
            />
          ))}
        </div>
      </div>

      <div className="polaroid-deck">
        {waypoints.map((waypoint, cardIndex) => (
          <PolaroidCard
            waypoint={waypoint}
            journal={journal}
            cyberAvatar={cyberAvatar}
            cardIndex={cardIndex}
            currentIndex={currentIndex}
            leavingIndex={leavingIndex}
            isLast={cardIndex === waypoints.length - 1}
            isAnimating={isAnimating}
            onCollectPlace={onCollectPlace}
            onNext={handleNextPolaroid}
            key={waypoint.placeId}
          />
        ))}
      </div>
    </section>
  );
}

function PolaroidCard({
  waypoint,
  journal,
  cyberAvatar,
  cardIndex,
  currentIndex,
  leavingIndex,
  isLast,
  isAnimating,
  onCollectPlace,
  onNext
}: {
  waypoint: JournalWaypoint;
  journal: DailyJournal;
  cyberAvatar: CyberAvatar;
  cardIndex: number;
  currentIndex: number;
  leavingIndex: number | null;
  isLast: boolean;
  isAnimating: boolean;
  onCollectPlace: () => void;
  onNext: () => void;
}) {
  const collected = journal.collectedPlaces.includes(waypoint.placeId) || getMemoryArchive().some((item) => item.placeId === waypoint.placeId);
  const offset = cardIndex - currentIndex;
  const leaving = leavingIndex === cardIndex;
  const visible = offset >= 0 && offset <= 2;
  const active = offset === 0 && !leaving;
  const style = getPolaroidStyle(offset, leaving);

  return (
    <article
      className={`polaroid-card ${active ? "active" : ""} ${leaving ? "leaving" : ""}`}
      style={style}
      aria-hidden={!visible}
    >
      <PolaroidImage waypoint={waypoint} cyberAvatar={cyberAvatar} />
      <div className="polaroid-caption">
        <div className="polaroid-title-row">
          <div>
            <p className="polaroid-index">{String(waypoint.order).padStart(2, "0")} / 05</p>
            <h3 className="polaroid-place-title">{waypoint.name}</h3>
          </div>
          <span className="polaroid-mood-pill">{waypoint.moodTag}</span>
        </div>
        <p className="polaroid-diary-text">{waypoint.diaryText}</p>
        <p className="polaroid-prompt">图像提示词：{waypoint.imagePrompt}</p>
        <div className="polaroid-actions">
          <button className="secondary-button full" type="button" onClick={onCollectPlace} disabled={!active || isAnimating}>
            {collected ? "已收藏" : "收藏地点"}
          </button>
          <button className="primary-button full" type="button" onClick={onNext} disabled={!active || isAnimating}>
            {isLast ? "完成日志" : "继续"}
          </button>
        </div>
      </div>
    </article>
  );
}

function PolaroidImage({ waypoint, cyberAvatar }: { waypoint: JournalWaypoint; cyberAvatar: CyberAvatar }) {
  const [missing, setMissing] = useState(false);

  return (
    <div className="polaroid-image-wrap">
      {missing ? (
        <div className="polaroid-image-placeholder">
          <span>AI 合影图待生成</span>
          <small>{waypoint.name} · {cyberAvatar.archetype_name}</small>
        </div>
      ) : (
        <Image
          className="polaroid-image"
          src={generatePlaceImage(waypoint)}
          alt={`${waypoint.name} 和 ${cyberAvatar.archetype_name}`}
          width={640}
          height={480}
          onError={() => setMissing(true)}
        />
      )}
    </div>
  );
}

function getPolaroidStyle(offset: number, leaving: boolean) {
  if (leaving) {
    return {
      zIndex: 8,
      opacity: 0,
      transform: "translateX(-120%) translateY(-40px) rotate(-12deg) scale(0.96)",
      pointerEvents: "none" as const
    };
  }

  if (offset === 0) {
    return {
      zIndex: 5,
      opacity: 1,
      transform: "translateY(0) scale(1) rotate(-1deg)",
      pointerEvents: "auto" as const,
      filter: "none"
    };
  }

  if (offset === 1) {
    return {
      zIndex: 4,
      opacity: 0.72,
      transform: "translateX(28px) translateY(16px) scale(0.96) rotate(2deg)",
      pointerEvents: "none" as const,
      filter: "saturate(0.94)"
    };
  }

  if (offset === 2) {
    return {
      zIndex: 3,
      opacity: 0.42,
      transform: "translateX(56px) translateY(30px) scale(0.92) rotate(-2deg)",
      pointerEvents: "none" as const,
      filter: "saturate(0.82)"
    };
  }

  return {
    zIndex: 0,
    opacity: 0,
    transform: "translateY(48px) scale(0.9)",
    pointerEvents: "none" as const,
    filter: "blur(2px)"
  };
}

function JournalComplete({
  journal,
  droppedAchievement,
  droppedFriend
}: {
  journal: DailyJournal;
  droppedAchievement: AchievementWithUnlockInfo | null;
  droppedFriend: MockCyberFriend | null;
}) {
  return (
    <>
      <section className="dashboard-card journal-complete-card">
        <div className="card-heading">
          <h2>今日日志已保存</h2>
          <span className="tag-pill">{journal.savedToHistory ? "历史路线已保存" : "已生成"}</span>
        </div>
        <p className="soft-note">{journal.route.summary}</p>
        <div className="journal-complete-grid">
          <SummaryMetric label="地点" value={`${journal.route.waypoints.length} 个`} />
          <SummaryMetric label="已收藏" value={`${journal.collectedPlaces.length} 个`} />
          <SummaryMetric label="图鉴点亮" value={`${journal.unlockedCityDexPlaces.length} 个`} />
          <SummaryMetric label="成就掉落" value={journal.unlockedAchievements.length ? "1 个" : "暂无"} />
        </div>
        <div className="journal-place-list">
          {journal.route.waypoints.map((point) => (
            <span className="tag-pill" key={point.placeId}>{point.order}. {point.name}</span>
          ))}
        </div>
        {droppedAchievement ? (
          <div className="journal-achievement-inline">
            <Image src={droppedAchievement.image} alt={droppedAchievement.name} width={72} height={72} />
            <div>
              <strong>{droppedAchievement.name}</strong>
              <p>{droppedAchievement.description}</p>
            </div>
          </div>
        ) : null}
        <FriendDropSummary friend={droppedFriend} />
      </section>
      <div className="journal-action-row complete-actions">
        <Link className="secondary-button full" href="/today">返回探索</Link>
        <Link className="secondary-button full" href="/history">查看历史路线</Link>
        <Link className="secondary-button full" href="/achievements">查看城市成就</Link>
        <Link className="primary-button full" href="/city-dex">查看城市图鉴</Link>
      </div>
    </>
  );
}

function FriendDropSummary({ friend }: { friend: MockCyberFriend | null }) {
  const [failed, setFailed] = useState(false);

  if (!friend) {
    return <p className="soft-note">今天没有遇见新的 CyberMe。城市有时也会保持安静。</p>;
  }

  return (
    <div className="journal-friend-drop-card">
      <div className="friend-avatar">
        {failed ? (
          <span>头像待上传</span>
        ) : (
          <Image src={friend.avatarImage} alt={friend.archetype} width={82} height={82} onError={() => setFailed(true)} />
        )}
      </div>
      <div>
        <p className="eyebrow">NEW CYBERME FRIEND</p>
        <h3>今日认识的新朋友</h3>
        <strong>{friend.displayName}</strong>
        <p className="soft-note">{friend.city} · {friend.archetype} · {friend.mood}</p>
        <p className="soft-note">{friend.intro}</p>
        <Link className="primary-button full" href={`/friends/${friend.id}/chat`}>去聊天</Link>
      </div>
    </div>
  );
}

function SummaryMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="info-item">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function AchievementDropModal({ achievement, onClose }: { achievement: AchievementWithUnlockInfo; onClose: () => void }) {
  return (
    <div className="modal-backdrop">
      <section className={`cyber-modal achievement-modal rarity-${achievement.rarity}`}>
        <button className="modal-close-button" type="button" onClick={onClose}>×</button>
        <p className="eyebrow">ACHIEVEMENT DROP</p>
        <h2>城市成就掉落</h2>
        <div className="achievement-modal-image">
          <Image src={achievement.image} alt={achievement.name} width={150} height={150} />
        </div>
        <p className="achievement-number">NO. {String(achievement.id).padStart(2, "0")} · {achievement.rarityLabel}</p>
        <h3>{achievement.name}</h3>
        <p>{achievement.description}</p>
        <Link className="primary-button full" href="/achievements">查看城市成就</Link>
      </section>
    </div>
  );
}

function placeTypeLabel(type: JournalWaypoint["type"]) {
  const labels: Record<JournalWaypoint["type"], string> = {
    cafe: "咖啡馆",
    bookstore: "书店",
    riverside: "河边",
    hidden_alley: "小巷",
    night_view: "夜景"
  };
  return labels[type];
}
