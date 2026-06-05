"use client";

import Link from "next/link";
import { CyberBackdrop } from "@/components/CyberBackdrop";

export default function HomePage() {
  return (
    <main className="cyber-screen welcome-screen">
      <CyberBackdrop />
      <section className="phone-frame welcome-content">
        <p className="eyebrow">PERSONA SNAPSHOT / CYBER AVATAR</p>
        <h1 className="brand-title">CYBERME</h1>
        <p className="brand-subtitle">
          先生成你的赛博分身，再进入今天、对话和地图探索组成的完整流程。
        </p>

        <div className="avatar-stage" aria-hidden="true">
          <div className="halo" />
          <div className="pixel-avatar">
            <span className="pixel-head" />
            <span className="pixel-body" />
            <span className="pixel-arm left" />
            <span className="pixel-arm right" />
            <span className="pixel-leg left" />
            <span className="pixel-leg right" />
          </div>
          <div className="scanline" />
        </div>

        <div className="result-actions">
          <Link className="primary-button full" href="/questionnaire">
            开始定制
          </Link>
          <Link className="secondary-button full" href="/today">
            直接进入主界面
          </Link>
        </div>
      </section>
    </main>
  );
}
