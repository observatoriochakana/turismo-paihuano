import { useQuery } from "@tanstack/react-query";
import { z } from "zod";

// Paihuano town centre. Open-Meteo is free and needs no API key.
const URL =
  "https://api.open-meteo.com/v1/forecast?latitude=-30.03&longitude=-70.52" +
  "&current=temperature_2m,relative_humidity_2m,weather_code,cloud_cover,wind_speed_10m,is_day" +
  "&hourly=cloud_cover&daily=sunset,temperature_2m_min&timezone=America%2FSantiago&forecast_days=2";
const STORAGE_KEY = "weather-paihuano-v1";

const schema = z.object({
  current: z.object({
    time: z.string(),
    temperature_2m: z.number(),
    relative_humidity_2m: z.number(),
    weather_code: z.number(),
    cloud_cover: z.number(),
    wind_speed_10m: z.number(),
    is_day: z.number(),
  }),
  hourly: z.object({ time: z.array(z.string()), cloud_cover: z.array(z.number().nullable()) }),
  daily: z.object({
    time: z.array(z.string()),
    sunset: z.array(z.string()),
    temperature_2m_min: z.array(z.number().nullable()),
  }),
});

export type Weather = {
  temperature: number;
  humidity: number;
  code: number;
  cloudCover: number;
  wind: number;
  isDay: boolean;
  // Average cloud cover between 21:00 and 04:00 local time, null if unknown.
  nightCloudCover: number | null;
  // Local "HH:mm" in Paihuano.
  sunset: string | null;
  nightMin: number | null;
  fetchedAt: string;
};

function nightClouds(data: z.infer<typeof schema>) {
  const [today, tomorrow] = data.daily.time;
  if (!today || !tomorrow) return null;
  // Open-Meteo hourly times are local ("YYYY-MM-DDTHH:mm"), so string compare works.
  const from = `${today}T21:00`;
  const to = `${tomorrow}T04:00`;
  const values = data.hourly.time
    .map((t, i) => (t >= from && t <= to ? data.hourly.cloud_cover[i] : null))
    .filter((v): v is number => v !== null);
  return values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : null;
}

async function fetchWeather(): Promise<Weather> {
  const res = await fetch(URL);
  if (!res.ok) throw new Error(`Clima no disponible (${res.status})`);
  const data = schema.parse(await res.json());
  const weather: Weather = {
    temperature: Math.round(data.current.temperature_2m),
    humidity: data.current.relative_humidity_2m,
    code: data.current.weather_code,
    cloudCover: data.current.cloud_cover,
    wind: Math.round(data.current.wind_speed_10m),
    isDay: data.current.is_day === 1,
    nightCloudCover: nightClouds(data),
    sunset: data.daily.sunset[0]?.slice(11, 16) ?? null,
    nightMin: data.daily.temperature_2m_min[1] != null ? Math.round(data.daily.temperature_2m_min[1]) : null,
    fetchedAt: new Date().toISOString(),
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(weather));
  } catch {
    // Not critical.
  }
  return weather;
}

function savedWeather(): Weather | undefined {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Weather) : undefined;
  } catch {
    return undefined;
  }
}

// Last saved reading shows instantly (and offline); refreshed every 30 minutes.
export function usePaihuanoWeather() {
  return useQuery({
    queryKey: ["weather", "paihuano"],
    queryFn: fetchWeather,
    initialData: savedWeather,
    initialDataUpdatedAt: () => {
      const saved = savedWeather();
      return saved ? new Date(saved.fetchedAt).getTime() : 0;
    },
    staleTime: 30 * 60 * 1000,
    refetchInterval: 30 * 60 * 1000,
    retry: 1,
  });
}
