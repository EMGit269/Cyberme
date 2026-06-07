"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CyberBackdrop } from "@/components/CyberBackdrop";
import { getCurrentAccount, loginLocalAccount } from "@/lib/auth";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [currentAccountName, setCurrentAccountName] = useState("");

  useEffect(() => {
    const currentAccount = getCurrentAccount();
    setCurrentAccountName(currentAccount?.name || "");
  }, []);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    try {
      loginLocalAccount({ email, password });
      router.push("/today");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "登录失败");
    }
  }

  return (
    <main className="cyber-screen welcome-screen">
      <CyberBackdrop />
      <section className="phone-frame welcome-content">
        <p className="eyebrow">ACCOUNT ACCESS</p>
        <h1 className="brand-title" style={{ fontSize: "clamp(40px, 11vw, 60px)" }}>
          CyberMe
        </h1>
        <p className="page-subtitle" style={{ marginTop: 12, marginBottom: 0, fontWeight: 800 }}>
          登录
        </p>
        {currentAccountName ? <p className="brand-subtitle">当前已登录：{currentAccountName}</p> : null}

        <form className="question-card" style={{ width: "100%", maxWidth: 480, textAlign: "left" }} onSubmit={handleSubmit}>
          <label className="field-label">
            邮箱
            <input className="text-input" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="输入邮箱" />
          </label>
          <label className="field-label">
            密码
            <input
              className="text-input"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="输入密码"
            />
          </label>
          {error ? <p className="console-error">{error}</p> : null}
          <div className="result-actions">
            <button className="primary-button full" type="submit">
              登录并进入
            </button>
            <Link className="secondary-button full" href="/register">
              还没有账号？去注册
            </Link>
          </div>
        </form>
      </section>
    </main>
  );
}
