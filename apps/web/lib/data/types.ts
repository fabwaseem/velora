export type CategorySlug = "women" | "men" | "accessories" | "footwear";
export type BadgeKind = "new" | "bestseller" | "limited" | "back-in-stock";
export interface ProductImage { src: string; alt: string }
export interface ProductColor { name: string; hex: string }
export interface ProductVariantStock { size: string; colorName: string; stock: number }
export interface Product { id: string; slug: string; name: string; brandLine: string; price: number; compareAtPrice?: number; colors: ProductColor[]; sizes: string[]; category: CategorySlug; collectionSlugs: string[]; rating: number; reviewCount: number; soldCount: number; badges: BadgeKind[]; inStock: boolean; isNew?: boolean; createdAt: string; description: string; details: string[]; fabric?: string; images: ProductImage[]; /** Per-variant stock from the API product detail; absent in mock mode and on list payloads. */ variants?: ProductVariantStock[] }
export interface Category { slug: CategorySlug; name: string; tagline: string; description: string; editorial: string; image: string }
export interface Collection { slug: string; name: string; tagline: string; description: string; season: string; image: string }
export interface Review { id: string; productSlug: string; author: string; rating: number; date: string; title: string; body: string; helpful: number; verified: boolean }
export interface Testimonial { id: string; quote: string; author: string; role: string; rating: number }
export interface Faq { q: string; a: string }
export interface PromoCode { code: string; percentOff: number; minSubtotal: number; description: string }
export type OrderStatus = "placed" | "packed" | "shipped" | "out-for-delivery" | "delivered" | "cancelled";
export interface OrderItem { slug: string; name: string; image: string; size: string; color: string; qty: number; price: number }
export interface Address { id: string; label: string; fullName: string; line1: string; line2?: string; city: string; state: string; zip: string; country: string; phone: string; isDefault?: boolean }
export interface Order { id: string; email: string; date: string; status: OrderStatus; items: OrderItem[]; subtotal: number; discount: number; shipping: number; tax: number; total: number; address: Address; promoCode?: string; carrier: string; trackingNo: string }
export interface MockUser { name: string; email: string; memberSince: string; tier: string }
