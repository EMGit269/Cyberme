"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { CyberBackdrop } from "@/components/CyberBackdrop";
import { CyberAvatar, PersonaSnapshot } from "@/lib/cyberme";
import {
  CyberMeEmotion,
  EMOTION_METRICS,
  EmotionGapAnalysis,
  EmotionMetricKey,
  EmotionMetrics,
  createDefaultUserEmotion,
  generateCyberMeEmotion,
  generateEmotionGapAnalysis,
  getTodayDateKey,
  loadTodayEmotionRecord,
  saveTodayEmotionRecord
} from "@/lib/cybermeEmotion";
import { DailyStory, TodayContext, generateDailyStory, getCyberMeProfile, getTodayContext } from "@/lib/cybermeApi";
import { mockCyberAvatar } from "@/lib/cybermeSocial";

export default function EmotionPage() {
  const [persona, setPersona] = useState<PersonaSnapshot | null>(null);
  const [avatar, setAvatar] = useState<Pick<CyberAvatar, "display_name" | "archetype_name" | "avatar_image" | "status_line">>(mockCyberAvatar);
  const [dailyStory, setDailyStory] = useState<DailyStory | null>(null);
  const [todayContext, setTodayContext] = useState<TodayContext | null>(null);
  const [cyberEmotion, setCyberEmotion] = useState<CyberMeEmotion | null>(null);
  const [userEmotion, setUserEmotion] = useState<EmotionMetrics>(createDefaultUserEmotion);
  const [savedMessage, setSavedMessage] = useState("");

  useEffect(() => {
    const profile = getCyberMeProfile();
    const context = getTodayContext(profile.persona);
    const story = generateDailyStory(profile.persona, context);
    const generatedCyberEmotion = generateCyberMeEmotion(profile.persona, story, context);
    const savedRecord = loadTodayEmotionRecord(context.date);

    setPersona(profile.persona);
    setAvatar(profile.avatar ?? mockCyberAvatar);
    setTodayContext(context);
    setDailyStory(story);
    setCyberEmotion(generatedCyberEmotion);
    setUserEmotion(savedRecord?.userEmotion ?? createDefaultUserEmotion());
  }, []);

  const gapAnalysis = useMemo(() => {
    if (!cyberEmotion) return null;
    return generateEmotionGapAnalysis(cyberEmotion, userEmotion);
  }, [cyberEmotion, userEmotion]);

  function updateMetric(key: EmotionMetricKey, value: number) {
    setUserEmotion((current) => ({ ...current, [key]: value }));
  }

  function saveEmotion() {
    if (!cyberEmotion || !gapAnalysis) return;
    const date = todayContext?.date ?? getTodayDateKey();
    saveTodayEmotionRecord({
      id: `emotion_${date}`,
      date,
      createdAt: new Date().toISOString(),
      cyberEmotion,
      userEmotion,
      gapAnalysis
    });
    setSavedMessage("今日情绪已保存。");
    window.setTimeout(() => setSavedMessage(""), 2200);
  }

  if (!cyberEmotion || !gapAnalysis) {
    return (
      <main className="cyber-screen app-screen">
        <CyberBackdrop />
        <section className="phone-frame main-app-frame">
          <div className="main-tab-panel">
            <section className="dashboard-card empty-profile-card">
              <h1 className="page-title">情绪系统</h1>
              <p className="soft-note">CyberMe 正在同步今日情绪信号。</p>
            </section>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="cyber-screen app-screen">
      <CyberBackdrop />
      <section className="phone-frame main-app-frame emotion-frame">
        <div className="main-tab-panel emotion-page">
          <div className="topbar">
            <Link className="secondary-button" href="/today">返回</Link>
            <span className="progress-label">{todayContext?.date ?? cyberEmotion.date}</span>
          </div>

          <div className="main-header">
            <p className="eyebrow">CYBERME EMOTION ENGINE</p>
            <h1 className="page-title">情绪系统</h1>
            <p className="page-subtitle">看看今天的 CyberMe 和现实中的你，情绪距离有多远。</p>
          </div>

          <div className="emotion-grid">
            <CyberEmotionPanel avatar={avatar} emotion={cyberEmotion} />
            <UserEmotionPanel values={userEmotion} onChange={updateMetric} />
          </div>

          <EmotionGapAnalysisCard analysis={gapAnalysis} />

          {savedMessage ? <p className="emotion-toast">{savedMessage}</p> : null}

          <div className="emotion-actions">
            <button className="primary-button full" type="button" onClick={saveEmotion}>保存今日情绪</button>
            <Link className="secondary-button full" href="/today">返回探索</Link>
          </div>
        </div>
      </section>
    </main>
  );
}

function CyberEmotionPanel({
  avatar,
  emotion
}: {
  avatar: Pick<CyberAvatar, "display_name" | "archetype_name" | "avatar_image" | "status_line">;
  emotion: CyberMeEmotion;
}) {
  return (
    <section className="dashboard-card emotion-panel highlight-card">
      <div className="card-heading">
        <div>
          <h2>CyberMe 情绪现状</h2>
          <p className="soft-note">根据今日探索路线、日志和用户画像生成。</p>
        </div>
        <span className="tag-pill">{emotion.overallMood}</span>
      </div>

      <div className="emotion-avatar-row">
        <div className="social-avatar-mini">
          <Image src={avatar.avatar_image} alt={avatar.archetype_name} width={84} height={84} />
        </div>
        <div>
          <strong>{avatar.display_name}</strong>
          <p className="soft-note">{avatar.archetype_name}</p>
        </div>
      </div>

      <div className="emotion-metric-list">
        {EMOTION_METRICS.map((metric) => (
          <EmotionMetricBar key={metric.key} label={metric.label} description={metric.description} value={emotion.metrics[metric.key]} />
        ))}
      </div>

      <div className="tag-list">
        {emotion.keywords.map((keyword) => (
          <span className="tag-pill" key={keyword}>{keyword}</span>
        ))}
      </div>
      <p className="soft-note">{emotion.summary}</p>
    </section>
  );
}

function UserEmotionPanel({ values, onChange }: { values: EmotionMetrics; onChange: (key: EmotionMetricKey, value: number) => void }) {
  return (
    <section className="dashboard-card emotion-panel">
      <div className="card-heading">
        <div>
          <h2>你的现实情绪</h2>
          <p className="soft-note">拖动滑块，告诉 CyberMe 你今天真正的状态。</p>
        </div>
      </div>
      <div className="emotion-metric-list">
        {EMOTION_METRICS.map((metric) => (
          <EmotionMetricSlider
            key={metric.key}
            label={metric.label}
            description={metric.description}
            value={values[metric.key]}
            onChange={(value) => onChange(metric.key, value)}
          />
        ))}
      </div>
    </section>
  );
}

function EmotionMetricBar({ label, description, value }: { label: string; description: string; value: number }) {
  return (
    <div className="emotion-metric">
      <div className="emotion-metric-head">
        <div>
          <strong>{label}</strong>
          <span>{description}</span>
        </div>
        <b>{value}%</b>
      </div>
      <div className="emotion-progress">
        <span style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

function EmotionMetricSlider({
  label,
  description,
  value,
  onChange
}: {
  label: string;
  description: string;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="emotion-metric">
      <div className="emotion-metric-head">
        <div>
          <strong>{label}</strong>
          <span>{description}</span>
        </div>
        <b>{value}%</b>
      </div>
      <input
        className="emotion-slider"
        max={100}
        min={0}
        type="range"
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        style={{ ["--slider-value" as string]: `${value}%` }}
      />
    </div>
  );
}

function EmotionGapAnalysisCard({ analysis }: { analysis: EmotionGapAnalysis }) {
  return (
    <section className="dashboard-card emotion-analysis-card">
      <div className="card-heading">
        <div>
          <h2>情绪距离分析</h2>
          <p className="soft-note">平均差异：{analysis.averageGap}%</p>
        </div>
        <span className="tag-pill">{analysis.gapLevel}</span>
      </div>
      <div className="emotion-analysis-grid">
        <EmotionInfo label="最接近" value={metricLabel(analysis.closestMetric)} />
        <EmotionInfo label="差异最大" value={metricLabel(analysis.farthestMetric)} />
      </div>
      <p className="journal-content">{analysis.analysisText}</p>
      <p className="soft-note">{analysis.suggestion}</p>
    </section>
  );
}

function EmotionInfo({ label, value }: { label: string; value: string }) {
  return (
    <div className="info-item">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function metricLabel(key: EmotionMetricKey) {
  return EMOTION_METRICS.find((metric) => metric.key === key)?.label ?? key;
}
