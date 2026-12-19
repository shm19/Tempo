import type { Item, WorkoutEquipment, WorkoutExercise } from "./model";

export type Equipment = WorkoutEquipment;
export type { WorkoutSet, WorkoutExercise } from "./model";
export type WorkoutMove = Item & {
  kind: "workoutMove";
  data: { equipment: Equipment };
};
export type WorkoutGroup = Item & {
  kind: "workoutGroup";
  data: { moveIds: number[]; weekdays: number[]; repeatFrom: string };
};
export type WorkoutDayData = {
  groupId?: number;
  rest?: true;
  completed: boolean;
  duration?: number;
  exercises: WorkoutExercise[];
};
export type WorkoutDay = Item & { kind: "workoutDay"; data: WorkoutDayData };
export const equipmentLabels: Record<Equipment, string> = {
  dumbbell: "Dumbbells",
  bodyweight: "Bodyweight",
  band: "Resistance band",
};
export const bands = ["Light", "Medium", "Heavy"] as const;
export const isWorkoutMove = (x: Item): x is WorkoutMove =>
  x.kind === "workoutMove";
export const isWorkoutGroup = (x: Item): x is WorkoutGroup =>
  x.kind === "workoutGroup";
export const isWorkoutDay = (x: Item): x is WorkoutDay =>
  x.kind === "workoutDay";

export function exercisesFor(
  group: WorkoutGroup,
  moves: WorkoutMove[],
): WorkoutExercise[] {
  return group.data.moveIds.flatMap((id) => {
    const move = moves.find((x) => x.id === id);
    return move
      ? [
          {
            moveId: id,
            name: move.title,
            equipment: move.data.equipment,
            sets: [],
          },
        ]
      : [];
  });
}
