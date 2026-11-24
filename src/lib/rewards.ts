// Single source of truth for Post & Earn rewards, campaign copy and post-link rules.
// Platform keys match the values stored in `user_posts.social_platform`.

export type PlatformKey = 'facebook' | 'instagram' | 'twitter';
export type RewardType = 'airtime' | 'data';

interface PlatformConfig {
  label: string;
  /** Airtime reward in naira. Also the value recorded as `earnings` when a post is approved. */
  airtime: number;
  /** Data reward in megabytes. */
  dataMB: number;
  /** Hostnames a submitted post link must belong to. */
  domains: string[];
}

export const PLATFORMS: Record<PlatformKey, PlatformConfig> = {
  facebook: { label: 'Facebook', airtime: 200, dataMB: 200, domains: ['facebook.com', 'fb.com', 'fb.watch'] },
  instagram: { label: 'Instagram', airtime: 500, dataMB: 500, domains: ['instagram.com', 'instagr.am'] },
  twitter: { label: 'X (Twitter)', airtime: 700, dataMB: 700, domains: ['x.com', 'twitter.com', 't.co'] },
};

export const PLATFORM_KEYS = Object.keys(PLATFORMS) as PlatformKey[];

export const isPlatformKey = (value: string): value is PlatformKey => value in PLATFORMS;

export const platformLabel = (platform: string): string =>
  isPlatformKey(platform) ? PLATFORMS[platform].label : platform;

/** Naira value recorded when a post on this platform is approved. */
export const rewardAmount = (platform: string): number =>
  isPlatformKey(platform) ? PLATFORMS[platform].airtime : 0;

export const airtimeLabel = (platform: string): string => `₦${rewardAmount(platform)}`;

export const dataLabel = (platform: string): string =>
  isPlatformKey(platform) ? `${PLATFORMS[platform].dataMB} MB` : '';

export const rewardLabel = (platform: string, type: RewardType | string): string =>
  type === 'data' ? `${dataLabel(platform)} data` : `${airtimeLabel(platform)} airtime`;

/** True when `url` is an http(s) link on one of the platform's domains. */
export const isValidPostUrl = (url: string, platform: string): boolean => {
  if (!isPlatformKey(platform)) return false;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    return PLATFORMS[platform].domains.some((d) => host === d || host.endsWith(`.${d}`));
  } catch {
    return false;
  }
};

export const CAMPAIGN_HASHTAGS = ['#MABauchi2027', '#BauchiForMA', '#Bauchi2027'];

export const CAMPAIGN_TEXT = 'Bauchi for M.A.! Supporting Barr. Mohammed Abdullahi Abubakar, SAN, for Governor of Bauchi State, 2027.';
