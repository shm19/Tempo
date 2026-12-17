import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  gregorianCalendar,
  makeCalendar,
  type Calendar,
  type CalendarSystem,
} from "./calendar";

const CalendarContext = createContext(gregorianCalendar);
export function CalendarProvider({
  system,
  children,
}: {
  system: CalendarSystem;
  children: ReactNode;
}) {
  const value = useMemo(() => makeCalendar(system), [system]);
  return (
    <CalendarContext.Provider value={value}>
      {children}
    </CalendarContext.Provider>
  );
}
export const useCalendar = () => useContext(CalendarContext);
export function useMonth(initial: (cal: Calendar) => string) {
  const cal = useCalendar();
  const [day, setDay] = useState(() => cal.monthStart(initial(cal)));
  return [
    cal.monthKey(day),
    (key: string) => setDay(cal.monthStart(key)),
  ] as const;
}
