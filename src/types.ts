export type Currency = 'CNY' | 'HKD' | 'USD'
export type Region = 'CN' | 'HK' | 'US'
export type PriceType = 'daily' | 'promo' | 'subsidy'

export interface PriceEntry {
  channel: string
  region: Region
  price: number
  currency: Currency
  priceType: PriceType
  url?: string
  note?: string
  updatedAt: string
}

export interface Product {
  id: string
  type: 'laptop' | 'aio' | 'prebuilt' | 'minipc'
  brand: string
  model: string
  cpu: { name: string; tier: number; cores: number }
  gpu: { name: string; tier: number; vram: number; integrated: boolean }
  ramGB: number
  storageGB: number
  screen?: { size: number; resolution: string; refreshHz: number; panelType: string }
  weightKg?: number
  batteryWh?: number
  highlights?: string[]
  prices: PriceEntry[]
}

export type ComponentCategory =
  | 'cpu'
  | 'gpu'
  | 'motherboard'
  | 'ram'
  | 'ssd'
  | 'psu'
  | 'cooler'
  | 'case'
  | 'fan'

export type Socket = 'LGA1700' | 'LGA1851' | 'AM5'
export type FormFactor = 'ITX' | 'mATX' | 'ATX'

export interface Component {
  id: string
  category: ComponentCategory
  brand: string
  model: string
  prices: PriceEntry[]
  socket?: Socket
  cores?: number
  threads?: number
  baseWatts?: number
  maxWatts?: number
  igpu?: boolean
  cpuTier?: number
  gpuTier?: number
  vramGB?: number
  gpuWatts?: number
  recommendedPsuW?: number
  gpuLengthMm?: number
  chipset?: string
  formFactor?: FormFactor
  ddrGen?: 4 | 5
  memSlots?: number
  maxMemGB?: number
  m2Slots?: number
  capacityGB?: number
  speedMTs?: number
  modules?: number
  wattage?: number
  psuRating?: string
  coolerType?: '风冷' | '240水冷' | '360水冷'
  tdpCapacity?: number
  heightMm?: number
  radiatorMm?: number
  supportedFormFactors?: FormFactor[]
  coolerMaxHeightMm?: number
  gpuMaxLengthMm?: number
  radiatorSupport?: number[]
  packSize?: number
  argb?: boolean
}

export interface Catalog {
  cpus: Component[]
  gpus: Component[]
  motherboards: Component[]
  rams: Component[]
  ssds: Component[]
  psus: Component[]
  coolers: Component[]
  cases: Component[]
  fans: Component[]
}

export type BuildSpec = {
  cpuId: string
  motherboardId: string
  ramId: string
  gpuId: string | null
  ssdId: string
  psuId: string
  coolerId: string
  caseId: string
  fanIds: string[]
}

export type Usage =
  | 'office'
  | 'study'
  | 'home-theater'
  | 'esports'
  | 'aaa-gaming'
  | 'creation'
  | 'dev'
  | 'ai'

export type Portability = 'must' | 'sometimes' | 'fixed'

export interface NeedsProfile {
  usages: Usage[]
  budgetMin: number
  budgetMax: number
  currency: Currency
  portability: Portability
  screenPref?: 'small' | 'medium' | 'large'
  brandPref?: string[]
  brandsAvoid?: string[]
  upgradeIntent: boolean
  diyInterest: 'yes' | 'maybe' | 'no'
}

export interface CompatIssue {
  level: 'error' | 'warn'
  part: string
  message: string
}

export interface BestPrice {
  price: number
  currency: Currency
  region: Region
  channel: string
  priceType: PriceType
  updatedAt: string
}

export interface Recommendation {
  product: Product
  score: number
  reasons: string[]
  bestPrice: BestPrice | null
  relaxed?: boolean
}

export interface PlanItem {
  name: string
  detail: string
  category: string
  channel: string
  region: Region
  priceNative: number
  currency: Currency
  qty: number
  url?: string
  updatedAt?: string
}

export interface Plan {
  title: string
  items: PlanItem[]
  createdAt: string
  profileSummary: string
}
