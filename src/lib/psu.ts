const BASE_WATTS_WITHOUT_GPU = 60
const HEADROOM_FACTOR = 1.35

export const PSU_TIERS = [450, 550, 650, 750, 850, 1000]

export function estimatePsuW(
  cpuMaxWatts: number,
  gpu: { watts: number; recommendedPsuW?: number } | null,
): { required: number; recommended: number } {
  const total = (cpuMaxWatts || 65) + (gpu?.watts ?? 0) + BASE_WATTS_WITHOUT_GPU
  const required = Math.max(total * HEADROOM_FACTOR, gpu?.recommendedPsuW ?? 0)
  return { required, recommended: pickPsu(required, PSU_TIERS) }
}

export function pickPsu(required: number, tiers: number[] = PSU_TIERS): number {
  for (const t of tiers) if (required <= t) return t
  return tiers[tiers.length - 1]
}
