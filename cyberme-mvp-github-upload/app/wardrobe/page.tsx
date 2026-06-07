"use client";

import Link from "next/link";
import { CyberBackdrop } from "@/components/CyberBackdrop";

export default function WardrobePage() {
  return <PlaceholderPage eyebrow="CYBERME WARDROBE" title="分身换装" subtitle="为你的 CyberMe 更换衣服、配饰和不同赛博风格。" />;
}

function PlaceholderPage({ eyebrow, title, subtitle }: { eyebrow: string; title: string; subtitle: string }) {
  return (
    <main className="cyber-screen app-screen">
      <CyberBackdrop />
      <section className="phone-frame main-app-frame">
        <div className="main-tab-panel">
          <div className="main-header">
            <p className="eyebrow">{eyebrow}</p>
            <h1 className="page-title">{title}</h1>
            <p className="page-subtitle">{subtitle}</p>
          </div>
          <section className="dashboard-card placeholder-feature-card">
            <span className="soon-pill">即将开放</span>
            <h2>功能等待开发，尽情期待</h2>
            <p className="soft-note">这里已经预留页面结构，后续可以接入真实功能。</p>
          </section>
          <Link className="secondary-button full" href="/today">返回主界面</Link>
        </div>
      </section>
    </main>
  );
}
