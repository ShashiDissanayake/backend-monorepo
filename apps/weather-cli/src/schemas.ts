import { z } from "zod";

// Geocoding API: city name → coordinates
export const GeoResponseSchema = z.object({
  results: z
    .array(
      z.object({
        name: z.string(),
        country: z.string().optional(),
        latitude: z.number(),
        longitude: z.number(),
      })
    )
    .optional(), // "results" is missing when the city is not found
});

// Forecast API: coordinates → current weather
export const WeatherResponseSchema = z.object({
  current: z.object({
    time: z.string(),
    temperature_2m: z.number(),
    wind_speed_10m: z.number(),
  }),
});

export type CityWeather = {
  city: string;
  country: string;
  tempC: number;
  windKmh: number;
  time: string;
};