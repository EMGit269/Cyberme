"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CyberBackdrop } from "@/components/CyberBackdrop";
import type { AchievementWithUnlockInfo } from "@/lib/achievements";
import { tryDropAchievement } from "@/lib/achievements";
import type { EmotionRecord } from "@/lib/cybermeEmotion";
import { loadTodayEmotionRecord } from "@/lib/cybermeEmotion";
import type { DailyStory, JournalEntry } from "@/lib/cybermeApi";
import { generateDailyStory, generateTodayJournal, getCyberMeProfile, getTodayContext } from "@/lib/cybermeApi";

export default function TodayJournalPage() {
  const [story, setStory] = useState<DailyStory | null>(null);
  const [journal, setJournal] = useState<JournalEntry | null>(null);
  const [droppedAchievement, setDroppedAchievement] = useState<AchievementWithUnlockInfo | null>(null);
  const [emotionRecord, setEmotionRecord] = useState<EmotionRecord | null>(null);

  useEffect(() => {
    const { persona } = getCyberMeProfile();
    const context = getTodayContext(persona);
    const nextStory = generateDailyStory(persona, context);
    const nextJournal = generateTodayJournal(nextStory, persona);

    setStory(nextStory);
    setJournal(nextJournal);
    setDroppedAchievement(tryDropAchievement(nextStory, nextJournal, persona));
    setEmotionRecord(loadTodayEmotionRecord(context.date));
  }, []);

  if (!story || !journal) {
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

  return (
    <main className="cyber-screen app-screen">
      <CyberBackdrop />
      <section className="phone-frame main-app-frame">
        <div className="main-tab-panel">
          <div className="main-header">
            <p className="eyebrow">CYBERME JOURNAL</p>
            <h1 className="page-title">今日日志</h1>
            <p className="page-subtitle">今日日期：{journal.date}</p>
          </div>

          <section className="dashboard-card">
            <div className="card-heading">
              <h2>{journal.mood}</h2>
              <span className="tag-pill">占位日志</span>
            </div>
            <p className="soft-note">今日路线：{journal.route_summary}</p>
            <p className="journal-content">{journal.content}</p>
          </section>

          <section className="dashboard-card emotion-journal-card">
            <div className="card-heading">
              <h2>情绪系统</h2>
              <span className="tag-pill">{emotionRecord ? `今日情绪距离：${emotionRecord.gapAnalysis.gapLevel}` : "待记录"}</span>
            </div>
            <p className="soft-note">
              {emotionRecord ? emotionRecord.gapAnalysis.analysisText : "还没有保存今天的情绪记录。"}
            </p>
            <Link className="secondary-button full" href="/emotion">查看情绪系统</Link>
          </section>

          {droppedAchievement ? (
            <section className={`dashboard-card achievement-drop-card rarity-${droppedAchievement.rarity}`}>
              <div className="card-heading">
                <h2>获得城市成就</h2>
                <span className="tag-pill">{droppedAchievement.rarityLabel}</span>
              </div>
              <div className="achievement-drop-body">
                <div className="achievement-badge-large">
                  <Image src={droppedAchievement.image} alt={droppedAchievement.name} width={128} height={128} />
                </div>
                <div>
                  <p className="achievement-number">NO. {String(droppedAchievement.id).padStart(2, "0")}</p>
                  <h3>{droppedAchievement.name}</h3>
                  <p className="soft-note">{droppedAchievement.description}</p>
                </div>
              </div>
              <Link className="primary-button full" href="/achievements">查看城市成就</Link>
            </section>
          ) : (
            <section className="dashboard-card achievement-drop-card achievement-drop-empty">
              <div className="card-heading">
                <h2>城市成就</h2>
                <span className="soon-pill">未掉落</span>
              </div>
              <p className="soft-note">今晚没有新的城市成就掉落，但路线仍然被记住了。</p>
              <Link className="secondary-button full" href="/achievements">查看城市成就</Link>
            </section>
          )}

          <Link className="primary-button full" href="/today">返回探索</Link>
        </div>
      </section>
    </main>
  );
}
