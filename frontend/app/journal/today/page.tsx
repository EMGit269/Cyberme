"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AchievementImage } from "@/components/AchievementImage";
import { CyberBackdrop } from "@/components/CyberBackdrop";
import {
  getTodayDroppedAchievement,
  tryDropAchievement,
  type AchievementWithUnlockInfo
} from "@/lib/achievements";
import type { EmotionRecord } from "@/lib/cybermeEmotion";
import { loadTodayEmotionRecord } from "@/lib/cybermeEmotion";
import { clearTodayEvent, getTodayEvent } from "@/lib/api";
import type { DailyStory, JournalEntry } from "@/lib/cybermeApi";
import {
  generateDailyStory,
  generateTodayJournal,
  getCyberMeProfile,
  getTodayContext,
  getTodayContextWithWeather,
  saveJournalEntryFromTodayEvent
} from "@/lib/cybermeApi";
import {
  buildDailyJournalState,
  collectPlaceToMemoryArchive,
  getMemoryArchive,
  markJournalAchievement,
  markJournalCityDexUnlocked,
  markJournalCompleted,
  markJournalPlaceCollected,
  placeTypeLabel,
  type DailyJournalState,
  type JournalWaypoint,
  unlockCityDexPlace
} from "@/lib/dailyJournal";
import { getActiveConversationId } from "@/lib/session";

type JournalStage = "overview" | "waypoint" | "complete";

export default function TodayJournalPage() {
  const [story, setStory] = useState<DailyStory | null>(null);
  const [journalEntry, setJournalEntry] = useState<JournalEntry | null>(null);
  const [reviewJournal, setReviewJournal] = useState<DailyJournalState | null>(null);
  const [stage, setStage] = useState<JournalStage>("overview");
  const [waypointIndex, setWaypointIndex] = useState(0);
  const [toast, setToast] = useState("");
  const [droppedAchievement, setDroppedAchievement] = useState<AchievementWithUnlockInfo | null>(null);
  const [emotionRecord, setEmotionRecord] = useState<EmotionRecord | null>(null);

  useEffect(() => {
    const { persona, avatar } = getCyberMeProfile();
    const searchParams = new URLSearchParams(window.location.search);
    const shouldStartWaypoint = searchParams.get("start") === "waypoint";
    const fallbackContext = getTodayContext(persona);
    const fallbackStory = generateDailyStory(persona, fallbackContext);
    const fallbackJournal = generateTodayJournal(fallbackStory, persona);

    setStory(fallbackStory);
    setJournalEntry(fallbackJournal);
    setReviewJournal(buildDailyJournalState({
      journal: fallbackJournal,
      story: fallbackStory,
      avatar: avatar || {
        avatar_id: "fallback_avatar",
        persona_id: persona?.persona_id || "fallback_persona",
        user_id: persona?.user_id || "fallback_user",
        display_name: persona?.basic_identity.avatar_name || "CyberMe",
        status_line: "继续在城市里替你整理今天的片段。",
        archetype_id: 0,
        archetype_key: "fallback",
        archetype_name: persona?.basic_identity.avatar_name || "CyberMe",
        gender_version: "neutral",
        avatar_image: "/achievements/placeholder.svg",
        visual_style: "healing",
        avatar_prompt: "",
        persona_summary: "",
        city_summary: "",
        tone_summary: "",
        created_at: new Date().toISOString()
      },
      persona
    }));
    if (shouldStartWaypoint) {
      setStage("waypoint");
      setWaypointIndex(0);
    }
    setDroppedAchievement(getTodayDroppedAchievement(fallbackContext.date));
    setEmotionRecord(loadTodayEmotionRecord(fallbackContext.date));

    let cancelled = false;

    void (async () => {
      const context = await getTodayContextWithWeather(persona);
      if (cancelled) return;

      const nextStory = generateDailyStory(persona, context);
      let nextJournal = generateTodayJournal(nextStory, persona);

      const conversationId = getActiveConversationId();
      if (conversationId) {
        try {
          const payload = await getTodayEvent(conversationId);
          if (payload.event?.plan) {
            saveJournalEntryFromTodayEvent({
              userId: persona?.user_id,
              avatarName: avatar?.display_name || persona?.basic_identity.avatar_name || "CyberMe",
              city: context.city,
              conversationId,
              event: payload.event
            });

            nextJournal = {
              journal_id: `journal_${context.date}_${conversationId}`,
              date: context.date,
              mood: payload.event.meta?.currentStatusLabel || nextStory.mood,
              route_summary: payload.event.plan.points.map((point) => point.name).join(" -> "),
              content: payload.event.summary || payload.event.note || nextStory.story_summary,
              city: context.city,
              virtual_name: avatar?.display_name || persona?.basic_identity.avatar_name || "CyberMe",
              conversation_id: conversationId,
              route_points: payload.event.plan.points.map((point) => ({
                name: point.name,
                type: point.tag || "route_point",
                longitude: point.longitude,
                latitude: point.latitude
              })),
              path_coordinates: payload.event.plan.pathCoordinates || payload.event.plan.points.map((point) => ({
                longitude: point.longitude,
                latitude: point.latitude
              }))
            };

            await clearTodayEvent(conversationId);
          }
        } catch {
          // Fall back to generated journal content.
        }
      }

      if (cancelled) return;
      const nextReview = buildDailyJournalState({
        journal: nextJournal,
        story: nextStory,
        avatar: avatar || {
          avatar_id: "fallback_avatar",
          persona_id: persona?.persona_id || "fallback_persona",
          user_id: persona?.user_id || "fallback_user",
          display_name: persona?.basic_identity.avatar_name || "CyberMe",
          status_line: "继续在城市里替你整理今天的片段。",
          archetype_id: 0,
          archetype_key: "fallback",
          archetype_name: persona?.basic_identity.avatar_name || "CyberMe",
          gender_version: "neutral",
          avatar_image: "/achievements/placeholder.svg",
          visual_style: "healing",
          avatar_prompt: "",
          persona_summary: "",
          city_summary: "",
          tone_summary: "",
          created_at: new Date().toISOString()
        },
        persona
      });

      setStory(nextStory);
      setJournalEntry(nextJournal);
      setReviewJournal(nextReview);
      setDroppedAchievement(getTodayDroppedAchievement(context.date));
      setEmotionRecord(loadTodayEmotionRecord(context.date));
      setStage(shouldStartWaypoint ? "waypoint" : nextReview.completedAt ? "complete" : "overview");
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const currentWaypoint = useMemo(
    () => (reviewJournal ? reviewJournal.waypoints[waypointIndex] ?? null : null),
    [reviewJournal, waypointIndex]
  );

  useEffect(() => {
    if (!reviewJournal || !currentWaypoint || stage !== "waypoint") return;
    if (reviewJournal.unlockedCityDexPlaces.includes(currentWaypoint.placeId)) return;

    const { created } = unlockCityDexPlace(currentWaypoint, reviewJournal);
    const nextJournal = markJournalCityDexUnlocked(reviewJournal, currentWaypoint.placeId);
    setReviewJournal(nextJournal);
    setToast(created ? `城市图鉴已点亮：${currentWaypoint.name}` : `城市图鉴已更新：${currentWaypoint.name}`);
  }, [currentWaypoint, reviewJournal, stage]);

  if (!story || !journalEntry || !reviewJournal) {
    return (
      <main className="cyber-screen app-screen">
        <CyberBackdrop />
        <section className="phone-frame main-app-frame">
          <div className="main-tab-panel">
            <section className="dashboard-card empty-profile-card">
              <h1 className="page-title">今日日志</h1>
              <p className="soft-note">正在整理今天的探索记录。</p>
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
    if (!reviewJournal || !currentWaypoint) return;
    const { created } = collectPlaceToMemoryArchive(currentWaypoint, reviewJournal);
    const nextJournal = markJournalPlaceCollected(reviewJournal, currentWaypoint.placeId);
    setReviewJournal(nextJournal);
    setToast(created ? `已收藏到记忆档案：${currentWaypoint.name}` : "这个地点已经在记忆档案里了。");
  }

  function continueFromWaypoint() {
    if (!reviewJournal || !currentWaypoint) return;

    if (waypointIndex < reviewJournal.waypoints.length - 1) {
      setWaypointIndex((index) => index + 1);
      setToast("");
      return;
    }

    let nextReview = markJournalCompleted(reviewJournal);
    const achievement = droppedAchievement || tryDropAchievement(story, journalEntry, getCyberMeProfile().persona);
    if (achievement) {
      nextReview = markJournalAchievement(nextReview, achievement);
      setDroppedAchievement(achievement);
    }

    setReviewJournal(nextReview);
    setStage("complete");
    setToast("今日日志已整理完成。");
  }

  return (
    <main className="cyber-screen app-screen">
      <CyberBackdrop />
      <section className="phone-frame main-app-frame journal-frame">
        <div className="main-tab-panel">
          <div className="main-header">
            <p className="eyebrow">TODAY JOURNAL</p>
            <h1 className="page-title">今日日志</h1>
            <p className="page-subtitle">{reviewJournal.date} · {reviewJournal.city}</p>
          </div>

          {stage === "overview" ? (
            <>
              <JournalOverview journal={reviewJournal} onContinue={startWaypointReview} />
              <EmotionEntryCard record={emotionRecord} />
            </>
          ) : null}

          {stage === "waypoint" && currentWaypoint ? (
            <PolaroidJournalDeck
              waypoints={reviewJournal.waypoints}
              currentIndex={waypointIndex}
              journal={reviewJournal}
              virtualName={reviewJournal.virtualName}
              onCollectPlace={collectCurrentPlace}
              onNext={continueFromWaypoint}
            />
          ) : null}

          {stage === "complete" ? (
            <JournalComplete journal={reviewJournal} droppedAchievement={droppedAchievement} />
          ) : null}

          {toast ? <p className="journal-toast">{toast}</p> : null}
        </div>
      </section>
    </main>
  );
}

function JournalOverview({ journal, onContinue }: { journal: DailyJournalState; onContinue: () => void }) {
  return (
    <>
      <section className="dashboard-card journal-overview-card">
        <div className="card-heading">
          <h2>今日路线总览</h2>
          <span className="tag-pill">{journal.waypoints.length} 个地点</span>
        </div>
        <JournalRouteMap journal={journal} />
        <p className="journal-content">{journal.overviewText}</p>
        <div className="journal-action-row">
          <Link className="secondary-button full" href="/history">
            查看历史日志
          </Link>
          <button className="primary-button full" type="button" onClick={onContinue}>
            开始翻阅地点卡片
          </button>
        </div>
      </section>
    </>
  );
}

function JournalRouteMap({ journal }: { journal: DailyJournalState }) {
  return (
    <div className="journal-map">
      <div className="journal-route-line" />
      {journal.waypoints.slice(0, 5).map((point, index) => (
        <div className={`journal-map-point point-${index + 1}`} key={point.placeId}>
          <span>{point.order}</span>
          <strong>{point.name}</strong>
        </div>
      ))}
      <div className="journal-map-avatar">
        <div className="avatar-missing-card">
          <span>{journal.virtualName.slice(0, 1)}</span>
          {journal.virtualName}
        </div>
      </div>
    </div>
  );
}

function EmotionEntryCard({ record }: { record: EmotionRecord | null }) {
  return (
    <section className="dashboard-card emotion-journal-card">
      <div className="card-heading">
        <h2>情绪记录</h2>
        <span className="tag-pill">{record ? `距离感：${record.gapAnalysis.gapLevel}` : "待记录"}</span>
      </div>
      <p className="soft-note">
        {record ? record.gapAnalysis.analysisText : "今天还没有保存新的情绪记录，可以去情绪页补充今天的感受。"}
      </p>
      <Link className="secondary-button full" href="/emotion">
        查看情绪记录
      </Link>
    </section>
  );
}

function PolaroidJournalDeck({
  waypoints,
  journal,
  virtualName,
  currentIndex,
  onCollectPlace,
  onNext
}: {
  waypoints: JournalWaypoint[];
  journal: DailyJournalState;
  virtualName: string;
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
    }, 420);
  }

  return (
    <section className="dashboard-card polaroid-section">
      <div className="polaroid-progress-row">
        <div>
          <p className="eyebrow">CYBERME CITY ALBUM</p>
          <h2>{virtualName} 的城市相册 · {currentIndex + 1} / {waypoints.length}</h2>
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
  cardIndex,
  currentIndex,
  leavingIndex,
  isLast,
  isAnimating,
  onCollectPlace,
  onNext
}: {
  waypoint: JournalWaypoint;
  journal: DailyJournalState;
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

  return (
    <article
      className={`polaroid-card ${active ? "active" : ""} ${leaving ? "leaving" : ""}`}
      style={getPolaroidStyle(offset, leaving)}
      aria-hidden={!visible}
    >
      <PolaroidImage waypoint={waypoint} />
      <div className="polaroid-caption">
        <div className="polaroid-title-row">
          <div>
            <p className="polaroid-index">{String(waypoint.order).padStart(2, "0")} / {String(journal.waypoints.length).padStart(2, "0")}</p>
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

function PolaroidImage({ waypoint }: { waypoint: JournalWaypoint }) {
  const [missing, setMissing] = useState(false);

  return (
    <div className="polaroid-image-wrap">
      {missing ? (
        <div className="polaroid-image-placeholder">
          <span>AI 合影图待生成</span>
          <small>{waypoint.name} · {placeTypeLabel(waypoint.type)}</small>
        </div>
      ) : (
        <Image
          className="polaroid-image"
          src={waypoint.image}
          alt={waypoint.name}
          width={640}
          height={480}
          onError={() => setMissing(true)}
        />
      )}
    </div>
  );
}

function JournalComplete({
  journal,
  droppedAchievement
}: {
  journal: DailyJournalState;
  droppedAchievement: AchievementWithUnlockInfo | null;
}) {
  return (
    <>
      <section className="dashboard-card journal-complete-card">
        <div className="card-heading">
          <h2>今日日志已整理</h2>
          <span className="tag-pill">{journal.completedAt ? "已完成" : "已生成"}</span>
        </div>
        <p className="soft-note">{journal.routeSummary}</p>
        <div className="journal-complete-grid">
          <SummaryMetric label="地点" value={`${journal.waypoints.length} 个`} />
          <SummaryMetric label="已收藏" value={`${journal.collectedPlaces.length} 个`} />
          <SummaryMetric label="图鉴点亮" value={`${journal.unlockedCityDexPlaces.length} 个`} />
          <SummaryMetric label="成就掉落" value={droppedAchievement ? "1 个" : "暂无"} />
        </div>
        <div className="journal-place-list">
          {journal.waypoints.map((point) => (
            <span className="tag-pill" key={point.placeId}>
              {point.order}. {point.name}
            </span>
          ))}
        </div>
        {droppedAchievement ? (
          <div className="journal-achievement-inline">
            <div className="achievement-badge-large">
              <AchievementImage src={droppedAchievement.image} alt={droppedAchievement.name} width={96} height={96} />
            </div>
            <div>
              <strong>{droppedAchievement.name}</strong>
              <p className="soft-note">{droppedAchievement.description}</p>
            </div>
          </div>
        ) : null}
      </section>

      <div className="journal-action-row complete-actions">
        <Link className="secondary-button full" href="/memory">
          查看记忆档案
        </Link>
        <Link className="secondary-button full" href="/city-dex">
          查看城市图鉴
        </Link>
        <Link className="secondary-button full" href="/history">
          查看历史日志
        </Link>
        <Link className="primary-button full" href="/today">
          返回今日探索
        </Link>
      </div>
    </>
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
      pointerEvents: "auto" as const
    };
  }

  if (offset === 1) {
    return {
      zIndex: 4,
      opacity: 0.72,
      transform: "translateX(28px) translateY(16px) scale(0.96) rotate(2deg)",
      pointerEvents: "none" as const
    };
  }

  if (offset === 2) {
    return {
      zIndex: 3,
      opacity: 0.42,
      transform: "translateX(56px) translateY(30px) scale(0.92) rotate(-2deg)",
      pointerEvents: "none" as const
    };
  }

  return {
    zIndex: 0,
    opacity: 0,
    transform: "translateY(48px) scale(0.9)",
    pointerEvents: "none" as const
  };
}
