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
            <p className="page-subtitle">查看 CyberMe 过去的城市探索记录和晚间日志。</p>
          </div>
          {logs.map((log) => (
            <section className="dashboard-card history-card" key={log.journal_id}>
              <div className="card-heading">
                <h2>{log.date}</h2>
                <span className="tag-pill">{log.mood}</span>
              </div>
              <p className="soft-note">{log.route_summary}</p>
              <p>{log.content}</p>
              <button className="secondary-button full" type="button" onClick={() => alert("功能等待开发，尽情期待")}>查看</button>
            </section>
          ))}
          <Link className="primary-button full" href="/today">返回个人中心</Link>
        </div>
      </section>
    </main>
  );
}
