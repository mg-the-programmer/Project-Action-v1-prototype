import type { Item, Workspace } from "./model";
import { InputError } from "./service";

export function directionFields(item: Item, patch: Partial<Item>, state: Workspace) {
  if (item.kind === "goal") item.directionType ||= "goal";
  else delete item.directionType;
  if (item.kind === "belief") item.personaType ||= "belief";
  else delete item.personaType;
  if (patch.directionType !== undefined) {
    if (item.kind !== "goal" || !["mission", "goal", "strategy", "challenge", "narrative"].includes(patch.directionType))
      throw new InputError("Choose a Direction record type.");
    item.directionType = patch.directionType;
  }
  if (patch.personaType !== undefined) {
    if (item.kind !== "belief" || !["belief", "value", "framework"].includes(patch.personaType))
      throw new InputError("Choose a Persona statement type.");
    item.personaType = patch.personaType;
  }
  for (const key of ["finishCriteria", "theme"] as const)
    if (patch[key] !== undefined) {
      if (typeof patch[key] !== "string" || patch[key]!.length > 20000)
        throw new InputError("Direction finish criteria and Persona themes must be text.");
      item[key] = patch[key]!.trim();
    }
  for (const key of ["goalIds", "directionIds"] as const)
    if (patch[key] !== undefined) {
      if (!Array.isArray(patch[key]) || patch[key]!.some(targetId =>
        typeof targetId !== "string" || targetId === item.id || !state.items.some(target =>
          target.id === targetId && target.kind === "goal" && target.status === "confirmed" && !target.hidden &&
          (key !== "goalIds" || (target.directionType || "goal") === "goal"))))
        throw new InputError(key === "goalIds" ? "Choose confirmed Direction goals." : "Choose confirmed Direction records.");
      item[key] = [...new Set(patch[key])];
    }
}
