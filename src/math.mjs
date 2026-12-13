export const add = (a, b) => a + b;

export const rangeSum = (lo, hi) => {
  if (lo > hi) return 0;
  let total = 0;
  for (let i = lo; i <= hi; i++) total += i;
  return total;
};
