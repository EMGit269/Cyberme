"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CyberBackdrop } from "@/components/CyberBackdrop";
import { CityDexItem, getCityDex } from "@/lib/dailyJournal";

export default function CityDexPage() {
  const [items, setItems] = useState<CityDexItem[]>([]);

  useEffect(() => {
    setItems(getCityDex());
  }, []);

  return (
    <main className="cyber-screen app-screen">
      <CyberBackdrop />
      <section className="phone-frame main-app-frame">
        <div className="main-tab-panel">
          <div className="main-header">
            <p className="eyebrow">CYBERME CITY DEX</p>
            <h1 className="page-title">城市图鉴</h1>
            <p className="page-subtitle">每进入一个地点日志，CyberMe 都会点亮对应的城市图鉴条目。</p>
          </div>

          {items.length ? (
            <div className="dex-grid">
              {items.map((item) => (
                <section className="dashboard-card dex-card" key={item.placeId}>
                  <DexImage item={item} />
                  <div className="card-heading">
                    <h2>{item.name}</h2>
                    <span className="tag-pill">访问 {item.visitCount}</span>
                  </div>
                  <p className="soft-note">{item.city} · {placeTypeLabel(item.type)}</p>
                  <div className="tag-list">
                    {item.moodTags.map((tag) => <span className="tag-pill" key={tag}>{tag}</span>)}
                  </div>
                </section>
              ))}
            </div>
          ) : (
            <section className="dashboard-card placeholder-feature-card">
              <span className="soon-pill">暂无点亮</span>
              <h2>城市图鉴还空着</h2>
              <p className="soft-note">进入今日日志的地点步骤后，对应地点会自动加入图鉴。</p>
              <Link className="primary-button full" href="/journal/today">去生成今日日志</Link>
            </section>
          )}

          <Link className="secondary-button full" href="/today">返回主界面</Link>
        </div>
      </section>
    </main>
  );
}

function DexImage({ item }: { item: CityDexItem }) {
  const [missing, setMissing] = useState(false);

  return (
    <div className="dex-image-wrap">
      {missing ? (
        <div className="journal-place-placeholder"><span>AI 合影图待生成</span></div>
      ) : (
        <Image src={item.image || "/journal-placeholders/default_place.png"} alt={item.name} width={320} height={220} onError={() => setMissing(true)} />
      )}
    </div>
  );
}

function placeTypeLabel(type: CityDexItem["type"]) {
  const labels: Record<CityDexItem["type"], string> = {
    cafe: "咖啡馆",
    bookstore: "书店",
    riverside: "河边",
    hidden_alley: "小巷",
    night_view: "夜景"
  };
  return labels[type];
}
