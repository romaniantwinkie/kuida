/** $18, $20.50 */
export const money = (n: number) => (Number.isInteger(Number(n)) ? `$${Number(n)}` : `$${Number(n).toFixed(2)}`);

/** $18–$20.50, or one figure when min and max match. */
export const payRange = (min: number, max: number) => (Number(max) > Number(min) ? `${money(min)}–${money(max)}` : money(min));
