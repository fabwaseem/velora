import { buildDistribution, nextAggregate } from './review-aggregate.js';

describe('nextAggregate', () => {
  it('first review sets the average to the rating', () => {
    expect(nextAggregate(0, 0, 5)).toEqual({ ratingAvg: 5, ratingCount: 1 });
  });

  it('folds a new rating into the running average', () => {
    // (4 * 1 + 5) / 2 = 4.5
    expect(nextAggregate(4, 1, 5)).toEqual({ ratingAvg: 4.5, ratingCount: 2 });
    // (4.5 * 2 + 3) / 3 = 4
    expect(nextAggregate(4.5, 2, 3)).toEqual({ ratingAvg: 4, ratingCount: 3 });
  });

  it('matches the naive mean over a sequence of ratings', () => {
    const ratings = [5, 3, 4, 5, 1, 4];
    let avg = 0;
    let count = 0;
    for (const r of ratings) {
      ({ ratingAvg: avg, ratingCount: count } = nextAggregate(avg, count, r));
    }
    const mean = ratings.reduce((a, b) => a + b, 0) / ratings.length;
    expect(count).toBe(ratings.length);
    expect(avg).toBeCloseTo(mean, 10);
  });

  it('handles large counts without drift beyond float tolerance', () => {
    const next = nextAggregate(4.9, 312, 5);
    expect(next.ratingCount).toBe(313);
    expect(next.ratingAvg).toBeCloseTo((4.9 * 312 + 5) / 313, 10);
  });
});

describe('buildDistribution', () => {
  it('fills all buckets 1..5 with zeros by default', () => {
    expect(buildDistribution([])).toEqual({ 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 });
  });

  it('places counts in the right buckets', () => {
    expect(
      buildDistribution([
        { rating: 5, count: 10 },
        { rating: 1, count: 2 },
      ]),
    ).toEqual({ 1: 2, 2: 0, 3: 0, 4: 0, 5: 10 });
  });
});
