export const TOTALS_CHART_MODE_TOTALS = "totals";
export const TOTALS_CHART_MODE_CHRONOLOGICAL = "chronological";

export type TotalsChartMode =
  | typeof TOTALS_CHART_MODE_TOTALS
  | typeof TOTALS_CHART_MODE_CHRONOLOGICAL;

export const TOTALS_CHART_SPAN_24H = "24h";
export const TOTALS_CHART_SPAN_12H = "12h";

export type TotalsChartSpan =
  | typeof TOTALS_CHART_SPAN_24H
  | typeof TOTALS_CHART_SPAN_12H;
