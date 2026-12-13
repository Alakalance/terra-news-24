import React, { useState, useEffect } from 'react';
import { NewsPost, Language, CommentItem, AdsterraAdsConfig } from '../types';
import { t, translateCategory, formatBilingualLocation } from '../data/translations';
import { AdBanner } from './ads/AdBanner';
import { SmartlinkButton } from './ads/SmartlinkButton';
import {
  X,
  Share2,
  Copy,
  Check,
  Clock,
  Eye,
  MapPin,
  MessageSquare,
  Send,
  AlertCircle,
  Calendar,
  Bookmark
} from 'lucide-react';

interface NewsDetailModalProps {
  post: NewsPost | null;
  allPosts: NewsPost[];
  comments: CommentItem[];
  lang: Language;
  ads?: AdsterraAdsConfig;
  onClose: () => void;
  onSelectRelated: (post: NewsPost) => void;
  onAddComment: (postId: string, name: string, comment: string) => void;
  onOpenAdvertise?: () => void;
}

export const NewsDetailModal: React.FC<NewsDetailModalProps> = ({
  post,
  allPosts,
  comments,
  lang,
  ads,
  onClose,
  onSelectRelated,
  onAddComment,
  onOpenAdvertise
}) => {
  const [copied, setCopied] = useState(false);
  const [commentName, setCommentName] = useState('');
  const [commentText, setCommentText] = useState('');
  const [commentSubmitted, setCommentSubmitted] = useState(false);

  useEffect(() => {
    // Scroll to top when post changes
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [post?.id]);

  if (!post) return null;

  const title = lang === 'bn' ? post.title_bn : (post.title_en || post.title_bn);
  const body = lang === 'bn' ? post.body_bn : (post.body_en || post.body_bn);
  const excerpt = lang === 'bn' ? post.excerpt_bn : (post.excerpt_en || post.excerpt_bn);

  const postComments = (comments || []).filter(
    (c) => c.post_id === post.id && c.status === 'approved'
  );

  const relatedPosts = (allPosts || [])
    .filter((p) => p.id !== post.id && (p.category === post.category || (p.location?.district && p.location.district === post.location?.district)))
    .slice(0, 3);

  const currentUrl = typeof window !== 'undefined' ? window.location.origin + '/' : 'https://terranews24.pages.dev/';

  const handleCopyLink = () => {
    navigator.clipboard.writeText(currentUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleShareFacebook = () => {
    const url = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(currentUrl)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleShareWhatsApp = () => {
    const text = `${title} - Terra News 24: ${currentUrl}`;
    const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleShareMessenger = () => {
    const url = `fb-messenger://share/?link=${encodeURIComponent(currentUrl)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleCommentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentName.trim() || !commentText.trim()) return;
    onAddComment(post.id, commentName.trim(), commentText.trim());
    setCommentName('');
    setCommentText('');
    setCommentSubmitted(true);
  };

  return (
    <div id="news-detail-view-container" className="fixed inset-0 z-50 overflow-y-auto bg-black/75 backdrop-blur-xs flex justify-center p-2 sm:p-4 md:p-6">
      <div className="relative w-full max-w-4xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl overflow-hidden my-auto border border-slate-200 dark:border-slate-800 transition-colors">
        {/* Sticky Header Bar with Close and Category */}
        <div className="sticky top-0 z-20 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="bg-sky-600 text-white text-xs font-bold px-2.5 py-1 rounded">
              {translateCategory(post.category, lang)}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 hidden sm:inline flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              {formatBilingualLocation(post.location, lang)}
            </span>
          </div>

          <button
            id="close-news-detail-btn"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 flex items-center justify-center font-bold transition cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Article Body Content */}
        <div className="p-5 sm:p-8 max-h-[85vh] overflow-y-auto">
          {/* Sample Notice Badge */}
          {post.is_sample && (
            <div className="mb-3 inline-flex items-center gap-1.5 bg-amber-50 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-xs px-2.5 py-1 rounded-md">
              <span>⚠️</span>
              <span>{t('sections.sample_notice', lang)} '- Demo article for preview'</span>
            </div>
          )}

          {/* Headline */}
          <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold text-slate-950 dark:text-white leading-tight mb-4">
            {title}
          </h1>

          {/* Excerpt */}
          <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 font-medium leading-relaxed mb-6 border-l-4 border-sky-500 pl-4 py-1 bg-slate-50 dark:bg-slate-800/70 rounded-r-lg">
            {excerpt}
          </p>

          {/* Meta Info Row */}
          <div className="flex flex-wrap items-center justify-between gap-3 py-3 border-y border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400 mb-6">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-sky-100 dark:bg-sky-900/60 text-sky-800 dark:text-sky-300 flex items-center justify-center font-bold text-sm">
                ✍️
              </div>
              <div>
                <div className="font-bold text-slate-900 dark:text-slate-100">
                  {post.author.name_en || post.author.name_bn}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">{post.author.role}</div>
              </div>
            </div>

            <div className="flex items-center gap-4 flex-wrap text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                {new Date(post.published_at).toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-US', {
                  // Published time shown in the reader's own local timezone
                  timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                  hour: 'numeric',
                  minute: '2-digit',
                  timeZoneName: 'short'
                })}
              </span>
              <span className="flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                {post.reading_time_min} {t('article.reading_time', lang)}
              </span>
              <span className="flex items-center gap-1">
                <Eye className="w-3.5 h-3.5 text-slate-400" />
                {post.views} {t('article.views', lang)}
              </span>
            </div>
          </div>

          {/* Featured Image */}
          <div className="relative rounded-xl overflow-hidden mb-6 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-800">
            <img
              src={post.image}
              alt={post.image_alt_en || post.title_en || post.title_bn}
              className="w-full max-h-[500px] object-cover"
            />
            {post.image_alt_bn && (
              <div className="text-center py-2 px-4 bg-slate-100 dark:bg-slate-800 text-xs text-slate-500 dark:text-slate-400 italic">
                {lang === 'bn' ? post.image_alt_bn : (post.image_alt_en || post.image_alt_bn)}
              </div>
            )}
          </div>

          {/* Social Share Buttons */}
          <div className="flex items-center flex-wrap gap-2.5 mb-8 p-3 bg-slate-50 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1">
              <Share2 className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              {t('article.share', lang)}:
            </span>

            <button
              onClick={handleShareFacebook}
              className="px-3 py-1.5 rounded-lg bg-[#1877F2] hover:bg-blue-700 text-white font-semibold text-xs transition cursor-pointer flex items-center gap-1"
            >
              Facebook
            </button>

            <button
              onClick={handleShareWhatsApp}
              className="px-3 py-1.5 rounded-lg bg-[#25D366] hover:bg-emerald-600 text-white font-semibold text-xs transition cursor-pointer flex items-center gap-1"
            >
              WhatsApp
            </button>

            <button
              onClick={handleShareMessenger}
              className="px-3 py-1.5 rounded-lg bg-[#0084FF] hover:bg-sky-600 text-white font-semibold text-xs transition cursor-pointer flex items-center gap-1"
            >
              Messenger
            </button>

            <button
              onClick={handleCopyLink}
              className="px-3 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-200 font-semibold text-xs transition cursor-pointer flex items-center gap-1 ml-auto"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? t('article.link_copied', lang) : t('article.copy_link', lang)}</span>
            </button>
          </div>

          {/* Main Body Text with In-Article Middle Ad */}
          {(() => {
            const paragraphs = (body || '').split(/\n+/).filter((p) => p.trim().length > 0);
            if (paragraphs.length >= 2) {
              const mid = Math.ceil(paragraphs.length / 2);
              const topParagraphs = paragraphs.slice(0, mid);
              const bottomParagraphs = paragraphs.slice(mid);
              return (
                <>
                  <div className="prose max-w-none text-slate-800 dark:text-slate-200 text-base sm:text-lg leading-relaxed space-y-4 mb-5">
                    {topParagraphs.map((p, i) => (
                      <p key={`p-top-${i}`}>{p}</p>
                    ))}
                  </div>

                  {/* In-Article Middle Ad */}
                  {ads?.in_article?.enabled && (
                    <div className="my-6">
                      <AdBanner
                        slot={ads.in_article}
                        googleConfig={ads?.google_adsense}
                        placementName="In-Article Middle Banner"
                        size="in_article"
                        lang={lang}
                        onOpenAdvertise={onOpenAdvertise}
                      />
                    </div>
                  )}

                  {/* Smartlink mid-article, below the middle banner */}
                  <SmartlinkButton smartlink={ads?.smartlink} lang={lang} className="my-5" />

                  <div className="prose max-w-none text-slate-800 dark:text-slate-200 text-base sm:text-lg leading-relaxed space-y-4 mb-6">
                    {bottomParagraphs.map((p, i) => (
                      <p key={`p-bot-${i}`}>{p}</p>
                    ))}
                  </div>
                </>
              );
            }

            return (
              <>
                <div className="prose max-w-none text-slate-800 dark:text-slate-200 text-base sm:text-lg leading-relaxed space-y-4 mb-6">
                  <p className="whitespace-pre-line">{body}</p>
                </div>

                {ads?.in_article?.enabled && (
                  <div className="my-6">
                    <AdBanner
                      slot={ads.in_article}
                      googleConfig={ads?.google_adsense}
                      placementName="In-Article Middle Banner"
                      size="in_article"
                      lang={lang}
                      onOpenAdvertise={onOpenAdvertise}
                    />
                  </div>
                )}
              </>
            );
          })()}

          {/* Mandatory Source Box — source name only, never a link to the original site */}
          <div className="p-4 bg-sky-50/70 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 rounded-xl mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div className="text-slate-700 dark:text-slate-300">
              <span className="font-bold text-sky-950 dark:text-sky-200">{t('article.source', lang)}: </span>
              <span>{post.source_name}</span>
            </div>
          </div>

          {/* Article Bottom / Before Related News Banner */}
          {ads?.article_bottom?.enabled && (
            <div className="my-6">
              <AdBanner
                slot={ads.article_bottom}
                googleConfig={ads?.google_adsense}
                placementName="Article Bottom Banner"
                size="in_article"
                lang={lang}
                onOpenAdvertise={onOpenAdvertise}
              />
            </div>
          )}

          {/* Smartlink at article end — clearly labeled sponsored offer */}
          <SmartlinkButton smartlink={ads?.smartlink} lang={lang} className="my-6" />

          {/* Tags */}
          {post.tags && post.tags.length > 0 && (
            <div className="flex items-center gap-2 flex-wrap mb-8">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                'Tags:'
              </span>
              {post.tags.map((tag, idx) => (
                <span
                  key={idx}
                  className="text-xs bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 px-2.5 py-1 rounded-md transition"
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}

          {/* Comments Section */}
          <section className="pt-8 border-t border-slate-200 dark:border-slate-800 mb-8">
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2 mb-4">
              <MessageSquare className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              <span>{t('article.comments_title', lang)}</span>
              <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                ({postComments.length})
              </span>
            </h3>

            {/* Approved Comments List */}
            <div className="space-y-3 mb-6">
              {postComments.length > 0 ? (
                postComments.map((comm) => (
                  <div key={comm.id} className="p-4 bg-slate-50 dark:bg-slate-800/70 rounded-xl border border-slate-200 dark:border-slate-700 text-sm">
                    <div className="flex items-center justify-between mb-1 text-xs">
                      <span className="font-bold text-slate-900 dark:text-slate-100">{comm.author_name}</span>
                      <span className="text-slate-400 dark:text-slate-500">
                        {new Date(comm.created_at).toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-US')}
                      </span>
                    </div>
                    <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{comm.comment}</p>
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400 italic">
                  {t('article.no_comments', lang)}
                </p>
              )}
            </div>

            {/* Submit Comment Form */}
            <form onSubmit={handleCommentSubmit} className="bg-slate-50 dark:bg-slate-800/80 p-4 sm:p-5 rounded-xl border border-slate-200 dark:border-slate-700">
              <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-3">
                {t('article.leave_comment', lang)}
              </h4>

              {commentSubmitted && (
                <div className="mb-3 p-3 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 rounded-lg text-xs flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>{t('article.comment_pending_note', lang)}</span>
                </div>
              )}

              <div className="space-y-3">
                <input
                  type="text"
                  required
                  value={commentName}
                  onChange={(e) => setCommentName(e.target.value)}
                  placeholder={t('article.name_placeholder', lang)}
                  className="w-full text-xs sm:text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-sky-400"
                />
                <textarea
                  required
                  rows={3}
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder={t('article.comment_placeholder', lang)}
                  className="w-full text-xs sm:text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-sky-400"
                ></textarea>
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    * Profanity or spam will be rejected.
                  </span>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 bg-sky-600 hover:bg-sky-700 text-white font-semibold px-4 py-2 rounded-lg text-xs transition cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{t('article.submit_comment', lang)}</span>
                  </button>
                </div>
              </div>
            </form>
          </section>

          {/* Related News Stories */}
          {relatedPosts.length > 0 && (
            <section className="pt-6 border-t border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-4">
                {t('article.related_news', lang)}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {relatedPosts.map((rel) => (
                  <div
                    key={rel.id}
                    onClick={() => onSelectRelated(rel)}
                    className="group cursor-pointer bg-slate-50 dark:bg-slate-800/60 hover:bg-white dark:hover:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700/80 p-3 transition"
                  >
                    <img
                      src={rel.image}
                      alt={rel.title_en || rel.title_bn}
                      className="w-full h-24 object-cover rounded-lg mb-2"
                    />
                    <span className="text-[10px] font-semibold text-sky-700 dark:text-sky-400">
                      {translateCategory(rel.category, lang)}
                    </span>
                    <h4 className="font-display text-xs font-bold text-slate-900 dark:text-slate-100 group-hover:text-red-700 dark:group-hover:text-red-400 transition line-clamp-2 mt-1">
                      {lang === 'bn' ? rel.title_bn : (rel.title_en || rel.title_bn)}
                    </h4>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
