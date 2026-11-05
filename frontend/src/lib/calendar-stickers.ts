export const CALENDAR_STICKERS = {
  office: { label: "出社", src: "/calendar-stickers/01-office.svg" },
  home: { label: "在宅", src: "/calendar-stickers/02-home.svg" },
  rest: { label: "休み", src: "/calendar-stickers/03-rest.svg" },
  outing: { label: "外出", src: "/calendar-stickers/04-outing.svg" },
  deadline: { label: "締切", src: "/calendar-stickers/05-deadline.svg" },
  meeting: { label: "会議", src: "/calendar-stickers/06-meeting.svg" },
  study: { label: "勉強", src: "/calendar-stickers/07-study.svg" },
  exercise: { label: "運動", src: "/calendar-stickers/08-exercise.svg" },
  clinic: { label: "通院", src: "/calendar-stickers/09-clinic.svg" },
  important: { label: "大事な日", src: "/calendar-stickers/10-important.svg" },
} as const;

export type CalendarStickerId = keyof typeof CALENDAR_STICKERS;
export const MAX_CALENDAR_STICKERS = 3;

export function isCalendarStickerId(value: unknown): value is CalendarStickerId {
  return typeof value === "string" && Object.hasOwn(CALENDAR_STICKERS, value);
}

export function isCalendarStickerSelection(value: unknown): value is CalendarStickerId[] {
  if (!Array.isArray(value) || value.length > MAX_CALENDAR_STICKERS) return false;
  const seen = new Set<CalendarStickerId>();
  for (const id of value) {
    if (!isCalendarStickerId(id) || seen.has(id)) return false;
    seen.add(id);
  }
  return true;
}
