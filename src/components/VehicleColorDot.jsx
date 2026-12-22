import { VEHICLE_COLOR_OPTIONS } from '../storage/defaults.js';

const COLOR_MAP = new Map(VEHICLE_COLOR_OPTIONS.map((option) => [option.value, option]));

const SIZE_CLASSES = {
  sm: 'w-2.5 h-2.5',
  md: 'w-3.5 h-3.5',
  lg: 'w-4 h-4',
};

/**
 * Pequeno indicador circular da cor do veículo, usado para diferenciar
 * veículos com marca/modelo repetidos na garagem e nos cenários.
 * Não renderiza nada quando o veículo não tem cor definida.
 */
export default function VehicleColorDot({ cor, size = 'md', className = '' }) {
  const option = COLOR_MAP.get(cor);
  if (!option) return null;

  return (
    <span
      title={option.label}
      aria-label={`Cor: ${option.label}`}
      className={`inline-block rounded-full shrink-0 ${SIZE_CLASSES[size] ?? SIZE_CLASSES.md} ${
        option.swatchBorder ? 'ring-1 ring-inset ring-zinc-300 dark:ring-zinc-600' : ''
      } ${className}`}
      style={{ backgroundColor: option.hex }}
    />
  );
}

export function getVehicleColorOption(cor) {
  return COLOR_MAP.get(cor) ?? null;
}
