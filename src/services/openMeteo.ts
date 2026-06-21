/**
 * Camada de serviço Open-Meteo.
 *
 * Único ponto da aplicação que se comunica com a API Open-Meteo (geocoding +
 * forecast). Nenhum outro módulo deve fazer `fetch` direto aos endpoints (§3.4).
 *
 * Todas as funções validam seus parâmetros e tratam erros de rede/respostas
 * inválidas retornando `null`, sem expor erros técnicos à UI (§4.2, §4.3).
 */

import type {
  CombinedWeatherData,
  CurrentWeather,
  ForecastResponse,
  GeocodingResponse,
  GeocodingResult,
  WeatherResult,
} from '../types/weather.ts';

const GEOCODING_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';

/** Campos solicitados em `current` ao endpoint de forecast (§3.3.2). */
const CURRENT_FIELDS = [
  'precipitation_probability',
  'temperature_2m',
  'relative_humidity_2m',
  'apparent_temperature',
  'is_day',
  'wind_speed_10m',
  'wind_direction_10m',
  'precipitation',
  'weather_code',
] as const;

/** Campos numéricos obrigatórios em `current` para considerar o forecast válido (§3.3.2). */
const REQUIRED_CURRENT_FIELDS = [
  'temperature_2m',
  'relative_humidity_2m',
  'apparent_temperature',
  'is_day',
  'wind_speed_10m',
  'wind_direction_10m',
  'precipitation_probability',
] as const satisfies readonly (keyof CurrentWeather)[];

/**
 * Busca uma cidade por nome no endpoint de geocoding (§3.3.1).
 *
 * @param cityName Nome da cidade digitado pelo usuário.
 * @returns Dados de geocoding (`name`, `latitude`, `longitude`, `country_code`,
 *   `timezone`) ou `null` se o input for inválido, a cidade não for encontrada
 *   ou ocorrer erro de rede/resposta inválida.
 */
export async function searchCity(
  cityName: string,
): Promise<GeocodingResult | null> {
  // §4.2 — valida input: string não vazia após trim, sem requisição se inválido.
  const trimmed = cityName.trim();
  if (trimmed.length === 0) {
    return null;
  }

  // §3.3.1 — count=1, language=pt, format=json.
  const params = new URLSearchParams({
    name: trimmed,
    count: '1',
    language: 'pt',
    format: 'json',
  });

  try {
    const response = await fetch(`${GEOCODING_URL}?${params.toString()}`);
    if (!response.ok) {
      return null;
    }

    const data = (await response.json()) as GeocodingResponse;
    const result = data.results?.[0];

    // §3.3.1 / §4.3 — results vazio/ausente ou resposta inválida → null.
    if (!isValidGeocodingResult(result)) {
      return null;
    }

    return {
      name: result.name,
      latitude: result.latitude,
      longitude: result.longitude,
      country_code: result.country_code,
      timezone: result.timezone,
    };
  } catch {
    // Erro de rede ou JSON inválido (§4.3).
    return null;
  }
}

/** Garante que o item de geocoding traz todos os campos exigidos pela UI. */
function isValidGeocodingResult(
  result: GeocodingResult | undefined,
): result is GeocodingResult {
  return (
    result !== undefined &&
    typeof result.name === 'string' &&
    typeof result.latitude === 'number' &&
    typeof result.longitude === 'number' &&
    typeof result.country_code === 'string' &&
    typeof result.timezone === 'string'
  );
}

/**
 * Busca o clima atual por coordenadas no endpoint de forecast (§3.3.2).
 *
 * @param latitude Latitude da cidade.
 * @param longitude Longitude da cidade.
 * @param timezone Fuso horário IANA da cidade.
 * @returns `current` + `current_units` tipados, ou `null` se os parâmetros
 *   forem inválidos, o `current` vier ausente/incompleto ou ocorrer erro de rede.
 */
export async function getWeather(
  latitude: number,
  longitude: number,
  timezone: string,
): Promise<WeatherResult | null> {
  // §4.2 — valida parâmetros obrigatórios, sem requisição se inválidos.
  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    typeof timezone !== 'string' ||
    timezone.trim().length === 0
  ) {
    return null;
  }

  // §3.3.2 — parâmetro `current` com todos os campos listados + timezone.
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current: CURRENT_FIELDS.join(','),
    timezone,
  });

  try {
    const response = await fetch(`${FORECAST_URL}?${params.toString()}`);
    if (!response.ok) {
      return null;
    }

    const data = (await response.json()) as ForecastResponse;

    // §3.3.2 / §4.3 — current ausente ou sem todos os campos obrigatórios → null.
    if (!isCompleteCurrent(data.current) || data.current_units === undefined) {
      return null;
    }

    return {
      current: data.current,
      current_units: data.current_units,
    };
  } catch {
    // Erro de rede ou JSON inválido (§4.3).
    return null;
  }
}

/** Verifica se `current` traz todos os campos numéricos obrigatórios (§3.3.2). */
function isCompleteCurrent(
  current: CurrentWeather | undefined,
): current is CurrentWeather {
  if (current === undefined) {
    return false;
  }
  return REQUIRED_CURRENT_FIELDS.every(
    (field) => typeof current[field] === 'number',
  );
}

/**
 * Orquestra geocoding → forecast e combina os dados para a UI (§3.4, §4.1).
 *
 * As requisições são sequenciais: primeiro resolve a cidade (geocoding) e, só
 * então, busca o clima (forecast) com as coordenadas/fuso retornados (§2.1).
 *
 * @param cityName Nome da cidade digitado pelo usuário.
 * @returns `CombinedWeatherData` com dados de ambas as chamadas, ou `null` em
 *   qualquer falha (cidade não encontrada, forecast indisponível, erro de rede).
 */
export async function searchWeather(
  cityName: string,
): Promise<CombinedWeatherData | null> {
  const city = await searchCity(cityName);
  if (city === null) {
    return null;
  }

  const weather = await getWeather(
    city.latitude,
    city.longitude,
    city.timezone,
  );
  if (weather === null) {
    return null;
  }

  return {
    name: city.name,
    country_code: city.country_code,
    timezone: city.timezone,
    current: weather.current,
    current_units: weather.current_units,
  };
}
