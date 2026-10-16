import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AiCatalogContext as Catalog, useAiCatalog } from '../model/aiCatalogContext';
import { Alert, Button, LoadingState, Select } from '@/shared/ui';
import {
  AI_MODELS,
  INITIAL_CAPABILITIES,
  THINKING_LABELS,
  type AiCapability,
  type AiConfiguration,
} from '../model/aiConfiguration';
import { aiProbeError, loadAiCatalog } from '../services/backendProbe';

export function AiCatalogProvider({
  children,
  load = loadAiCatalog,
}: {
  children: ReactNode;
  load?: () => Promise<AiCapability[]>;
}) {
  const [state, setState] = useState<{
    configurations: AiCapability[];
    ready: boolean;
    error: string;
  }>({ configurations: INITIAL_CAPABILITIES, ready: false, error: '' });
  const request = useRef(0);
  const reload = useCallback(async () => {
    const ticket = ++request.current;
    try {
      const configurations = await load();
      if (ticket === request.current) setState({ configurations, ready: true, error: '' });
    } catch (error) {
      if (ticket === request.current)
        setState((current) => ({ ...current, ready: false, error: aiProbeError(error) }));
    }
  }, [load]);
  useEffect(() => {
    const sequence = request;
    void reload();
    return () => {
      sequence.current++;
    };
  }, [reload]);
  return (
    <Catalog.Provider value={{ ...state, reload }}>
      {!state.ready && !state.error && <LoadingState label="Carregando modelos validados" />}
      {state.error && (
        <Alert variant="danger" title="Catálogo indisponível">
          <p>{state.error}</p>
          <Button
            onClick={() => {
              void reload();
            }}
          >
            Recarregar modelos
          </Button>
        </Alert>
      )}
      {children}
    </Catalog.Provider>
  );
}
export function AiConfigurationFields({
  value,
  onChange,
  disabled = false,
  candidates = false,
}: {
  value: AiConfiguration;
  onChange: (value: AiConfiguration) => void;
  disabled?: boolean;
  candidates?: boolean;
}) {
  const { configurations, ready } = useAiCatalog();
  const options = configurations.filter((item) => candidates || item.available);
  const models = AI_MODELS.filter((item) => options.some((option) => option.model === item.model));
  return (
    <>
      <Select
        label={candidates ? 'Modelo para testar' : 'Modelo da IA'}
        value={value.model}
        disabled={disabled || (!candidates && !ready)}
        options={models.map((item) => ({ value: item.model, label: item.label }))}
        onChange={(event) => {
          const next =
            options.find(
              (item) => item.model === event.target.value && item.thinking === value.thinking,
            ) ?? options.find((item) => item.model === event.target.value);
          if (next) onChange({ model: next.model, thinking: next.thinking });
        }}
      />
      <Select
        label={candidates ? 'Raciocínio para testar' : 'Raciocínio da IA'}
        value={value.thinking}
        disabled={disabled || (!candidates && !ready)}
        options={options
          .filter((item) => item.model === value.model)
          .map((item) => ({ value: item.thinking, label: THINKING_LABELS[item.thinking] }))}
        onChange={(event) => {
          const next = options.find(
            (item) => item.model === value.model && item.thinking === event.target.value,
          );
          if (next) onChange({ model: next.model, thinking: next.thinking });
        }}
      />
    </>
  );
}
