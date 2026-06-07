"use client";

import Link from "next/link";
import { CyberBackdrop } from "@/components/CyberBackdrop";

export default function MemoryPage() {
  return (
    <main className="cyber-screen app-screen">
      <CyberBackdrop />
      <section className="phone-frame main-app-frame">
        <div className="main-tab-panel">
          <div className="main-header">
            <p className="eyebrow">CYBERME MEMORY</p>
            <h1 className="page-title">记忆档案</h1>
            <p className="page-subtitle">未来可以查看 CyberMe 保存的长期城市记忆和情绪关键词。</p>
          </div>
          <section className="dashboard-card placeholder-feature-card">
            <span className="soon-pill">即将开放</span>
            <h2>功能等待开发，尽情期待</h2>
            <p className="soft-note">这里将预留长期记忆、城市片段和情绪关键词接口。</p>
          </section>
          <Link className="secondary-button full" href="/today">返回主界面</Link>
        </div>
      </section>
    </main>
  );
}
