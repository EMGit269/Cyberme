"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CyberBackdrop } from "@/components/CyberBackdrop";
import { registerLocalAccount } from "@/lib/auth";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    try {
      registerLocalAccount({ name, email, password });
      router.push("/questionnaire");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "注册失败");
    }
  }

  return (
    <main className="cyber-screen welcome-screen">
      <CyberBackdrop />
      <section className="phone-frame welcome-content">
        <p className="eyebrow">ACCOUNT SETUP</p>
        <h1 className="brand-title" style={{ fontSize: "clamp(40px, 11vw, 60px)" }}>
          注册
        </h1>
        <p className="brand-subtitle">先创建账号，再为当前用户定制专属虚拟人物。</p>

        <form className="question-card" style={{ width: "100%", maxWidth: 480, textAlign: "left" }} onSubmit={handleSubmit}>
          <label className="field-label">
            用户名
            <input className="text-input" value={name} onChange={(event) => setName(event.target.value)} placeholder="输入用户名" />
          </label>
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
              placeholder="设置密码"
            />
          </label>
          {error ? <p className="console-error">{error}</p> : null}
          <div className="result-actions">
            <button className="primary-button full" type="submit">
              注册并开始
            </button>
            <Link className="secondary-button full" href="/login">
              已有账号？去登录
            </Link>
          </div>
        </form>
      </section>
    </main>
  );
}
