import { Select } from '@/shared/ui';
import { TIME_CONTROLS, type TimeControl } from '../model/timeControl';

export function TimeControlSelect({
  value,
  onChange,
  disabled = false,
}: {
  value: TimeControl;
  onChange: (value: TimeControl) => void;
  disabled?: boolean;
}) {
  return (
    <Select
      label="Controle de tempo"
      value={value}
      disabled={disabled}
      options={[...TIME_CONTROLS]}
      onChange={(event) => onChange(event.target.value as TimeControl)}
    />
  );
}
