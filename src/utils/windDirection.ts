/**
 * Conversão de direção do vento em graus para direção cardinal (PT).
 * Referência: §2.6 do PRD.
 */

/** Direções cardinais em português, em ordem horária a partir do Norte. */
export type CardinalDirection = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SO' | 'O' | 'NO';

const DIRECTIONS: readonly CardinalDirection[] = [
  'N',
  'NE',
  'E',
  'SE',
  'S',
  'SO',
  'O',
  'NO',
];

/**
 * Converte graus (`wind_direction_10m`) em direção cardinal.
 *
 * Cada direção cobre um setor de 45°, centrado no seu ângulo (N=0°, NE=45°, ...).
 * As bordas em múltiplos de 22.5° pertencem ao setor seguinte no sentido horário
 * (ex.: 22.5° → NE, 337.5° → N), conforme a tabela §2.6.
 *
 * Função pura: graus de entrada são normalizados para o intervalo [0, 360).
 *
 * @param degrees Direção do vento em graus.
 * @returns Abreviação cardinal em português (N, NE, E, SE, S, SO, O, NO).
 */
export function getCardinalDirection(degrees: number): CardinalDirection {
  const normalized = ((degrees % 360) + 360) % 360;
  const index = Math.round(normalized / 45) % 8;
  return DIRECTIONS[index];
}
