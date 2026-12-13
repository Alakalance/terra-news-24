import { Language } from '../types';

/**
 * Terra News 24 is English-only. The translation helper API is kept from
 * the Elaka Lens codebase (t(), translateCategory(), ...) so components do
 * not need rewiring, but every string resolves to English regardless of
 * the lang argument, and the only categories are the five Terra sections.
 */

export const TERRA_CATEGORIES = ['World', 'AI', 'Technology', 'Gaming', 'US News'] as const;

export const TRANSLATIONS = {
  site_title: { bn: 'Terra News 24', en: 'Terra News 24' },
  site_tagline: {
    bn: 'World • AI • Technology • Gaming',
    en: 'World • AI • Technology • Gaming'
  },
  top_bar: {
    live: { bn: 'LIVE', en: 'LIVE' },
    contact_us: { bn: 'Contact', en: 'Contact' },
    advertise: { bn: 'Advertise', en: 'Advertise' }
  },
  header: {
    search_placeholder: {
      bn: 'Search world, AI, technology and gaming news...',
      en: 'Search world, AI, technology and gaming news...'
    }
  },
  categories: {
    all: { bn: 'All', en: 'All' },
    world: { bn: 'World', en: 'World' },
    ai: { bn: 'AI', en: 'AI' },
    technology: { bn: 'Technology', en: 'Technology' },
    gaming: { bn: 'Gaming', en: 'Gaming' },
    us_news: { bn: 'US News', en: 'US News' }
  },
  sections: {
    breaking_news: { bn: 'BREAKING NEWS', en: 'BREAKING NEWS' },
    featured_news: { bn: 'Top Headlines', en: 'Top Headlines' },
    latest_news: { bn: 'Latest Updates', en: 'Latest Updates' },
    popular_news: { bn: 'Most Read', en: 'Most Read' },
    sample_notice: { bn: 'Demo / Sample Content', en: 'Demo / Sample Content' }
  },
  article: {
    author: { bn: 'Reporter', en: 'Reporter' },
    source: { bn: 'Original Source', en: 'Original Source' },
    reading_time: { bn: 'min read', en: 'min read' },
    views: { bn: 'views', en: 'views' },
    published_on: { bn: 'Published', en: 'Published' },
    share: { bn: 'Share', en: 'Share' },
    copy_link: { bn: 'Copy Link', en: 'Copy Link' },
    link_copied: { bn: 'Link copied to clipboard!', en: 'Link copied to clipboard!' },
    comments_title: { bn: 'Comments & Feedback', en: 'Comments & Feedback' },
    no_comments: {
      bn: 'No comments yet. Be the first to share your thoughts.',
      en: 'No comments yet. Be the first to share your thoughts.'
    },
    leave_comment: { bn: 'Write a comment', en: 'Write a comment' },
    name_placeholder: { bn: 'Your Name', en: 'Your Name' },
    comment_placeholder: {
      bn: 'Write a constructive comment...',
      en: 'Write a constructive comment...'
    },
    submit_comment: { bn: 'Submit Comment', en: 'Submit Comment' },
    comment_pending_note: {
      bn: 'Your comment will appear after editorial moderation.',
      en: 'Your comment will appear after editorial moderation.'
    },
    related_news: { bn: 'Related Stories', en: 'Related Stories' },
    back_to_home: { bn: 'Back to Home', en: 'Back to Home' }
  },
  footer: {
    about_title: { bn: 'About Terra News 24', en: 'About Terra News 24' },
    about_text: {
      bn: 'Terra News 24 is an English-language international news portal covering world affairs, artificial intelligence, technology, gaming and the biggest viral stories from the United States — updated around the clock.',
      en: 'Terra News 24 is an English-language international news portal covering world affairs, artificial intelligence, technology, gaming and the biggest viral stories from the United States — updated around the clock.'
    },
    quick_links: { bn: 'Quick Links', en: 'Quick Links' },
    pages: {
      about: { bn: 'About Us', en: 'About Us' },
      contact: { bn: 'Contact & Feedback', en: 'Contact & Feedback' },
      advertise: { bn: 'Advertise with Us', en: 'Advertise with Us' },
      privacy: { bn: 'Privacy Policy', en: 'Privacy Policy' },
      terms: { bn: 'Terms & Conditions', en: 'Terms & Conditions' },
      disclaimer: { bn: 'Disclaimer', en: 'Disclaimer' },
      editorial: { bn: 'Editorial Policy', en: 'Editorial Policy' }
    },
    copyright: {
      bn: '© 2026 Terra News 24. All Rights Reserved.',
      en: '© 2026 Terra News 24. All Rights Reserved.'
    },
    rights_reserved: { bn: 'All rights reserved.', en: 'All rights reserved.' }
  }
};

export const CATEGORY_MAP: Record<string, { bn: string; en: string }> = {
  all: { bn: 'All', en: 'All' },
  World: { bn: 'World', en: 'World' },
  AI: { bn: 'AI', en: 'AI' },
  Technology: { bn: 'Technology', en: 'Technology' },
  Gaming: { bn: 'Gaming', en: 'Gaming' },
  'US News': { bn: 'US News', en: 'US News' }
};

export function translateCategory(cat: string, _lang?: Language): string {
  if (!cat) return '';
  const normalized = cat.normalize('NFC');
  const entry =
    CATEGORY_MAP[cat] ||
    Object.entries(CATEGORY_MAP).find(([key]) => key.normalize('NFC') === normalized)?.[1];
  return entry ? entry.en : cat;
}

export function translateAreaName(name: string | undefined, _lang?: Language): string {
  return name || '';
}

/**
 * Terra stories carry a free-text place (country / city) in the legacy
 * location.district field. Show it as-is; fall back to the country.
 */
export function formatBilingualLocation(
  loc: { country?: string; division?: string; district?: string; upazila?: string; union?: string },
  _lang?: Language
): string {
  if (!loc) return '';
  const parts = [loc.district, loc.country].filter(
    (p): p is string => Boolean(p && p.trim())
  );
  return [...new Set(parts)].join(', ');
}

export function t(keyPath: string, _lang?: Language): string {
  const parts = keyPath.split('.');
  let current: any = TRANSLATIONS;
  for (const part of parts) {
    if (current && current[part] !== undefined) {
      current = current[part];
    } else {
      return keyPath;
    }
  }
  if (current && typeof current === 'object') {
    return current['en'] || keyPath;
  }
  return String(current || keyPath);
}
