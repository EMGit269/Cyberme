"use client";

const WEATHER_CACHE_PREFIX = "cyberme_weather_cache";
const WEATHER_CACHE_DURATION = 20 * 60 * 1000;

type WeatherSnapshot = {
  cityName: string;
  weather: string;
};

function getCacheKey(query: string) {
  return `${WEATHER_CACHE_PREFIX}:${query}`;
}

export function getFallbackWeather(cityName: string) {
  return {
    cityName,
    weather: "18°C 多云"
  };
}

export async function getWeatherSnapshot(location: string): Promise<WeatherSnapshot> {
  const query = location.trim();
  if (!query) {
    return getFallbackWeather("默认城市");
  }

  const fallback = getFallbackWeather(query);

  if (typeof window !== "undefined") {
    const cached = window.localStorage.getItem(getCacheKey(query));
    if (cached) {
      try {
        const parsed = JSON.parse(cached) as { data: WeatherSnapshot; timestamp: number };
        if (Date.now() - parsed.timestamp < WEATHER_CACHE_DURATION) {
          return parsed.data;
        }
      } catch {
        // Ignore broken cache.
      }
    }
  }

  try {
    const response = await fetch(`/api/weather?location=${encodeURIComponent(query)}`, {
      cache: "no-store"
    });
    const snapshot = response.ok ? await response.json() as WeatherSnapshot : fallback;

    if (typeof window !== "undefined") {
      window.localStorage.setItem(
        getCacheKey(query),
        JSON.stringify({
          data: snapshot,
          timestamp: Date.now()
        })
      );
    }

    return snapshot;
  } catch (error) {
    console.error("天气数据获取失败:", error);
    return fallback;
  }
}
