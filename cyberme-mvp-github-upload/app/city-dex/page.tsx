"use client";

import Link from "next/link";
import { CyberBackdrop } from "@/components/CyberBackdrop";

export default function CityDexPage() {
  return (
    <main className="cyber-screen app-screen">
      <CyberBackdrop />
      <section className="phone-frame main-app-frame">
        <div className="main-tab-panel">
          <div className="main-header">
            <p className="eyebrow">CYBERME CITY DEX</p>
            <h1 className="page-title">城市图鉴</h1>
            <p className="page-subtitle">未来可以收藏去过的地点、隐藏路线和城市碎片。</p>
          </div>
          <section className="dashboard-card placeholder-feature-card">
            <span className="soon-pill">即将开放</span>
            <h2>功能等待开发，尽情期待</h2>
            <p className="soft-note">这里将预留地点收藏、隐藏路线和城市碎片图鉴接口。</p>
          </section>
          <Link className="secondary-button full" href="/today">返回主界面</Link>
        </div>
      </section>
    </main>
  );
}
