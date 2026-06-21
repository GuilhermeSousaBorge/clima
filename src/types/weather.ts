/**
 * Tipos das respostas da API Open-Meteo e dos dados combinados usados pela UI.
 *
 * Referências:
 * - §3.3.1 Geocoding
 * - §3.3.2 Forecast
 * - §3.4 Camada de serviço (CombinedWeatherData)
 */

// ===== Geocoding API (§3.3.1) =====

/** Item individual de `results` na resposta do endpoint de geocoding. */
export type GeocodingResult = {
  name: string;
  latitude: number;
  longitude: number;
  country_code: string;
  timezone: string;
};

/** Resposta completa do endpoint de geocoding. `results` pode vir ausente/vazio. */
export type GeocodingResponse = {
  results?: GeocodingResult[];
  generationtime_ms?: number;
};

// ===== Forecast API (§3.3.2) =====

/** Valores atuais do clima retornados em `current`. */
export type CurrentWeather = {
  time: string;
  interval: number;
  temperature_2m: number;
  relative_humidity_2m: number;
  apparent_temperature: number;
  is_day: number;
  wind_speed_10m: number;
  wind_direction_10m: number;
  precipitation: number;
  precipitation_probability: number;
  weather_code: number;
};

/** Unidades de medida correspondentes a cada propriedade de `current`. */
export type CurrentUnits = {
  time: string;
  interval: string;
  temperature_2m: string;
  relative_humidity_2m: string;
  apparent_temperature: string;
  is_day: string;
  wind_speed_10m: string;
  wind_direction_10m: string;
  precipitation: string;
  precipitation_probability: string;
  weather_code: string;
};

/** Resposta completa do endpoint de forecast. `current`/`current_units` podem faltar. */
export type ForecastResponse = {
  latitude: number;
  longitude: number;
  timezone: string;
  current?: CurrentWeather;
  current_units?: CurrentUnits;
};

/** Resultado de `getWeather`: forecast validado (current + unidades). */
export type WeatherResult = {
  current: CurrentWeather;
  current_units: CurrentUnits;
};

// ===== Dados combinados para a UI (§3.4) =====

/**
 * Dados de geocoding + forecast já combinados e prontos para a interface.
 * Reúne o necessário para sidebar e área principal (§2.4).
 */
export type CombinedWeatherData = {
  /** Nome da cidade (geocoding). */
  name: string;
  /** Código do país, ex.: "BR" (geocoding). */
  country_code: string;
  /** Fuso horário IANA da cidade, usado na formatação de data (geocoding). */
  timezone: string;
  /** Valores atuais do clima (forecast). */
  current: CurrentWeather;
  /** Unidades de medida de cada valor de `current` (forecast). */
  current_units: CurrentUnits;
};
