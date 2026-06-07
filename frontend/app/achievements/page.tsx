"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AchievementImage } from "@/components/AchievementImage";
import { CyberBackdrop } from "@/components/CyberBackdrop";
import { ACHIEVEMENTS, AchievementRarity } from "@/data/achievements";
import {
  AchievementWithUnlockInfo,
  getAllAchievementsWithUnlockInfo
} from "@/lib/achievements";

type AchievementFilter = "all" | AchievementRarity | "locked" | "earned";

const filters: Array<{ key: AchievementFilter; label: string }> = [
  { key: "all", label: "全部" },
  { key: "prismatic", label: "棱彩" },
  { key: "gold", label: "金色" },
  { key: "silver", label: "银色" },
  { key: "bronze", label: "铜色" },
  { key: "locked", label: "未获得" },
  { key: "earned", label: "已获得" }
];

export default function AchievementsPage() {
  const [achievements, setAchievements] = useState<AchievementWithUnlockInfo[]>(
    ACHIEVEMENTS.map((achievement) => ({ ...achievement, unlocked: null }))
  );
  const [filter, setFilter] = useState<AchievementFilter>("all");
  const [selected, setSelected] = useState<AchievementWithUnlockInfo | null>(null);

  useEffect(() => {
    setAchievements(getAllAchievementsWithUnlockInfo());
  }, []);

  const unlockedAchievements = achievements.filter((achievement) => achievement.unlocked);
  const stats = {
    total: achievements.length,
    unlocked: unlockedAchievements.length,
    prismatic: unlockedAchievements.filter((achievement) => achievement.rarity === "prismatic").length,
    gold: unlockedAchievements.filter((achievement) => achievement.rarity === "gold").length,
    silver: unlockedAchievements.filter((achievement) => achievement.rarity === "silver").length,
    bronze: unlockedAchievements.filter((achievement) => achievement.rarity === "bronze").length
  };
  const filtered = achievements.filter((achievement) => {
    if (filter === "locked") return !achievement.unlocked;
    if (filter === "earned") return Boolean(achievement.unlocked);
    if (filter === "all") return true;
    return achievement.rarity === filter;
  });

  return (
    <main className="cyber-screen app-screen">
      <CyberBackdrop />
      <section className="phone-frame main-app-frame achievements-frame">
        <div className="main-tab-panel">
          <div className="main-header">
            <p className="eyebrow">CYBERME COLLECTION</p>
            <h1 className="page-title">城市成就</h1>
            <p className="page-subtitle">收集 CyberMe 在城市里掉落的隐藏徽章，记录每一次微小但发光的生活。</p>
          </div>

          <section className="dashboard-card achievement-stats-card">
            <div className="card-heading">
              <h2>收藏进度</h2>
              <span className="tag-pill">{stats.unlocked} / {stats.total}</span>
            </div>
            <div className="achievement-stat-grid">
              <StatItem label="棱彩" value={stats.prismatic} rarity="prismatic" />
              <StatItem label="金色" value={stats.gold} rarity="gold" />
              <StatItem label="银色" value={stats.silver} rarity="silver" />
              <StatItem label="铜色" value={stats.bronze} rarity="bronze" />
            </div>
          </section>

          <div className="achievement-filter-row" aria-label="城市成就筛选">
            {filters.map((item) => (
              <button
                className={filter === item.key ? "achievement-filter active" : "achievement-filter"}
                key={item.key}
                type="button"
                onClick={() => setFilter(item.key)}
              >
                {item.label}
              </button>
            ))}
          </div>

          <section className="achievement-grid" aria-label="城市成就列表">
            {filtered.map((achievement) => (
              <button
                className={`achievement-card rarity-${achievement.rarity} ${achievement.unlocked ? "earned" : "locked"}`}
                key={achievement.id}
                type="button"
                onClick={() => setSelected(achievement)}
              >
                <span className="achievement-card-number">{String(achievement.id).padStart(2, "0")}</span>
                <span className="achievement-image-wrap">
                  <AchievementImage src={achievement.image} alt={achievement.name} width={92} height={92} />
                </span>
                <strong>{achievement.unlocked ? achievement.name : "未获得"}</strong>
                <span>{achievement.rarityLabel}</span>
              </button>
            ))}
          </section>

          <Link className="secondary-button full" href="/today">返回今日探索</Link>
        </div>
      </section>

      {selected ? <AchievementModal achievement={selected} onClose={() => setSelected(null)} /> : null}
    </main>
  );
}

function StatItem({ label, value, rarity }: { label: string; value: number; rarity: AchievementRarity }) {
  return (
    <div className={`achievement-stat rarity-${rarity}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function AchievementModal({ achievement, onClose }: { achievement: AchievementWithUnlockInfo; onClose: () => void }) {
  const isUnlocked = Boolean(achievement.unlocked);

  return (
    <div className="modal-backdrop">
      <section className={`cyber-modal achievement-modal rarity-${achievement.rarity}`}>
        <button className="modal-close-button" type="button" onClick={onClose} aria-label="关闭城市成就详情">
          ×
        </button>
        <div className={isUnlocked ? "achievement-modal-image" : "achievement-modal-image locked"}>
          <AchievementImage src={achievement.image} alt={achievement.name} width={150} height={150} />
        </div>
        <p className="achievement-number">NO. {String(achievement.id).padStart(2, "0")} · {achievement.rarityLabel}</p>
        <h2>{achievement.name}</h2>
        {isUnlocked ? (
          <>
            <p>{achievement.description}</p>
            <div className="achievement-detail-list">
              <span>获得时间</span>
              <strong>{achievement.unlocked?.unlockedAt ? new Date(achievement.unlocked.unlockedAt).toLocaleString("zh-CN") : "已获得"}</strong>
              <span>来源</span>
              <strong>{achievement.unlocked?.source === "daily_journal" ? "今日日志" : "城市探索"}</strong>
            </div>
          </>
        ) : (
          <>
            <p>{achievement.unlockHint}</p>
            <p className="soft-note">这枚成就还没有被城市交到你手里。</p>
          </>
        )}
        <button className="primary-button full" type="button" onClick={onClose}>知道了</button>
      </section>
    </div>
  );
}
