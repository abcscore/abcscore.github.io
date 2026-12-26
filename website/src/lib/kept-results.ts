/**
 * Keeps the last results of heavy work, e.g. for changing between tabs.
 *
 * @module
 */

/**
 * Lets a function remember its last results.
 *
 * @param compute - the heavy work; the same input has to give the same result
 * @param limit - how many results are kept
 * @returns the function, which does the work only for input it does not know
 */
export function keepingResults<
  Input extends readonly (string | number)[],
  Result,
>(
  compute: (...input: Input) => Result,
  limit: number,
): (...input: Input) => Result {
  const results = new Map<string, Result>();
  return (...input) => {
    const key = JSON.stringify(input);
    const result = results.has(key)
      ? (results.get(key) as Result)
      : compute(...input);
    // Behind all others: the first one is the one not used for longest.
    results.delete(key);
    results.set(key, result);
    const [oldest] = results.keys();
    if (results.size > limit) {
      results.delete(oldest);
    }
    return result;
  };
}
