import './style.css';
import { searchWeather } from './services/openMeteo.ts';
import { getWeatherDescription } from './utils/weatherCode.ts';
import { getCardinalDirection } from './utils/windDirection.ts';
import type { CombinedWeatherData } from './types/weather.ts';
// Ícones SVG dia/noite empacotados localmente (sem CDN externo) (Task 17, §3.5).
import sunIcon from './assets/sun.svg?raw';
import moonIcon from './assets/moon.svg?raw';

/**
 * Entry point da aplicação Clima.
 *
 * Conecta o campo de busca (Task 10) e gerencia a máquina de estados da UI
 * (Task 11): empty → loading → result ou empty (§2.1, §2.3, §4.1).
 *
 * No estado de resultado, preenche a sidebar (Task 14) e a área principal
 * (Task 15) a partir do `CombinedWeatherData` retornado pelo serviço (§2.4).
 */

/** Estados mutuamente exclusivos da interface (§2.3). */
type UIState = 'empty' | 'loading' | 'result';

/** Localiza um elemento obrigatório; lança erro se a estrutura DOM estiver ausente. */
function requireElement<T extends Element>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (element === null) {
    throw new Error(`Elemento esperado não encontrado: ${selector}`);
  }
  return element;
}

const form = requireElement<HTMLFormElement>('#search-form');
const input = requireElement<HTMLInputElement>('#search-input');
const button = requireElement<HTMLButtonElement>('#search-button');
const card = requireElement<HTMLElement>('#card');

// ===== Sidebar — dados principais (Task 14, §2.4). =====
const temperatureEl = requireElement<HTMLElement>('#temperature');
const locationEl = requireElement<HTMLElement>('#location');
const dateEl = requireElement<HTMLElement>('#date');
const dayNightIconEl = requireElement<HTMLElement>('#day-night-icon');
const dayNightTextEl = requireElement<HTMLElement>('#day-night-text');
const conditionEl = requireElement<HTMLElement>('#condition');

// ===== Área principal — métricas secundárias (Task 15, §2.4, §5.4). =====
const humidityEl = requireElement<HTMLElement>('#humidity');
const apparentTemperatureEl = requireElement<HTMLElement>('#apparent-temperature');
const precipitationEl = requireElement<HTMLElement>('#precipitation');
const windEl = requireElement<HTMLElement>('#wind');

/**
 * Junta um valor numérico à sua unidade. Unidades simbólicas (`°C`, `%`, `°`)
 * colam ao valor (`19.3°C`, `92%`); demais unidades (`km/h`) recebem um espaço
 * (`5.8 km/h`), conforme os exemplos da §2.4.
 */
function formatMeasurement(value: number, unit: string): string {
  const attached = /^[°%]/.test(unit);
  return attached ? `${value}${unit}` : `${value} ${unit}`;
}

/**
 * Formata o dia atual em português, no fuso horário da cidade (§4.4).
 * Formato longo: dia da semana + dia + mês + ano.
 */
function formatCurrentDate(timezone: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: timezone,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());
}

/** Preenche a sidebar com os dados principais do clima (Task 14, §2.4, §5.3). */
function renderSidebar(data: CombinedWeatherData): void {
  const { current, current_units } = data;

  // Temperatura em destaque, com a unidade vinda de current_units (§5.3).
  temperatureEl.textContent = formatMeasurement(
    current.temperature_2m,
    current_units.temperature_2m,
  );

  // Cidade e país no formato "Nome, CC" (ex.: "Rio de Janeiro, BR").
  locationEl.textContent = `${data.name}, ${data.country_code}`;

  // Dia atual no fuso da cidade (§4.4).
  dateEl.textContent = formatCurrentDate(data.timezone);

  // Dia/Noite: ícone (sol/lua) + texto baseado em is_day (Task 17, §2.4).
  const isDay = current.is_day === 1;
  dayNightIconEl.innerHTML = isDay ? sunIcon : moonIcon;
  dayNightIconEl.dataset.period = isDay ? 'day' : 'night';
  dayNightTextEl.textContent = isDay ? 'Dia' : 'Noite';

  // Condição do tempo via mapeamento WMO → PT (§2.5).
  conditionEl.textContent = getWeatherDescription(current.weather_code);
}

/** Preenche a área principal com as métricas secundárias (Task 15, §2.4, §5.4). */
function renderMetrics(data: CombinedWeatherData): void {
  const { current, current_units } = data;

  // Cada valor usa a unidade correspondente de current_units (ex.: 92%, 21.4°C).
  humidityEl.textContent = formatMeasurement(
    current.relative_humidity_2m,
    current_units.relative_humidity_2m,
  );
  apparentTemperatureEl.textContent = formatMeasurement(
    current.apparent_temperature,
    current_units.apparent_temperature,
  );
  precipitationEl.textContent = formatMeasurement(
    current.precipitation_probability,
    current_units.precipitation_probability,
  );

  // Vento: "{velocidade} {unidade} · {graus}° ({cardinal})" (§2.6).
  const speed = formatMeasurement(
    current.wind_speed_10m,
    current_units.wind_speed_10m,
  );
  const degrees = formatMeasurement(
    current.wind_direction_10m,
    current_units.wind_direction_10m,
  );
  const cardinal = getCardinalDirection(current.wind_direction_10m);
  windEl.textContent = `${speed} · ${degrees} (${cardinal})`;
}

/**
 * Aplica um estado à interface. Um único estado fica visível por vez via CSS
 * (`data-state` no card). Durante o loading, o campo de busca é desabilitado
 * como feedback de indisponibilidade (§2.3).
 */
function setState(state: UIState): void {
  card.dataset.state = state;

  const isLoading = state === 'loading';
  input.disabled = isLoading;
  button.disabled = isLoading;
}

/**
 * Executa a busca a partir do texto digitado: valida o input, transita para
 * loading, consulta o serviço e resolve para `result` ou `empty` (§2.1).
 *
 * Cidade não encontrada e falha no forecast caem no mesmo empty state, sem
 * mensagem de erro diferenciada (§2.3, §4.3).
 */
async function handleSearch(rawCity: string): Promise<void> {
  // §2.2 / §4.3 — trim e bloqueio de busca com campo vazio (não dispara request).
  const cityName = rawCity.trim();
  if (cityName.length === 0) {
    return;
  }

  setState('loading');

  // Loading permanece visível durante as duas requisições (geocoding + forecast),
  // pois `searchWeather` só resolve após ambas (§2.1, §4.1).
  const data = await searchWeather(cityName);

  if (data === null) {
    setState('empty');
    return;
  }

  // Preenche a sidebar (Task 14) e a área principal (Task 15) antes de exibir.
  renderSidebar(data);
  renderMetrics(data);
  setState('result');
}

// Disparo via Enter no campo ou clique no botão (submit, type="submit") (§2.2).
form.addEventListener('submit', (event) => {
  event.preventDefault();
  void handleSearch(input.value);
});

// Estado inicial — empty (§2.3).
setState('empty');
