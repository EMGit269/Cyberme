"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { CyberBackdrop } from "@/components/CyberBackdrop";
import { HistoryRouteMap } from "@/components/history/HistoryRouteMap";
import { getCyberMeProfile, getJournalByDate, type JournalEntry } from "@/lib/cybermeApi";

export default function HistoryDetailPage() {
  const params = useParams<{ date: string }>();
  const { persona } = getCyberMeProfile();
  const date = decodeURIComponent(params.date);
  const entry = getJournalByDate(persona?.user_id, date);

  if (!entry) {
    return (
      <main className="cyber-screen app-screen">
        <CyberBackdrop />
        <section className="phone-frame main-app-frame">
          <div className="main-tab-panel">
            <div className="main-header">
              <p className="eyebrow">CYBERME MEMORY</p>
              <h1 className="page-title">日志详情</h1>
              <p className="page-subtitle">没有找到这一天的探索记录。</p>
            </div>
            <Link className="primary-button full" href="/history">
              返回历史日志
            </Link>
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
            <p className="eyebrow">CYBERME MEMORY</p>
            <h1 className="page-title">{entry.date}</h1>
            <p className="page-subtitle">{entry.virtual_name || "CyberMe"} 的当天路线详情</p>
          </div>

          <section className="dashboard-card history-detail-card">
            <div className="card-heading">
              <h2>探索地图</h2>
              <span className="tag-pill">{entry.mood}</span>
            </div>
            <HistoryRouteMap
              city={entry.city}
              title={`${entry.virtual_name || "CyberMe"} 的路线`}
              subtitle={`${entry.city || "城市探索"} · ${entry.route_points.length} 个地点`}
              routePoints={entry.route_points}
              pathCoordinates={entry.path_coordinates}
            />
            <div className="history-detail-meta">
              <span className="tag-pill">{entry.city || "城市探索"}</span>
              <span className="tag-pill">{entry.route_points.length} 个地点</span>
              {entry.virtual_name ? <span className="tag-pill">{entry.virtual_name}</span> : null}
            </div>
            <p className="soft-note">{entry.route_summary}</p>
            <p className="journal-content">{entry.content}</p>
            <div className="tag-list">
              {entry.route_points.map((point) => (
                <span className="tag-pill" key={`${entry.journal_id}_${point.name}`}>
                  {point.name}
                </span>
              ))}
            </div>
          </section>

          <Link className="secondary-button full" href="/history">
            返回历史日志
          </Link>
        </div>
      </section>
    </main>
  );
}
