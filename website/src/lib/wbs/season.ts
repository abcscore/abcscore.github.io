/**
 * The time of the year in which the simulator of the Christmas brass
 * players is offered.
 *
 * @module
 */

/** A day of the year: the month counted from 1 and the day in it. */
type YearDay = { month: number; day: number };

/** The first day of the season: mid November, when the markets open. */
const SEASON_START: YearDay = { month: 11, day: 15 };

/** The last day of the season: Epiphany. */
const SEASON_END: YearDay = { month: 1, day: 6 };

/** What makes one number of month and day: more than any month has days. */
const DAY_SLOTS = 100;

/**
 * Tells whether a day lies in the Christmas season.
 *
 * @param date - the day, read in the time of the user's computer
 * @returns true from the 15th of November to the 6th of January
 */
export function isChristmasSeason(date: Date): boolean {
  const today = ordinal({ month: date.getMonth() + 1, day: date.getDate() });
  // The season runs over the turn of the year.
  return today >= ordinal(SEASON_START) || today <= ordinal(SEASON_END);
}

/**
 * Makes one number of a day of the year, to compare days with.
 *
 * @param yearDay - month and day
 * @returns e.g. 1115 for the 15th of November
 */
function ordinal(yearDay: YearDay): number {
  return yearDay.month * DAY_SLOTS + yearDay.day;
}
