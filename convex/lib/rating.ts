// Rating-driven order for the directory. A plain average would let a single
// 5-star review beat a place with dozens of 4.8 reviews, so each average is
// pulled toward a neutral prior until it has enough reviews (Bayesian average).
const PRIOR_MEAN = 3.5;
const PRIOR_WEIGHT = 3;

export function ratingScore(avg: number, count: number) {
  if (count <= 0) return 0;
  return (avg * count + PRIOR_MEAN * PRIOR_WEIGHT) / (count + PRIOR_WEIGHT);
}
