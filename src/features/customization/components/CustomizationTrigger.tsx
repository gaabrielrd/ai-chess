import { Palette } from 'lucide-react';
import { Button } from '@/shared/ui';
import { useOpenCustomization } from '../model/context';
export function CustomizationTrigger() {
  const open = useOpenCustomization();
  return (
    <Button variant="secondary" onClick={() => open?.()}>
      <Palette className="icon icon-sm" aria-hidden="true" />
      Personalização
    </Button>
  );
}
