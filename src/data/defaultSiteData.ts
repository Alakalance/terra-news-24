import { AdsterraAdSlot, SiteDataState } from '../types';

/**
 * Terra News 24 seed data.
 *
 * No demo news and no fake sponsors. Ad slots carry Terra News 24's own
 * Adsterra codes (supplied by the owner 2026-12-13 for
 * terranews24.pages.dev; never Elaka Lens codes). The admin panel can
 * override any slot later.
 */

const adSlot = (
  code: string,
  adsterra_format?: AdsterraAdSlot['adsterra_format']
): AdsterraAdSlot => ({
  enabled: true,
  code,
  ad_provider: 'adsterra',
  google_slot_id: '',
  adsterra_format
});

const bannerCode = (key: string, width: number, height: number): string =>
  `<script>\n  atOptions = {\n    'key' : '${key}',\n    'format' : 'iframe',\n    'height' : ${height},\n    'width' : ${width},\n    'params' : {}\n  };\n</script>\n<script data-cfasync="false" src="https://bicea.org/22/${key}"></script>`;

const BANNER_728 = bannerCode('fa6e00e1571db3ba38c0cfca2cc484ff', 728, 90);
const BANNER_300 = bannerCode('5f2e227a809b859d4597434ea12e3f0d', 300, 250);
const BANNER_160 = bannerCode('fcb3f38833d5c21bca5225c2636ad0c0', 160, 600);
const BANNER_320 = bannerCode('c61da2c25087ad0a7afc867f7158baf0', 320, 50);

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
    popunder: adSlot(
      '<script data-cfasync="false" src="https://afders.org/1/b918512cebaceb93676b331dfb9fe8ff"></script>'
    ),
    social_bar: adSlot(
      '<script data-cfasync="false" src="https://bicea.org/14/f4bade2948cc2ee9364e5aa4cc482e1a"></script>'
    ),
    banner_728: adSlot(BANNER_728, '728x90'),
    featured_bottom: adSlot(BANNER_728, '728x90'),
    sidebar_300: adSlot(BANNER_300, '300x250'),
    sidebar_secondary: adSlot(BANNER_300, '300x250'),
    portal_left_sidebar: adSlot(BANNER_160, '160x600'),
    portal_right_sidebar: adSlot(BANNER_160, '160x600'),
    news_grid_middle: adSlot(BANNER_728, '728x90'),
    in_article: adSlot(BANNER_728, '728x90'),
    article_bottom: adSlot(BANNER_728, '728x90'),
    home_middle: adSlot(BANNER_728, '728x90'),
    local_info_top: adSlot(BANNER_728, '728x90'),
    footer_banner: adSlot(BANNER_728, '728x90'),
    bottom_sticky: adSlot(BANNER_320, '320x50'),
    native_banner: adSlot(
      '<script async fetchpriority="high" data-cfasync="false" src="https://bicea.org/21/553e63b137541e646bba3a39f5df78be"></script>\n<div id="container-553e63b137541e646bba3a39f5df78be"></div>',
      'native'
    ),
    smartlink: {
      enabled: true,
      url: 'https://arwf.org/4/04ccf403b362dcb25bb265477f044aba'
    }
  },
  comments: [],
  n8n_inbox: [],
  ad_proposals: [],
  community_requests: [],
  staff_users: []
};
