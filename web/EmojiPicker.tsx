import type { Item } from "./model";
import { createContext, useContext, type ReactNode } from "react";
import {
  Inbox,
  Guitar,
  Heart,
  Laptop,
  ShoppingBag,
  BriefcaseBusiness,
  Hash,
  SmilePlus,
} from "lucide-react";
import { Dropdown } from "./Dropdown";

export function EmojiGlyph({ value }: { value: string }) {
  return (
    <span className="emojiGlyph" aria-hidden="true">
      {value}
    </span>
  );
}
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
    ["🫖", "Tea"],
    ["☕", "Coffee"],
    ["🥛", "Milk"],
    ["🥗", "Salad"],
    ["🥣", "Breakfast bowl"],
    ["🍲", "Meal prep"],
    ["🥕", "Vegetables"],
    ["🍋", "Lemon"],
    ["🥜", "Nuts"],
    ["🥤", "Protein shake"],
    ["🍞", "Bread"],
    ["🧺", "Laundry"],
    ["🪥", "Brush teeth"],
    ["🧴", "Skincare"],
    ["🧹", "Tidy up"],
    ["🫧", "Clean"],
    ["🪴", "Water plants"],
    ["🌿", "Herbs"],
    ["🍂", "Autumn"],
    ["🌻", "Sunflower"],
    ["🌤️", "Go outside"],
    ["🥾", "Hike"],
    ["🚲", "Cycling"],
    ["🏊", "Swimming"],
    ["🧗", "Climbing"],
    ["🛌", "Bedtime"],
    ["⏳", "Focus"],
    ["🕯️", "Wind down"],
    ["📚", "Study books"],
    ["📝", "Write notes"],
    ["🎨", "Drawing"],
    ["🧵", "Sewing"],
    ["🎹", "Piano"],
    ["🎙️", "Record audio"],
    ["📷", "Photography"],
    ["🧩", "Puzzle"],
    ["♟️", "Chess"],
    ["🐾", "Pet care"],
    ["💬", "Check in"],
    ["🫶", "Gratitude"],
    ["🦷", "Floss"],
    ["📵", "Screen break"],
  ].map(([value, label]) => ({
    value,
    label,
    icon: <EmojiGlyph value={value} />,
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
      icon: <EmojiGlyph value={value} />,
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
export const ListEmojis = createContext<{ emoji: string; slot: number }[]>([]);
const listIcons = [
  Inbox,
  Guitar,
  Heart,
  Laptop,
  BriefcaseBusiness,
  ShoppingBag,
];
export function ListIcon({
  index,
  automatic = false,
}: {
  index: number;
  automatic?: boolean;
}) {
  const { emoji, slot } = useContext(ListEmojis)[index] ?? {
    emoji: "",
    slot: index,
  };
  const Icon = listIcons[slot] || Hash;
  return emoji && !automatic ? (
    <span className="listEmoji" aria-hidden="true">
      {emoji}
    </span>
  ) : (
    <Icon className={"listColor c" + (slot % 5)} />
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
