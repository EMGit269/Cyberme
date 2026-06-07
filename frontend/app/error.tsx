"use client";

import { useEffect } from "react";

export default function Error({
  error,
  reset
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px",
        background: "#f5efe0",
        color: "#2b2118"
      }}
    >
      <section
        style={{
          width: "100%",
          maxWidth: "520px",
          padding: "24px",
          borderRadius: "20px",
          background: "rgba(255,255,255,0.9)",
          boxShadow: "0 20px 50px rgba(43,33,24,0.12)"
        }}
      >
        <p style={{ margin: 0, fontSize: "12px", letterSpacing: "0.12em", opacity: 0.7 }}>CYBERME</p>
        <h1 style={{ margin: "12px 0 8px", fontSize: "28px" }}>页面暂时不可用</h1>
        <p style={{ margin: "0 0 16px", lineHeight: 1.6 }}>
          刚才这个页面发生了异常。你可以先重试一次，如果还不行，我继续排查具体报错。
        </p>
        <button
          type="button"
          onClick={reset}
          style={{
            border: 0,
            borderRadius: "999px",
            padding: "12px 18px",
            background: "#e2b64d",
            color: "#2b2118",
            fontWeight: 700,
            cursor: "pointer"
          }}
        >
          重新加载
        </button>
      </section>
    </main>
  );
}
