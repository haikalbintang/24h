import { useCallback } from "react";
import type { Dispatch, SetStateAction } from "react";
import type { TotalsChartMode, TotalsChartSpan } from "@/data/totalsChart";
import type { PersistedState } from "@/data/persistence";

export interface UseTotalsChartResult {
  setTotalsChartMode: (mode: TotalsChartMode) => void;
  setTotalsChartSpan: (span: TotalsChartSpan) => void;
}

export function useTotalsChart(
  setPersisted: Dispatch<SetStateAction<PersistedState>>,
): UseTotalsChartResult {
  const setTotalsChartMode = useCallback(
    (totalsChartMode: TotalsChartMode) => {
      setPersisted((current) => ({
        ...current,
        device: { ...current.device, totalsChartMode },
      }));
    },
    [setPersisted],
  );

  const setTotalsChartSpan = useCallback(
    (totalsChartSpan: TotalsChartSpan) => {
      setPersisted((current) => ({
        ...current,
        device: { ...current.device, totalsChartSpan },
      }));
    },
    [setPersisted],
  );

  return { setTotalsChartMode, setTotalsChartSpan };
}
