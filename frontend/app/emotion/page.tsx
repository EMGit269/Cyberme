"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { CyberBackdrop } from "@/components/CyberBackdrop";
import type { CyberAvatar, PersonaSnapshot } from "@/lib/cyberme";
import type { DailyStory, TodayContext } from "@/lib/cybermeApi";
import { generateDailyStory, getCyberMeProfile, getTodayContext, getTodayContextWithWeather } from "@/lib/cybermeApi";
import {
  type CyberMeEmotion,
  type EmotionGapAnalysis,
  type EmotionMetricKey,
  type EmotionMetrics,
  EMOTION_METRICS,
  createDefaultUserEmotion,
  generateCyberMeEmotion,
  generateEmotionGapAnalysis,
  getTodayDateKey,
  loadTodayEmotionRecord,
  saveTodayEmotionRecord
} from "@/lib/cybermeEmotion";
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
    const fallbackContext = getTodayContext(profile.persona);
    const fallbackStory = generateDailyStory(profile.persona, fallbackContext);
    const fallbackEmotion = generateCyberMeEmotion(profile.persona, fallbackStory, fallbackContext);
    const saved = loadTodayEmotionRecord(fallbackContext.date);

    setPersona(profile.persona);
    setAvatar(profile.avatar ?? mockCyberAvatar);
    setTodayContext(fallbackContext);
    setDailyStory(fallbackStory);
    setCyberEmotion(fallbackEmotion);
    setUserEmotion(saved?.userEmotion ?? createDefaultUserEmotion());

    let cancelled = false;
    void getTodayContextWithWeather(profile.persona).then((context) => {
      if (cancelled) return;
      const story = generateDailyStory(profile.persona, context);
      const generated = generateCyberMeEmotion(profile.persona, story, context);
      setTodayContext(context);
      setDailyStory(story);
      setCyberEmotion(generated);
    });

    return () => {
      cancelled = true;
    };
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
    setSavedMessage("今日日情绪已保存。");
    window.setTimeout(() => setSavedMessage(""), 2200);
  }

  if (!cyberEmotion || !gapAnalysis || !dailyStory || !todayContext) {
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
            <span className="progress-label">{todayContext.date}</span>
          </div>

          <div className="main-header">
            <p className="eyebrow">CYBERME EMOTION ENGINE</p>
            <h1 className="page-title">情绪系统</h1>
            <p className="page-subtitle">看看今天的 CyberMe 和现实中的你，情绪距离有多远。</p>
          </div>

          <div className="emotion-grid">
            <section className="dashboard-card emotion-panel highlight-card">
              <div className="card-heading">
                <div>
                  <h2>CyberMe 情绪现状</h2>
                  <p className="soft-note">根据今日日线路线和人物偏好生成。</p>
                </div>
                <span className="tag-pill">{cyberEmotion.overallMood}</span>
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
                  <EmotionMetricBar key={metric.key} label={metric.label} description={metric.description} value={cyberEmotion.metrics[metric.key]} />
                ))}
              </div>
            </section>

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
                    value={userEmotion[metric.key]}
                    onChange={(value) => updateMetric(metric.key, value)}
                  />
                ))}
              </div>
            </section>
          </div>

          <section className="dashboard-card emotion-analysis-card">
            <div className="card-heading">
              <div>
                <h2>情绪距离分析</h2>
                <p className="soft-note">平均差异：{gapAnalysis.averageGap}%</p>
              </div>
              <span className="tag-pill">{gapAnalysis.gapLevel}</span>
            </div>
            <div className="emotion-analysis-grid">
              <EmotionInfo label="最接近" value={metricLabel(gapAnalysis.closestMetric)} />
              <EmotionInfo label="差异最大" value={metricLabel(gapAnalysis.farthestMetric)} />
            </div>
            <p className="journal-content">{gapAnalysis.analysisText}</p>
            <p className="soft-note">{gapAnalysis.suggestion}</p>
          </section>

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
