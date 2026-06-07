"use client";

import Link from "next/link";
import { CyberBackdrop } from "@/components/CyberBackdrop";
import { getCyberMeProfile, getJournalHistory } from "@/lib/cybermeApi";

export default function HistoryPage() {
  const { persona } = getCyberMeProfile();
  const logs = getJournalHistory(persona?.user_id);

  return (
    <main className="cyber-screen app-screen">
      <CyberBackdrop />
      <section className="phone-frame main-app-frame">
        <div className="main-tab-panel">
          <div className="main-header">
            <p className="eyebrow">CYBERME MEMORY</p>
            <h1 className="page-title">历史日志</h1>
            <p className="page-subtitle">按天查看探索记录，点进单条日志看地图、地点和路线。</p>
          </div>

          <div className="history-list">
            {logs.map((log) => (
              <Link className="dashboard-card history-list-card" key={log.journal_id} href={`/history/${encodeURIComponent(log.date)}`}>
                <div className="card-heading">
                  <h2>{log.date}</h2>
                  <span className="tag-pill">{log.mood}</span>
                </div>
                <p className="soft-note">{log.route_summary}</p>
                <p className="history-list-copy">{log.content}</p>
                <div className="history-list-footer">
                  <span>{log.city || "城市探索"}</span>
                  <span>{log.route_points.length} 个地点</span>
                  <strong>查看详情</strong>
                </div>
              </Link>
            ))}
          </div>

          <Link className="primary-button full" href="/today">
            返回主界面
          </Link>
        </div>
      </section>
    </main>
  );
}
