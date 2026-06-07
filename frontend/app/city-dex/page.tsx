"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CyberBackdrop } from "@/components/CyberBackdrop";
import { getCityDex, placeTypeLabel, type CityDexItem } from "@/lib/dailyJournal";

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
            <p className="page-subtitle">翻阅地点卡片时会逐步点亮这些地点，形成属于今天的城市索引。</p>
          </div>

          {items.length ? (
            <div className="archive-grid">
              {items.map((item) => (
                <section className="dashboard-card dex-card" key={item.placeId}>
                  <DexImage item={item} />
                  <div className="card-heading">
                    <h2>{item.name}</h2>
                    <span className="tag-pill">{placeTypeLabel(item.type)}</span>
                  </div>
                  <p className="soft-note">{item.city} · 已访问 {item.visitCount} 次</p>
                  <div className="tag-list">
                    {item.moodTags.map((tag) => (
                      <span className="tag-pill" key={`${item.placeId}_${tag}`}>
                        {tag}
                      </span>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          ) : (
            <section className="dashboard-card placeholder-feature-card">
              <span className="soon-pill">尚未点亮</span>
              <h2>这本城市图鉴还是空的</h2>
              <p className="soft-note">去翻阅今日日志中的地点卡片，图鉴会随着路线推进自动点亮。</p>
              <Link className="primary-button full" href="/journal/today">
                去翻阅今日日志
              </Link>
            </section>
          )}

          <Link className="secondary-button full" href="/today">
            返回主界面
          </Link>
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
        <div className="journal-place-placeholder">
          <span>地点图像待生成</span>
        </div>
      ) : (
        <Image src={item.image} alt={item.name} width={520} height={300} onError={() => setMissing(true)} />
      )}
    </div>
  );
}
