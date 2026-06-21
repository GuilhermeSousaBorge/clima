import './style.css';
import { searchWeather } from './services/openMeteo.ts';

/**
 * Entry point da aplicação Clima.
 *
 * Conecta o campo de busca (Task 10) e gerencia a máquina de estados da UI
 * (Task 11): empty → loading → result ou empty (§2.1, §2.3, §4.1).
 *
 * O preenchimento da sidebar e da área principal com os dados do clima é
 * responsabilidade da Fase 5 (Tasks 14/15).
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

  // Tasks 14/15 (Fase 5) preencherão sidebar e área principal a partir de `data`.
  setState('result');
}

// Disparo via Enter no campo ou clique no botão (submit, type="submit") (§2.2).
form.addEventListener('submit', (event) => {
  event.preventDefault();
  void handleSearch(input.value);
});

// Estado inicial — empty (§2.3).
setState('empty');
