"use client";

import { useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { getAmapJsConfig } from "@/lib/api";
import type { JournalRoutePoint } from "@/lib/cybermeApi";
import type { RouteCoordinate } from "@/lib/types";

type Props = {
  city?: string;
  title: string;
  subtitle: string;
  routePoints: JournalRoutePoint[];
  pathCoordinates: RouteCoordinate[];
};

type AMapJsConfig = {
  key: string;
  securityJsCode: string;
};

declare global {
  interface Window {
    AMap?: any;
    _AMapSecurityConfig?: {
      securityJsCode?: string;
    };
  }
}

const MAP_THEME = {
  style: "amap://styles/whitesmoke",
  routeOuter: "#fde68a",
  routeInner: "#111827",
  routeGlow: "#f59e0b"
};

const CITY_CENTERS: Record<string, [number, number]> = {
  上海: [121.4737, 31.2304],
  南京: [118.7969, 32.0603],
  北京: [116.4074, 39.9042],
  杭州: [120.1551, 30.2741],
  深圳: [114.0579, 22.5431],
  广州: [113.2644, 23.1291]
};

let amapLoaderPromise: Promise<any> | null = null;

export function HistoryRouteMap({ city, title, subtitle, routePoints, pathCoordinates }: Props) {
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState("");
  const mapElementRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<any>(null);
  const polylineRef = useRef<any[]>([]);
  const markerRef = useRef<any[]>([]);

  const mapCenter = useMemo<[number, number]>(() => {
    const firstPoint = routePoints[0];
    if (firstPoint) {
      return [firstPoint.longitude, firstPoint.latitude];
    }
    return CITY_CENTERS[city || "上海"] || CITY_CENTERS["上海"];
  }, [city, routePoints]);

  useEffect(() => {
    let cancelled = false;

    async function renderMap() {
      const container = mapElementRef.current;
      if (!container) return;

      try {
        const map = await ensureMap(container, mapInstanceRef);
        if (cancelled) return;

        clearMapOverlays(polylineRef);
        clearMapOverlays(markerRef);

        const AMap = window.AMap;
        if (!AMap) {
          throw new Error("高德地图初始化失败");
        }

        const overlays: any[] = [];
        const markers = routePoints.map((point, index) => (
          new AMap.Marker({
            position: [point.longitude, point.latitude],
            title: point.name,
            anchor: "center",
            label: {
              direction: "right",
              offset: new AMap.Pixel(18, -6),
              content: `<div class="amap-marker-label">第 ${index + 1} 站 · ${escapeHtml(point.name)}</div>`
            }
          })
        ));

        markerRef.current = markers;
        map.add(markers);
        overlays.push(...markers);

        if (pathCoordinates.length > 1) {
          const path = pathCoordinates.map((point) => [point.longitude, point.latitude]);
          const glowLine = new AMap.Polyline({
            path,
            strokeColor: MAP_THEME.routeGlow,
            strokeWeight: 12,
            strokeOpacity: 0.18,
            lineJoin: "round",
            lineCap: "round",
            zIndex: 9
          });
          const outerLine = new AMap.Polyline({
            path,
            strokeColor: MAP_THEME.routeOuter,
            strokeWeight: 8,
            strokeOpacity: 0.92,
            lineJoin: "round",
            lineCap: "round",
            zIndex: 10
          });
          const innerLine = new AMap.Polyline({
            path,
            strokeColor: MAP_THEME.routeInner,
            strokeWeight: 4,
            strokeOpacity: 0.96,
            lineJoin: "round",
            lineCap: "round",
            zIndex: 11
          });
          polylineRef.current = [glowLine, outerLine, innerLine];
          map.add(polylineRef.current);
          overlays.push(...polylineRef.current);
        }

        if (overlays.length) {
          map.setFitView(overlays, false, [60, 60, 120, 60], 14);
        } else {
          map.setCenter(mapCenter);
          map.setZoom(13);
        }

        setMapReady(true);
        setMapError("");
      } catch (error) {
        if (!cancelled) {
          setMapReady(false);
          setMapError(error instanceof Error ? error.message : "地图加载失败");
        }
      }
    }

    void renderMap();
    return () => {
      cancelled = true;
    };
  }, [mapCenter, pathCoordinates, routePoints]);

  useEffect(() => {
    return () => {
      clearMapOverlays(polylineRef);
      clearMapOverlays(markerRef);
      if (mapInstanceRef.current?.destroy) {
        mapInstanceRef.current.destroy();
      }
      mapInstanceRef.current = null;
    };
  }, []);

  return (
    <div className={mapReady ? "mini-map live-map is-live history-detail-map" : "mini-map live-map is-loading history-detail-map"}>
      <div className="live-map-canvas" ref={mapElementRef} />
      {!mapReady ? (
        <>
          <div className="map-route" />
          <span className="map-dot dot-a" />
          <span className="map-dot dot-b" />
          <span className="map-dot dot-c" />
        </>
      ) : null}
      <div className="map-overlay-copy">
        <strong>{title}</strong>
        <p>{subtitle}</p>
        {mapError ? <span>{mapError}</span> : null}
      </div>
    </div>
  );
}

function clearMapOverlays(overlaysRef: MutableRefObject<any[]>) {
  overlaysRef.current.forEach((overlay) => overlay?.setMap?.(null));
  overlaysRef.current = [];
}

async function loadAmapJsApi() {
  if (typeof window === "undefined") {
    throw new Error("地图仅支持在浏览器中加载");
  }

  if (window.AMap) {
    return window.AMap;
  }

  if (!amapLoaderPromise) {
    amapLoaderPromise = getAmapJsConfig().then((config: AMapJsConfig) => {
      if (!config?.key || !config?.securityJsCode) {
        throw new Error("高德 JS API 未配置");
      }

      window._AMapSecurityConfig = {
        securityJsCode: config.securityJsCode
      };

      return new Promise((resolve, reject) => {
        const existing = document.querySelector<HTMLScriptElement>("script[data-amap-js='true']");
        if (existing) {
          if (window.AMap) {
            resolve(window.AMap);
            return;
          }
          existing.addEventListener("load", () => resolve(window.AMap), { once: true });
          existing.addEventListener("error", () => reject(new Error("高德地图脚本加载失败")), { once: true });
          return;
        }

        const script = document.createElement("script");
        script.dataset.amapJs = "true";
        script.src = `https://webapi.amap.com/maps?v=2.0&key=${encodeURIComponent(config.key)}`;
        script.async = true;
        script.onload = () => resolve(window.AMap);
        script.onerror = () => reject(new Error("高德地图脚本加载失败"));
        document.head.appendChild(script);
      });
    });
  }

  return amapLoaderPromise;
}

async function ensureMap(container: HTMLDivElement, mapInstanceRef: MutableRefObject<any>) {
  const AMap = await loadAmapJsApi();
  if (mapInstanceRef.current) {
    return mapInstanceRef.current;
  }

  mapInstanceRef.current = new AMap.Map(container, {
    resizeEnable: true,
    zoom: 13,
    viewMode: "2D",
    mapStyle: MAP_THEME.style
  });

  return mapInstanceRef.current;
}

function escapeHtml(text: string) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
