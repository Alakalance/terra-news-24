import { AdsterraAdSlot, SiteDataState } from '../types';

/**
 * Terra News 24 seed data.
 *
 * Deliberately empty: no demo news, no fake sponsors and NO ad-network
 * codes. Ad slots exist (structure only, all disabled with empty code)
 * so the owner can paste Terra News 24's own Adsterra codes in the admin
 * panel after the new site is approved. Never copy Elaka Lens ad codes
 * into this portal.
 */

const emptySlot = (
  adsterra_format?: AdsterraAdSlot['adsterra_format']
): AdsterraAdSlot => ({
  enabled: false,
  code: '',
  ad_provider: 'adsterra',
  google_slot_id: '',
  adsterra_format
});

export const INITIAL_SITE_DATA: SiteDataState = {
  settings: {
    name_bn: 'Terra News 24',
    name_en: 'Terra News 24',
    site_name_bn: 'Terra News 24',
    site_name_en: 'Terra News 24',
    tagline_bn: 'World • AI • Technology • Gaming',
    tagline_en: 'World • AI • Technology • Gaming',
    contact_email: 'editor@terranews24.pages.dev',
    contact_phone: '',
    office_address_bn: '',
    office_address_en: '',
    address: '',
    social: {
      facebook: '',
      twitter: '',
      youtube: '',
      whatsapp: '',
      telegram: ''
    },
    seo: {
      meta_title: 'Terra News 24 — World • AI • Technology • Gaming',
      meta_description:
        'Terra News 24 is an English-language international news portal covering world affairs, artificial intelligence, technology, gaming and the biggest viral US stories — updated around the clock.',
      keywords:
        'world news, international news, AI news, technology news, gaming news, US news, breaking news, Terra News 24',
      canonical_url: 'https://terranews24.pages.dev/'
    },
    breaking_ticker_active: true,
    customRoles: [],
    staffActivity: {}
  },
  // No seed/demo news: the portal renders gracefully with zero stories
  // until the first real articles are published from the admin panel.
  posts: [],
  news_posts: [],
  local_info: [],
  businesses: [],
  ads: {
    google_adsense: {
      enabled: false,
      client_id: '',
      auto_ads: false,
      test_mode: true
    },
    popunder: emptySlot(),
    social_bar: emptySlot(),
    banner_728: emptySlot('728x90'),
    featured_bottom: emptySlot('728x90'),
    sidebar_300: emptySlot('300x250'),
    sidebar_secondary: emptySlot('300x250'),
    portal_left_sidebar: emptySlot('160x600'),
    portal_right_sidebar: emptySlot('160x600'),
    news_grid_middle: emptySlot('728x90'),
    in_article: emptySlot('728x90'),
    article_bottom: emptySlot('728x90'),
    home_middle: emptySlot('728x90'),
    local_info_top: emptySlot('728x90'),
    footer_banner: emptySlot('728x90'),
    bottom_sticky: emptySlot('320x50'),
    native_banner: emptySlot('native'),
    smartlink: {
      enabled: false,
      url: ''
    }
  },
  comments: [],
  n8n_inbox: [],
  ad_proposals: [],
  community_requests: [],
  staff_users: []
};
