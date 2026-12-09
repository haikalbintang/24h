export const DAY_MS = 24 * 60 * 60 * 1000;

export function formatDayLabel(midpoint: number): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(midpoint));
}

export function formatCompactDayLabel(midpoint: number): string {
  return new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    day: "numeric",
  }).format(new Date(midpoint));
}

function ordinalSuffix(day: number): string {
  const lastTwo = day % 100;

  if (lastTwo >= 11 && lastTwo <= 13) {
    return "th";
  }

  switch (day % 10) {
    case 1:
      return "st";
    case 2:
      return "nd";
    case 3:
      return "rd";
    default:
      return "th";
  }
}

export function formatLongDayLabel(midpoint: number): string {
  const date = new Date(midpoint);
  const weekday = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
  }).format(date);
  const month = new Intl.DateTimeFormat("en-US", { month: "short" }).format(
    date,
  );
  const day = date.getDate();

  return `${weekday}, ${day}${ordinalSuffix(day)} ${month} ${date.getFullYear()}`;
}

export function localMidnightBefore(timestamp: number): number {
  const date = new Date(timestamp);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

export function formatClock(elapsedMs: number): string {
  const totalSeconds = Math.floor(elapsedMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return [hours, minutes, seconds]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
}

export function getDaySnapshot(anchor: number, now: number) {
  const elapsedSinceAnchor = Math.max(0, now - anchor);
  const dayIndex = Math.floor(elapsedSinceAnchor / DAY_MS);
  const dayStart = anchor + dayIndex * DAY_MS;
  const elapsedInDay = Math.min(
    elapsedSinceAnchor - dayIndex * DAY_MS,
    DAY_MS - 1,
  );
  const midpoint = dayStart + DAY_MS / 2;

  return {
    dayIndex,
    dayStart,
    dayEnd: dayStart + DAY_MS,
    midpoint,
    elapsedInDay,
    clock: formatClock(elapsedInDay),
    dayLabel: formatDayLabel(midpoint),
  };
}

export function parseClock(text: string): number | null {
  const match = /^(\d{1,2}):([0-5]\d):([0-5]\d)$/.exec(text.trim());

  if (!match) {
    return null;
  }

  return (
    (Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3])) * 1000
  );
}
