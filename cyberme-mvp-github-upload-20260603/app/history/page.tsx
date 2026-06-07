"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CyberBackdrop } from "@/components/CyberBackdrop";
import { RouteHistoryItem, getRouteHistory } from "@/lib/dailyJournal";

export default function HistoryPage() {
  const [routes, setRoutes] = useState<RouteHistoryItem[]>([]);

  useEffect(() => {
    setRoutes(getRouteHistory());
  }, []);

  return (
    <main className="cyber-screen app-screen">
      <CyberBackdrop />
      <section className="phone-frame main-app-frame">
        <div className="main-tab-panel">
          <div className="main-header">
            <p className="eyebrow">CYBERME ROUTE HISTORY</p>
            <h1 className="page-title">历史路线</h1>
            <p className="page-subtitle">这里保存 CyberMe 每日探索后的完整路线、地点和城市碎片。</p>
          </div>

          {routes.length ? (
            <div className="route-history-list">
              {routes.map((route) => (
                <section className="dashboard-card route-history-card" key={route.journalId}>
                  <div className="card-heading">
                    <h2>{route.date}</h2>
                    <span className="tag-pill">{route.mode === "early" ? "提前日志" : "完整日志"}</span>
                  </div>
                  <p className="soft-note">{route.city} · {route.mood}</p>
                  <p className="journal-content">{route.summary}</p>
                  <div className="journal-place-list">
                    {route.waypoints.map((point) => (
                      <span className="tag-pill" key={point.placeId}>{point.name}</span>
                    ))}
                  </div>
                  <div className="journal-complete-grid route-history-metrics">
                    <Metric label="收藏" value={`${route.collectedCount}`} />
                    <Metric label="图鉴" value={`${route.cityDexCount}`} />
                    <Metric label="成就" value={`${route.achievementCount}`} />
                  </div>
                </section>
              ))}
            </div>
          ) : (
            <section className="dashboard-card placeholder-feature-card">
              <span className="soon-pill">暂无历史</span>
              <h2>还没有保存历史路线</h2>
              <p className="soft-note">完成今日日志后，路线会自动保存到这里。</p>
              <Link className="primary-button full" href="/journal/today">去生成今日日志</Link>
            </section>
          )}

          <Link className="secondary-button full" href="/today">返回个人中心</Link>
        </div>
      </section>
    </main>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="info-item">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}
