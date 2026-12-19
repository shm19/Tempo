import {
  CalendarCheck,
  CalendarClock,
  CalendarRange,
  Flag,
  Flame,
  ListFilter,
  Star,
  Sun,
} from "lucide-react";

const icons = {
  "calendar-check": CalendarCheck,
  "calendar-clock": CalendarClock,
  "calendar-range": CalendarRange,
  "list-filter": ListFilter,
  flame: Flame,
  star: Star,
  flag: Flag,
  sun: Sun,
};
export const smartIconNames = Object.keys(icons);
export function SmartIcon({ name }: { name: string }) {
  const Icon = icons[name as keyof typeof icons] ?? ListFilter;
  return <Icon />;
}
