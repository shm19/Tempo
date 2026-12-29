import { fallbackList, type Data, type ListSlot } from "./model";

export function moved<T>(rows: T[], from: number, by: number): T[] {
  const next = [...rows];
  [next[from], next[from + by]] = [next[from + by], next[from]];
  return next;
}

export function replaceList(
  data: Data,
  order: ListSlot[],
  from: string,
  to?: string,
): Data {
  const target = to ?? fallbackList;
  const swap = (name: string) => (name === from ? target : name);
  const icons = { ...data.listIcons };
  delete icons[from];
  if (to && data.listIcons?.[from]) icons[to] = data.listIcons[from];
  return {
    ...data,
    listOrder: to
      ? order.map((l) => ({ ...l, name: swap(l.name) }))
      : order.filter((l) => l.name !== from),
    lists: data.lists?.filter((name) => name !== from),
    listIcons: icons,
    ...(data.defaultList ? { defaultList: swap(data.defaultList) } : {}),
    ...(data.smartLists
      ? {
          smartLists: data.smartLists.map((l) => ({
            ...l,
            filter: {
              ...l.filter,
              lists: [...new Set(l.filter.lists.map(swap))],
            },
          })),
        }
      : {}),
  };
}
export type ListChange = { from: string; to: string };
