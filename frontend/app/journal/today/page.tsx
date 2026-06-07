"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AchievementImage } from "@/components/AchievementImage";
import { CyberBackdrop } from "@/components/CyberBackdrop";
import type { AchievementWithUnlockInfo } from "@/lib/achievements";
import { tryDropAchievement } from "@/lib/achievements";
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
import { getActiveConversationId } from "@/lib/session";

export default function TodayJournalPage() {
  const [story, setStory] = useState<DailyStory | null>(null);
  const [journal, setJournal] = useState<JournalEntry | null>(null);
  const [droppedAchievement, setDroppedAchievement] = useState<AchievementWithUnlockInfo | null>(null);
  const [emotionRecord, setEmotionRecord] = useState<EmotionRecord | null>(null);

  useEffect(() => {
    const { persona, avatar } = getCyberMeProfile();
    const fallbackContext = getTodayContext(persona);
    const fallbackStory = generateDailyStory(persona, fallbackContext);
    const fallbackJournal = generateTodayJournal(fallbackStory, persona);

    setStory(fallbackStory);
    setJournal(fallbackJournal);
    setDroppedAchievement(tryDropAchievement(fallbackStory, fallbackJournal, persona));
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
      setStory(nextStory);
      setJournal(nextJournal);
      setDroppedAchievement(tryDropAchievement(nextStory, nextJournal, persona));
      setEmotionRecord(loadTodayEmotionRecord(context.date));
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  if (!story || !journal) {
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

  return (
    <main className="cyber-screen app-screen">
      <CyberBackdrop />
      <section className="phone-frame main-app-frame">
        <div className="main-tab-panel">
          <div className="main-header">
            <p className="eyebrow">TODAY JOURNAL</p>
            <h1 className="page-title">今日日志</h1>
            <p className="page-subtitle">{journal.date}</p>
          </div>

          <TodaySummaryCard journal={journal} />
          <EmotionEntryCard record={emotionRecord} />
          <AchievementDropCard achievement={droppedAchievement} />

          <div className="journal-action-stack">
            <Link className="primary-button full" href="/history">
              查看历史日志
            </Link>
            <Link className="secondary-button full" href="/today">
              返回今日探索
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}

function TodaySummaryCard({ journal }: { journal: JournalEntry }) {
  return (
    <section className="dashboard-card">
      <div className="card-heading">
        <h2>{journal.mood}</h2>
        <span className="tag-pill">已记录</span>
      </div>
      <p className="soft-note">今日路线：{journal.route_summary}</p>
      <p className="journal-content">{journal.content}</p>
      <div className="route-grid">
        <InfoItem label="探索城市" value={journal.city || "未记录"} />
        <InfoItem label="角色名称" value={journal.virtual_name || "CyberMe"} />
      </div>
    </section>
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
        {record
          ? record.gapAnalysis.analysisText
          : "今天还没有保存新的情绪记录，可以去情绪页补充今天的感受。"}
      </p>
      <Link className="secondary-button full" href="/emotion">
        查看情绪记录
      </Link>
    </section>
  );
}

function AchievementDropCard({ achievement }: { achievement: AchievementWithUnlockInfo | null }) {
  if (!achievement) {
    return (
      <section className="dashboard-card achievement-drop-card achievement-drop-empty">
        <div className="card-heading">
          <h2>城市成就</h2>
          <span className="soon-pill">未掉落</span>
        </div>
        <p className="soft-note">这次探索没有解锁新的成就。</p>
        <p className="soft-note">不过今天的路线、地点和状态已经保存进历史日志，之后随时可以回看。</p>
        <Link className="secondary-button full" href="/achievements">
          查看城市成就
        </Link>
      </section>
    );
  }

  return (
    <section className={`dashboard-card achievement-drop-card rarity-${achievement.rarity}`}>
      <div className="card-heading">
        <h2>获得城市成就</h2>
        <span className="tag-pill">{achievement.rarityLabel}</span>
      </div>
      <div className="achievement-drop-body">
        <div className="achievement-badge-large">
          <AchievementImage src={achievement.image} alt={achievement.name} width={128} height={128} />
        </div>
        <div>
          <p className="achievement-number">NO. {String(achievement.id).padStart(2, "0")}</p>
          <h3>{achievement.name}</h3>
          <p className="soft-note">{achievement.description}</p>
        </div>
      </div>
      <Link className="primary-button full" href="/achievements">
        查看城市成就
      </Link>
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
