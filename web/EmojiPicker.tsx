import type { Item } from "./model";
import { createContext, useContext, type ReactNode } from "react";
import {
  Inbox,
  Guitar,
  Heart,
  Laptop,
  BriefcaseBusiness,
  Hash,
  SmilePlus,
} from "lucide-react";
import { Dropdown } from "./Dropdown";
const icons = [
  ...[
    ["🎧", "Headphones"],
    ["💼", "Work"],
    ["🎯", "Goal"],
    ["🔥", "Fire"],
    ["💡", "Idea"],
    ["🛒", "Shopping"],
    ["📅", "Calendar"],
    ["✈️", "Travel"],
    ["🏠", "Home"],
    ["🍳", "Cooking"],
    ["🎉", "Celebrate"],
    ["✅", "Check"],
    ["💰", "Money"],
    ["⭐", "Star"],
    ["🚀", "Launch"],
    ["📌", "Pin"],
    ["☀️", "Morning"],
    ["📖", "Read"],
    ["💧", "Water"],
    ["🧘", "Meditate"],
    ["😊", "Feel good"],
    ["🚶", "Walk"],
    ["🏃", "Run"],
    ["🏋️", "Exercise"],
    ["🎸", "Music"],
    ["✍️", "Journal"],
    ["📈", "Trading"],
    ["🌱", "Growth"],
    ["🍎", "Nutrition"],
    ["💻", "Study"],
    ["🌙", "Sleep"],
    ["❤️", "Heart"],
  ].map(([value, label]) => ({
    value,
    label,
    icon: <span aria-hidden="true">{value}</span>,
  })),
];

export function EmojiPicker({
  label,
  value = "",
  onChange,
  fallback = <SmilePlus />,
  disabled,
}: {
  label: string;
  value?: string;
  onChange: (icon: string) => void;
  fallback?: ReactNode;
  disabled?: boolean;
}) {
  const options: { value: string; label: string; icon: ReactNode }[] = [
    ...icons,
  ];
  if (value && !icons.some((o) => o.value === value))
    options.push({
      value,
      label: "Current icon",
      icon: <span aria-hidden="true">{value}</span>,
    });
  options.push({ value: "", label: "Automatic", icon: fallback });
  return (
    <Dropdown
      iconOnly
      grid
      label={label}
      value={value}
      onChange={onChange}
      options={options}
      disabled={disabled}
    />
  );
}
export const ListEmojis = createContext<string[]>([]);
const listIcons = [Inbox, Guitar, Heart, Laptop, BriefcaseBusiness];
export function ListIcon({
  index,
  automatic = false,
}: {
  index: number;
  automatic?: boolean;
}) {
  const emoji = useContext(ListEmojis)[index];
  const Icon = listIcons[index] || Hash;
  return emoji && !automatic ? (
    <span className="listEmoji" aria-hidden="true">
      {emoji}
    </span>
  ) : (
    <Icon className={"listColor c" + (index % 5)} />
  );
}
export const listOptions = (names: string[]) =>
  names.map((label, index) => ({
    label,
    value: label,
    icon: <ListIcon index={index} />,
  }));

export function TaskTitle({ item }: { item: Item }) {
  return (
    <>
      {item.kind === "task" && item.data.icon && (
        <i className="taskEmoji" aria-hidden="true">
          {item.data.icon}
        </i>
      )}
      {item.title}
    </>
  );
}
