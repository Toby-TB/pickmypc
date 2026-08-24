import laptopsData from './laptops.json'
import desktopsData from './desktops.json'
import componentsData from './components.json'
import type { Catalog, Product } from '../types'

export const products = [...laptopsData, ...desktopsData] as unknown as Product[]
export const catalog = componentsData as unknown as Catalog
