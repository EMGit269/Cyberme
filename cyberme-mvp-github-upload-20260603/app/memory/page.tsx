"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CyberBackdrop } from "@/components/CyberBackdrop";
import { MemoryArchiveItem, getMemoryArchive } from "@/lib/dailyJournal";

export default function MemoryPage() {
  const [items, setItems] = useState<MemoryArchiveItem[]>([]);

  useEffect(() => {
    setItems(getMemoryArchive());
  }, []);

  return (
    <main className="cyber-screen app-screen">
      <CyberBackdrop />
      <section className="phone-frame main-app-frame">
        <div className="main-tab-panel">
          <div className="main-header">
            <p className="eyebrow">CYBERME MEMORY</p>
            <h1 className="page-title">记忆档案</h1>
            <p className="page-subtitle">收藏过的地点会保存在这里，作为 CyberMe 的长期城市记忆。</p>
          </div>

          {items.length ? (
            <div className="archive-grid">
              {items.map((item) => (
                <section className="dashboard-card archive-card" key={item.placeId}>
                  <ArchiveImage item={item} />
                  <div className="card-heading">
                    <h2>{item.name}</h2>
                    <span className="tag-pill">{item.moodTag}</span>
                  </div>
                  <p className="soft-note">{item.city} · {item.date} · {placeTypeLabel(item.type)}</p>
                  <p className="journal-content">{item.diaryText}</p>
                </section>
              ))}
            </div>
          ) : (
            <section className="dashboard-card placeholder-feature-card">
              <span className="soon-pill">暂无收藏</span>
              <h2>还没有记忆片段</h2>
              <p className="soft-note">完成今日日志并点击“收藏地点”，这里就会出现你的城市记忆。</p>
              <Link className="primary-button full" href="/journal/today">去生成今日日志</Link>
            </section>
          )}

          <Link className="secondary-button full" href="/today">返回主界面</Link>
        </div>
      </section>
    </main>
  );
}

function ArchiveImage({ item }: { item: MemoryArchiveItem }) {
  const [missing, setMissing] = useState(false);

  return (
    <div className="archive-image-wrap">
      {missing ? (
        <div className="journal-place-placeholder"><span>AI 合影图待生成</span></div>
      ) : (
        <Image src={item.image || "/journal-placeholders/default_place.png"} alt={item.name} width={520} height={300} onError={() => setMissing(true)} />
      )}
    </div>
  );
}

function placeTypeLabel(type: MemoryArchiveItem["type"]) {
  const labels: Record<MemoryArchiveItem["type"], string> = {
    cafe: "咖啡馆",
    bookstore: "书店",
    riverside: "河边",
    hidden_alley: "小巷",
    night_view: "夜景"
  };
  return labels[type];
}
