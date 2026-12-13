import JSZip from 'jszip';
import { SiteDataState, NewsPost, LocalInfoItem } from '../types';

export async function exportNetlifyZip(siteData: SiteDataState): Promise<Blob> {
  const zip = new JSZip();

  // 1. data/site-data.json
  const jsonData = JSON.stringify(siteData, null, 2);
  zip.file('data/site-data.json', jsonData);

  // 2. assets/
  // Fetch local svg assets or embed directly
  const logoSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 520 110" fill="none">
  <defs>
    <linearGradient id="lensGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0284C7"/><stop offset="100%" stop-color="#0F172A"/></linearGradient>
    <linearGradient id="pinGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#10B981"/><stop offset="100%" stop-color="#047857"/></linearGradient>
  </defs>
  <g transform="translate(10, 8)">
    <circle cx="48" cy="46" r="38" stroke="url(#lensGrad)" stroke-width="6" fill="#FFFFFF"/>
    <path d="M48 22 C37 22 28 31 28 42 C28 55 48 68 48 68 C48 68 68 55 68 42 C68 31 59 22 48 22 Z" fill="url(#pinGrad)"/>
    <circle cx="48" cy="39" r="6" fill="#FFFFFF"/>
    <path d="M74 72 L92 90" stroke="#0F172A" stroke-width="8" stroke-linecap="round"/>
  </g>
  <text x="122" y="52" font-family="'Archivo', Arial, sans-serif" font-weight="800" font-size="40" fill="#0F172A">Terra<tspan fill="#0284C7">News 24</tspan></text>
  <text x="124" y="76" font-family="sans-serif" font-weight="700" font-size="16" fill="#10B981" letter-spacing="2">TERRA<tspan fill="#E11D2E"> NEWS 24</tspan></text>
  <text x="240" y="76" font-family="'Archivo', Arial, sans-serif" font-size="13" fill="#64748B">| আপনার Terraর খবর, তথ্য ও দৃষ্টি</text>
</svg>`;

  const faviconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none">
  <rect width="64" height="64" rx="16" fill="#0F172A"/>
  <circle cx="28" cy="27" r="19" stroke="#38BDF8" stroke-width="3.5" fill="#1E293B"/>
  <path d="M28 13 C21 13 16 18.5 16 25 C16 33 28 41 28 41 C28 41 40 33 40 25 C40 18.5 35 13 28 13 Z" fill="#10B981"/>
  <circle cx="28" cy="23" r="3.5" fill="#FFFFFF"/>
  <path d="M41 41 L53 53" stroke="#38BDF8" stroke-width="5" stroke-linecap="round"/>
</svg>`;

  const ogSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" fill="none">
  <rect width="1200" height="630" fill="#0F172A"/>
  <text x="100" y="240" font-family="'Archivo', Arial, sans-serif" font-weight="800" font-size="80" fill="#FFFFFF">Terra<tspan fill="#38BDF8">News 24</tspan></text>
  <text x="480" y="240" font-family="sans-serif" font-weight="800" font-size="60" fill="#10B981">Terra News 24</text>
  <text x="100" y="320" font-family="'Archivo', Arial, sans-serif" font-weight="600" font-size="34" fill="#94A3B8">“আপনার Terraর খবর, তথ্য ও দৃষ্টি”</text>
</svg>`;

  zip.file('assets/logo.svg', logoSvg);
  zip.file('assets/favicon.svg', faviconSvg);
  zip.file('assets/og-default.svg', ogSvg);

  // 3. Manifest, robots, sitemap, netlify.toml, _redirects
  zip.file('manifest.json', JSON.stringify({
    name: "Terra News 24 | Terra News 24",
    short_name: "Terra News 24",
    start_url: "/",
    display: "standalone",
    background_color: "#0F172A",
    theme_color: "#0284C7",
    icons: [{ src: "/assets/favicon.svg", sizes: "64x64", type: "image/svg+xml" }]
  }, null, 2));

  zip.file('robots.txt', "User-agent: *\nAllow: /\nDisallow: /admin.html\nSitemap: https://terranews24.pages.dev/sitemap.xml\n");
  
  // Dynamic sitemap
  let sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n`;
  sitemapXml += `  <url><loc>https://terranews24.pages.dev/</loc><priority>1.0</priority></url>\n`;
  for (const post of siteData.posts) {
    if (post.status === 'published') {
      sitemapXml += `  <url><loc>https://terranews24.pages.dev/news/${post.slug}.html</loc><priority>0.8</priority></url>\n`;
    }
  }
  for (const info of siteData.local_info) {
    if (info.status === 'published') {
      sitemapXml += `  <url><loc>https://terranews24.pages.dev/info/${info.slug}.html</loc><priority>0.7</priority></url>\n`;
    }
  }
  sitemapXml += `</urlset>`;
  zip.file('sitemap.xml', sitemapXml);

  zip.file('netlify.toml', `[build]\n  publish = "."\n\n[[redirects]]\n  from = "/admin"\n  to = "/admin.html"\n  status = 200\n`);
  zip.file('_redirects', `/admin /admin.html 200\n`);

  // 4. Standalone styles.css
  const stylesCss = `/* Terra News 24 Portal Styles */
:root { --navy: #0F172A; --sky: #0284C7; --emerald: #10B981; --red: #EF4444; }
* { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: 'Hind Siliguri', system-ui, -apple-system, sans-serif; background: #F8FAFC; color: #1E293B; line-height: 1.6; }
.container { max-width: 1200px; margin: 0 auto; padding: 0 16px; }
header { background: #FFFFFF; border-bottom: 1px solid #E2E8F0; }
.top-bar { background: #0F172A; color: #94A3B8; font-size: 13px; padding: 8px 0; }
.top-bar .container { display: flex; justify-content: space-between; align-items: center; }
.btn { display: inline-flex; align-items: center; gap: 6px; padding: 8px 16px; border-radius: 8px; font-weight: 600; text-decoration: none; border: none; cursor: pointer; transition: all 0.2s; }
.btn-primary { background: #0284C7; color: white; }
.btn-primary:hover { background: #0369A1; }
.btn-outline { border: 1px solid #CBD5E1; background: white; color: #334155; }
.card { background: white; border-radius: 12px; border: 1px solid #E2E8F0; overflow: hidden; transition: transform 0.2s, box-shadow 0.2s; }
.card:hover { transform: translateY(-2px); box-shadow: 0 10px 25px -5px rgba(0,0,0,0.07); }
.grid-news { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 20px; }
.badge { display: inline-block; padding: 3px 8px; border-radius: 6px; font-size: 12px; font-weight: 600; }
.badge-red { background: #FEE2E2; color: #DC2626; }
.badge-blue { background: #E0F2FE; color: #0284C7; }
.badge-green { background: #D1FAE5; color: #059669; }
@media (max-width: 768px) {
  .grid-news { grid-template-columns: 1fr; }
}
`;
  zip.file('styles.css', stylesCss);

  // 5. Standalone client-side app.js
  const appJs = `// Terra News 24 Portal Runtime
let SITE_DATA = null;
let CURRENT_LANG = localStorage.getItem('terranews24_lang') || 'bn';

async function init() {
  try {
    const res = await fetch('data/site-data.json');
    SITE_DATA = await res.json();
  } catch(e) {
    console.warn('Using local fallback data');
  }
  setupLanguage();
  renderApp();
}

function setupLanguage() {
  const toggle = document.getElementById('lang-toggle');
  if(toggle) {
    toggle.textContent = CURRENT_LANG === 'bn' ? 'English' : 'বাংলা';
    toggle.onclick = () => {
      CURRENT_LANG = CURRENT_LANG === 'bn' ? 'en' : 'bn';
      localStorage.setItem('terranews24_lang', CURRENT_LANG);
      location.reload();
    };
  }
}

function renderApp() {
  if (!SITE_DATA) return;
  // Render breaking ticker
  const ticker = document.getElementById('breaking-ticker');
  if (ticker && SITE_DATA.posts) {
    const breaking = SITE_DATA.posts.filter(p => p.is_breaking && p.status === 'published' && !p.is_sample);
    if (breaking.length) {
      ticker.innerHTML = breaking.map(p => '<span style="margin-right:24px;">🔴 ' + (CURRENT_LANG === 'bn' ? p.title_bn : (p.title_en || p.title_bn)) + '</span>').join('');
    }
  }
}

window.addEventListener('DOMContentLoaded', init);
`;
  zip.file('app.js', appJs);

  // 6. Standalone admin.js
  const adminJs = `// Terra News 24 Admin Panel Logic
console.log('Terra News 24 Admin Ready');
`;
  zip.file('admin.js', adminJs);

  // 7. Generate individual static pages for Facebook share / SEO
  const newsFolder = zip.folder('news');
  if (newsFolder) {
    for (const post of siteData.posts) {
      if (post.status !== 'published') continue;
      const title = post.title_bn;
      const desc = post.excerpt_bn;
      const htmlContent = `<!DOCTYPE html>
<html lang="bn">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)} | Terra News 24</title>
  <meta name="description" content="${escapeHtml(desc)}">
  
  <!-- Open Graph / Facebook -->
  <meta property="og:type" content="article">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(desc)}">
  <meta property="og:image" content="${escapeHtml(post.image)}">
  <meta property="og:url" content="https://terranews24.pages.dev/news/${post.slug}.html">
  <meta property="og:site_name" content="Terra News 24 | Terra News 24">
  
  <!-- Twitter -->
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(title)}">
  <meta name="twitter:description" content="${escapeHtml(desc)}">
  <meta name="twitter:image" content="${escapeHtml(post.image)}">

  <!-- Schema.org NewsArticle -->
  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    "headline": "${escapeHtml(title)}",
    "image": ["${escapeHtml(post.image)}"],
    "datePublished": "${post.published_at}",
    "dateModified": "${post.updated_at || post.published_at}",
    "author": [{
      "@type": "Person",
      "name": "${escapeHtml(post.author.name_bn)}"
    }],
    "publisher": {
      "@type": "Organization",
      "name": "Terra News 24",
      "logo": {
        "@type": "ImageObject",
        "url": "https://terranews24.pages.dev/assets/logo.svg"
      }
    },
    "description": "${escapeHtml(desc)}"
  }
  </script>
  <link rel="stylesheet" href="../styles.css">
  <link href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;600;700&display=swap" rel="stylesheet">
</head>
<body>
  <div style="background:#0F172A; color:white; padding:12px 0;">
    <div class="container" style="display:flex; justify-content:space-between; align-items:center;">
      <a href="../index.html" style="color:white; text-decoration:none; font-weight:700; font-size:20px;">Terra News 24 | Terra News 24</a>
      <a href="../index.html" class="btn btn-outline" style="font-size:13px; padding:4px 12px;">মূল পাতায় যান</a>
    </div>
  </div>
  <main class="container" style="max-width:860px; margin:40px auto; background:white; padding:32px; border-radius:12px; border:1px solid #E2E8F0;">
    <span class="badge badge-red" style="margin-bottom:12px;">${escapeHtml(post.category)}</span>
    <h1 style="font-size:32px; line-height:1.3; margin-bottom:16px; color:#0F172A;">${escapeHtml(post.title_bn)}</h1>
    <div style="color:#64748B; font-size:14px; margin-bottom:20px; display:flex; gap:16px; flex-wrap:wrap;">
      <span>👤 ${escapeHtml(post.author.name_bn)}</span>
      <span>📍 ${escapeHtml(post.location.district || '')} ${escapeHtml(post.location.upazila ? ' > ' + post.location.upazila : '')}</span>
      <span>🕒 ${new Date(post.published_at).toLocaleDateString('bn-BD')}</span>
      <span>👁️ ${post.views} বার পঠিত</span>
    </div>
    <img src="${escapeHtml(post.image)}" alt="${escapeHtml(post.image_alt_bn || post.title_bn)}" style="width:100%; max-height:480px; object-fit:cover; border-radius:8px; margin-bottom:24px;">
    <div style="font-size:18px; line-height:1.8; color:#334155; white-space:pre-line;">
      ${escapeHtml(post.body_bn)}
    </div>
    <div style="margin-top:32px; padding:16px; background:#F8FAFC; border-radius:8px; font-size:14px; color:#64748B;">
      <strong>সোর্স:</strong> <a href="${escapeHtml(post.source_url)}" target="_blank" rel="noopener noreferrer" style="color:#0284C7;">${escapeHtml(post.source_name)}</a>
    </div>
  </main>
</body>
</html>`;
      newsFolder.file(`${post.slug}.html`, htmlContent);
    }
  }

  // 8. Generate individual static pages for local info items
  const infoFolder = zip.folder('info');
  if (infoFolder) {
    for (const info of siteData.local_info) {
      if (info.status !== 'published') continue;
      const title = info.title_bn;
      const desc = info.details_bn;
      const htmlContent = `<!DOCTYPE html>
<html lang="bn">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)} | Terra News 24 ইনফো</title>
  <meta name="description" content="${escapeHtml(desc)}">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(desc)}">
  <meta property="og:image" content="https://terranews24.pages.dev/assets/og-default.svg">
  <link rel="stylesheet" href="../styles.css">
  <link href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;600;700&display=swap" rel="stylesheet">
</head>
<body>
  <div style="background:#0F172A; color:white; padding:12px 0;">
    <div class="container" style="display:flex; justify-content:space-between; align-items:center;">
      <a href="../index.html" style="color:white; text-decoration:none; font-weight:700;">Terra News 24 ইনফো হাব</a>
      <a href="../index.html" class="btn btn-outline" style="font-size:13px; padding:4px 12px;">মূল সাইট</a>
    </div>
  </div>
  <main class="container" style="max-width:800px; margin:40px auto; background:white; padding:32px; border-radius:12px; border:1px solid #E2E8F0;">
    <span class="badge badge-green">${escapeHtml(info.category)}</span>
    <h1 style="font-size:28px; margin:16px 0; color:#0F172A;">${escapeHtml(info.title_bn)}</h1>
    <div style="background:#F1F5F9; padding:16px; border-radius:8px; margin-bottom:24px;">
      <p>📍 <strong>ঠিকানা:</strong> ${escapeHtml(info.location.address_bn || '')}, ${escapeHtml(info.location.upazila || '')}, ${escapeHtml(info.location.district || '')}</p>
      ${info.contact_phone ? `<p>📞 <strong>ফোন:</strong> <a href="tel:${info.contact_phone}" style="color:#0284C7;">${escapeHtml(info.contact_phone)}</a></p>` : ''}
      ${info.timing_bn ? `<p>🕒 <strong>সময়:</strong> ${escapeHtml(info.timing_bn)}</p>` : ''}
    </div>
    <div style="font-size:17px; line-height:1.8; color:#334155;">
      ${escapeHtml(info.details_bn)}
    </div>
  </main>
</body>
</html>`;
      infoFolder.file(`${info.slug}.html`, htmlContent);
    }
  }

  // 9. README.md documentation file
  const readmeContent = `# Terra News 24 | Terra News 24 - Deployment & User Guide

**আপনার Terraর খবর, তথ্য ও দৃষ্টি | Your Local News & Information Lens**

Terra News 24 একটি স্বয়ংসম্পূর্ণ, দ্রুতগতির দ্বিভাষিক (বাংলা ও ইংরেজি) স্থানীয় সংবাদ ও ইনফো পোর্টাল। এটি সম্পূর্ণ Netlify, GitHub Pages, Vercel অথবা সাধারণ যে কোনো স্ট্যাটিক হোস্টিং-এ ইনস্ট্যান্ট ড্র্যাগ-অ্যান্ড-ড্রপ করে লাইভ করা যায়।

---

## 🚀 ১. Netlify-তে Deploy করার নিয়ম (Drag & Drop)
১. এই জিপ ফাইলটি আপনার কম্পিউটারে আনজিপ (Unzip) করুন।
২. [Netlify.com](https://app.netlify.com)-এ লগইন করুন।
৩. "Sites" ট্যাবে গিয়ে আনজিপ করা ফোল্ডারটি সরাসরি **Drag and drop your site output folder here** বক্সে টেনে দিন।
৪. কয়েক সেকেন্ডের মধ্যে ওয়েবসাইটটি লাইভ হয়ে যাবে এবং আপনি একটি লাইভ URL পাবেন!
৫. ইচ্ছা করলে "Site Settings" থেকে আপনার কাস্টম ডোমেইন (যেমন: \`terranews24.pages.dev\`) যুক্ত করে নিতে পারেন।

---

## 📰 ২. Blogger (ব্লগার)-এ ব্যবহারের নিয়ম
- যদি আপনি ব্লগারের সাব-পেজ বা আইফ্রেমে এটি দেখাতে চান:
  \`\`\`html
  <iframe src="https://your-site.netlify.app" width="100%" height="1200px" frameborder="0"></iframe>
  \`\`\`
- অথবা ব্লগারের কাস্টম থিমের ভেতর এর HTML/CSS/JS কোড এম্বেড করা যাবে।

---

## 🔐 ৩. অ্যাডমিন প্যানেল তথ্য
- **Admin URL:** \`/admin.html\` (অথবা সরাসরি হোমপেজের টপ-বারের "অ্যাডমিন প্যানেল" বাটনে ক্লিক করুন)
- **Super Admin:** admin@terranews24.pages.dev / Terra News 24@2026
- **Editor:** editor@terranews24.pages.dev / Editor@2026
- **Reporter:** reporter@terranews24.pages.dev / Reporter@2026
- **Ad Manager:** ads@terranews24.pages.dev / Ads@2026

---

## ⚙️ ৪. মূল ফিচারসমূহ
- **Terraভিত্তিক ফিল্টারিং:** বিভাগ -> জেলা -> উপজেলা -> ইউনিয়ন / ওয়ার্ড স্তর পর্যন্ত।
- **লোকাল ইনফো হাব:** সরকারি নোটিশ, চাকরির খবর, ডাক্তার ও হাসপাতাল, বাজার দর, রক্তের সন্ধান, বাস/ট্রেন শিডিউল, হারানো-পাওয়া।
- **অ্যাডস্টেরা ও স্পন্সর বিজ্ঞাপন:** পপআন্ডার, সোশ্যাল বার, ব্যানার (৭২৮x৯০), সাইডবার (৩০০x২৫০), ইত্যাদি।
- **n8n Automation Inbox:** n8n বা এআই দিয়ে স্বয়ংক্রিয়ভাবে পাঠানো সংবাদ ড্রাফট হিসেবে পর্যালোচনার সুবিধা।
- **SEO ও ওপেন গ্রাফ:** প্রতিটি খবরের আলাদা পেজ ও সোশ্যাল মিডিয়া শেয়ার প্রিভিউ ইমেজ।
`;
  zip.file('README.md', readmeContent);

  return await zip.generateAsync({ type: 'blob' });
}

function escapeHtml(str: string = ''): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
