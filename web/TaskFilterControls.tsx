import { FilterChoice, FilterSection } from "./FilterMenu";
import { priorityOptions } from "./Priority";
import { dueOptions, sortOptions, type TaskFilter } from "./taskFilter";

export const priorityChoices = priorityOptions.map((o) =>
  o.value === "0" ? { ...o, label: "No priority" } : o,
);
export function TaskFilterControls({
  filters,
  lists,
  dueChoices = dueOptions,
  showLists = true,
  change,
}: {
  filters: TaskFilter;
  lists: string[];
  dueChoices?: typeof dueOptions;
  showLists?: boolean;
  change: (next: TaskFilter) => void;
}) {
  return (
    <>
      {showLists && (
        <FilterSection
          title="Lists"
          options={lists.map((l) => ({ value: l, label: l }))}
          picked={filters.lists}
          change={(next) =>
            change({
              ...filters,
              lists: next.length === lists.length ? [] : next,
            })
          }
        />
      )}
      <FilterChoice
        title="Priority"
        options={priorityChoices}
        value={filters.prio}
        change={(prio) => change({ ...filters, prio })}
      />
      <FilterChoice
        title="Due"
        options={dueChoices}
        value={filters.due}
        change={(due) => change({ ...filters, due })}
      />
      <FilterChoice
        title="Sort"
        options={sortOptions}
        value={filters.sort === "manual" ? "" : filters.sort}
        any="Manual"
        change={(sort) => change({ ...filters, sort: sort || "manual" })}
      />
    </>
  );
}
