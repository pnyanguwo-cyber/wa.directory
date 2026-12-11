export interface Business {
  id: string;
  name: string;
  slug: string;
  bio: string;
  category: string[];
  location: string;
  country_code?: string;
  city: string;
  area: string;
  areas?: string[];
  phone: string;
  phone_type?: 'whatsapp' | 'voice';
  voice_phone?: string | null;
  is_seed?: boolean;
  requested_category?: string | null;
  whatsapp_username?: string;
  whatsapp_link?: string;
  verified: boolean;
  rating: number;
  review_count: number;
  catalog_link?: string;
  logo_url: string;
  price_range: string;
  website?: string;
  address?: string;
  email?: string | null;
  short_url?: string | null;
  website_short_url?: string | null;
  short_name?: string | null;
  lat?: number | null;
  lng?: number | null;
  address_verified?: boolean;
  show_location?: boolean;
  is_remote?: boolean;
  featured_eligible?: boolean;
  created_at: string;
  edit_token?: string;
  business_id?: string;
  username?: string;
  payment_status?: 'unpaid' | 'pending' | 'active' | 'expired';
  listing_activated_at?: string;
  org_id?: string | null;
  is_hq?: boolean;
  branch_label?: string | null;
  generate_site?: boolean;
  site_hero?: string;
  site_services?: string;
  site_contact_email?: string;
  site_theme?: {
    header?: string;
    hero?: string;
    shop?: string;
    contact?: string;
    accent?: string;
    design?: SiteDesignKey;
    font?: SiteFontKey;
    overlay?: string;
    headerStyle?: string;
  } | null;
  site_socials?: {
    twitter?: string;
    instagram?: string;
    facebook?: string;
    linkedin?: string;
    tiktok?: string;
    youtube?: string;
  } | null;
  site_content?: SiteContentBlocks | null;
  site_cover_luminance?: number | null;
  products?: BusinessItem[];
  productCount?: number;
}

// FAQ / hours / gallery blocks owned via the portal Site editor.
export interface SiteFaqEntry {
  q: string;
  a: string;
}

export interface SiteHoursEntry {
  day: string;
  open: string;
  close: string;
}

// Choosable auto-website templates + font pairings (lib/site-design.ts, registry/websites.ts).
export type SiteDesignKey = 'classic' | 'maison' | 'bolt' | 'craft' | 'glass' | 'atlas' | 'monolith' | 'market' | 'smooth' | 'academy' | 'campus'
export type SiteFontKey = 'modern' | 'editorial' | 'grotesk' | 'warm' | 'sans' | 'serif' | 'mono'
export type SectionTextStyleKey = 'outline' | 'color' | 'size' | 'font'

// One uploaded visual per site section. `hero` overrides the gallery cover;
// empty/missing keys fall back to the automatic image for that section.
export interface SiteVisuals {
  hero?: string;
  services?: string;
  contact?: string;
}

// Per-section visibility for the auto-website. Missing keys mean "visible",
// so existing sites keep every section until an owner hides one.
export interface SiteSectionVisibility {
  hero?: boolean;
  stats?: boolean;
  services?: boolean;
  shop?: boolean;
  gallery?: boolean;
  reviews?: boolean;
  faq?: boolean;
  hours?: boolean;
  contact?: boolean;
  footer?: boolean;
}

// Per-section text styling. Empty string = use theme default.
export type SectionTextStylePartial = {
  [K in SectionTextStyleKey]?: string;
} & {
  // Hide this text group on the live site while keeping its section background.
  hidden?: boolean;
};

// The editable text groups on the public site. One style object per group.
export type SiteTextStyleSection =
  | 'hero'
  | 'tagline'
  | 'services'
  | 'contact'
  | 'faq'
  | 'hours';

export type SiteTextStyleMap = Partial<Record<SiteTextStyleSection, SectionTextStylePartial>>;

export interface SiteContentBlocks {
  // Short punchy line used in the hero under the headline.
  tagline?: string;
  faq?: SiteFaqEntry[];
  hours?: SiteHoursEntry[];
  // Hosted image URLs (https only, validated on write).
  gallery?: string[];
  visuals?: SiteVisuals;
  // Turn individual sections off entirely from the portal / admin editor.
  sections?: SiteSectionVisibility;
  // Per-section text styling. Empty string = use theme default.
  textStyle?: SiteTextStyleMap;
}

export interface SiteTextStyle {
  color?: string;
  outline?: string;
  size?: string;
  style?: string;
  font?: SiteFontKey;
}

export interface SiteHeroName {
  keep?: boolean;
}

export interface SiteServicesCard {
  id: string;
  title: string;
  description: string;
  price: string;
}

export interface SiteContent extends SiteContentBlocks {}

export interface BusinessItem {
  id: string;
  business_id: string;
  name: string;
  slug: string;
  price: number;
  image_url?: string;
  image_luminance?: number | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  business?: { name: string; slug: string; city?: string } | null;
  description?: string;
  category?: string;
  subcategory?: string;
  brand?: string;
  item_condition?: string;
  currency_code?: string;
  price_type?: 'fixed' | 'on_request';
  availability_status?: 'in_stock' | 'available_on_order' | 'out_of_stock' | 'availability_unknown';
  stock_quantity?: number | null;
  status?: 'draft' | 'active' | 'inactive' | 'archived';
  ai_generated?: boolean;
  published_at?: string | null;
  businesses?: Business | null;
}

export interface Organization {
  id: string;
  name: string;
  slug: string | null;
  bio: string;
  logo_url: string;
  verified: boolean;
  created_at: string;
  default_logo_url?: string;
  default_categories?: string[];
  bio_template?: string;
}

export type PlanType = '1m' | '6m' | '12m';

export const PLAN_CONFIG: Record<PlanType, { label: string; months: number; days: number; price: number; perMonth: number }> = {
  '1m': { label: '1 Month', months: 1, days: 30, price: 2.0, perMonth: 2.0 },
  '6m': { label: '6 Months', months: 6, days: 180, price: 10.0, perMonth: 1.67 },
  '12m': { label: '12 Months', months: 12, days: 360, price: 20.0, perMonth: 1.67 },
}

export const PERSONAL_PLAN_CONFIG: Record<PlanType, { label: string; months: number; days: number; price: number; perMonth: number }> = {
  '1m': { label: '1 Month', months: 1, days: 30, price: 1.0, perMonth: 1.0 },
  '6m': { label: '6 Months', months: 6, days: 180, price: 5.0, perMonth: 0.83 },
  '12m': { label: '12 Months', months: 12, days: 360, price: 10.0, perMonth: 0.83 },
}

export const PRO_ASSISTANCE_PRICE = 2.0;

// === Authoritative trial configuration ===
export const TRIAL_DAYS = 90;
export const TRIAL_PLAN_LABEL = 'Free Listing';
export const TRIAL_PRICE = 0;

export type TrialStatus = 'none' | 'requested' | 'active' | 'expiring' | 'expired' | 'converted';

/** Format a USD amount the way every surface (bot, portal, admin) shows it. */
export function formatUsd(amount: number): string {
  return `$${Number(amount).toFixed(2)}`
}

/** Human label + price for a business plan, derived from PLAN_CONFIG only. */
export function businessPlanLabel(plan: PlanType): string {
  const p = PLAN_CONFIG[plan];
  return `${p.label} — USD ${formatUsd(p.price)}`;
}

/** Human label + price for a personal-contact plan. */
export function personalPlanLabel(plan: PlanType): string {
  const p = PERSONAL_PLAN_CONFIG[plan];
  return `${p.label} — USD ${formatUsd(p.price)}`;
}

// IT Support Packages (Concierge add-on)
export type SupportTier = 'bronze' | 'silver' | 'gold';

export const SUPPORT_TIERS: Record<SupportTier, { label: string; price: number; features: string[] }> = {
  bronze: {
    label: 'Bronze',
    price: 10.0,
    features: [
      'Monthly 15-min WhatsApp check-in',
      'Profile & SEO review (quarterly)',
      'Priority email support (48h response)',
      'Auto-website content audit (quarterly)',
    ],
  },
  silver: {
    label: 'Silver',
    price: 25.0,
    features: [
      'Everything in Bronze, plus:',
      'Bi-weekly 20-min strategy call (WhatsApp/voice)',
      'WhatsApp Business catalog optimization (monthly)',
      'Competitor benchmark report (quarterly)',
      'WhatsApp template message setup & approval help',
      'Priority support (24h response)',
    ],
  },
  gold: {
    label: 'Gold',
    price: 50.0,
    features: [
      'Everything in Silver, plus:',
      'Weekly 30-min dedicated concierge session',
      'Full WhatsApp Business API configuration & maintenance',
      'Custom automation flows (catalog sync, auto-replies, labels)',
      'Monthly growth report with actionable insights',
      'Direct line to account manager (WhatsApp + email)',
      'Quarterly on-site/virtual business review',
      'Custom integration assistance (CRM, POS, etc.)',
    ],
  },
}
