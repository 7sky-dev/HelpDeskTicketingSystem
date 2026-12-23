export const STATUSES = ["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"];
export const PRIORITIES = ["LOW", "MEDIUM", "HIGH", "URGENT"];

export function isText(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "";
}
