type RouteCandidate = {
  country: string;
  operator: string;
  cost: number;
  count: number;
  rate: number;
};

export function flattenDiscordRoutes(prices: any): RouteCandidate[] {
  const out: RouteCandidate[] = [];

  for (const [country, countryObj] of Object.entries(prices ?? {})) {
    const productObj = (countryObj as any)?.discord ?? (countryObj as any)?.Discord ?? null;
    if (!productObj || typeof productObj !== "object") continue;

    for (const [operator, v] of Object.entries(productObj)) {
      const cost = Number((v as any)?.cost ?? NaN);
      const count = Number((v as any)?.count ?? 0);
      const rate = Number((v as any)?.rate ?? 0);

      if (!Number.isFinite(cost)) continue;
      out.push({
        country,
        operator,
        cost,
        count,
        rate: Number.isFinite(rate) ? rate : 0,
      });
    }
  }

  return out;
}

export function pickBestRoute(all: RouteCandidate[], maxCost = 3, minRate = 60): RouteCandidate | null {
  const filtered = all
    .filter(r => r.count > 0)
    .filter(r => r.cost <= maxCost)
    .filter(r => r.rate >= minRate);

  filtered.sort((a, b) => {
    if (b.rate !== a.rate) return b.rate - a.rate; // rate desc
    if (a.cost !== b.cost) return a.cost - b.cost; // cost asc
    return b.count - a.count; // count desc
  });

  return filtered[0] ?? null;
}
