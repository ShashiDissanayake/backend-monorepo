import { fetchValidated } from "@repo/shared";
import { GeoResponseSchema, WeatherResponseSchema, type CityWeather } from "./schemas.js";

export async function getCityWeather(city: string): Promise<CityWeather> {
  // Topic 3: sequential, because the weather call needs the coordinates first
  const geo = await fetchValidated(
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1`,
    GeoResponseSchema
  );

  const place = geo.results?.[0]; // Topic 2: strict null checks
  if (!place) throw new Error(`City not found: ${city}`);

  const weather = await fetchValidated(
    `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,wind_speed_10m&timezone=auto`,
    WeatherResponseSchema
  );

  return {
    city: place.name,
    country: place.country ?? "-",
    tempC: weather.current.temperature_2m,
    windKmh: weather.current.wind_speed_10m,
    time: weather.current.time,
  };
}