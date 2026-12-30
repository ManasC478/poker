import { BuilderFn } from "@/lib/types";

export const sessionLockedBuilder: BuilderFn<boolean> = (query, value) => query.eq('locked', value);

/** Sessions whose `date` falls in the given calendar year. */
export const sessionYearBuilder: BuilderFn<number> = (query, year) =>
  query.gte('date', `${year}-01-01`).lt('date', `${year + 1}-01-01`);
