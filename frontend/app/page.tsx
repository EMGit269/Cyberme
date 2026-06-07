"use client";

import Link from "next/link";
import { CyberBackdrop } from "@/components/CyberBackdrop";
import { getCurrentAccount } from "@/lib/auth";

export default function HomePage() {
  const currentAccount = getCurrentAccount();

  return (
    <main className="cyber-screen welcome-screen">
      <CyberBackdrop />
      <section className="phone-frame welcome-content">
        <p className="eyebrow">PERSONA SNAPSHOT / CYBER AVATAR</p>
        <h1 className="brand-title">CYBERME</h1>
        <p className="brand-subtitle">
          {currentAccount
            ? `欢迎回来，${currentAccount.name}。继续进入今天、对话和地图探索。`
            : "先登录或注册，再生成你的虚拟人物并进入完整流程。"}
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
          {currentAccount ? (
            <>
              <Link className="primary-button full" href="/today">
                进入主界面
              </Link>
              <Link className="secondary-button full" href="/questionnaire">
                继续定制
              </Link>
            </>
          ) : (
            <>
              <Link className="primary-button full" href="/register">
                注册账号
              </Link>
              <Link className="secondary-button full" href="/login">
                已有账号，去登录
              </Link>
            </>
          )}
        </div>
      </section>
    </main>
  );
}
