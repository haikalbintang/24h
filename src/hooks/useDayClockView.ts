import { useCallback } from "react";
import type { Dispatch, SetStateAction } from "react";
import {
  DAY_CLOCK_VIEW_CLOCK,
  DAY_CLOCK_VIEW_LABEL,
} from "@/data/dayClockView";
import type { PersistedState } from "@/data/persistence";

export interface UseDayClockViewResult {
  toggleDayClockView: () => void;
}

export function useDayClockView(
  setPersisted: Dispatch<SetStateAction<PersistedState>>,
): UseDayClockViewResult {
  const toggleDayClockView = useCallback(() => {
    setPersisted((current) => ({
      ...current,
      device: {
        ...current.device,
        dayClockView:
          (current.device.dayClockView ?? DAY_CLOCK_VIEW_LABEL) ===
          DAY_CLOCK_VIEW_LABEL
            ? DAY_CLOCK_VIEW_CLOCK
            : DAY_CLOCK_VIEW_LABEL,
      },
    }));
  }, [setPersisted]);

  return { toggleDayClockView };
}
