"use client";

import { Suspense } from "react";
import { MapPageClient } from "@/components/map/MapPageClient";

export default function MapPage() {
  return (
    <Suspense fallback={null}>
      <MapPageClient />
    </Suspense>
  );
}
