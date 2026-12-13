import React, { useState } from 'react';
import { Language, SiteSettings } from '../types';
import { X, Mail, Megaphone, CheckCircle } from 'lucide-react';

interface ExtraPagesModalProps {
  pageId: string;
  lang: Language;
  onClose: () => void;
  settings: SiteSettings;
  onSubmitAdProposal?: (proposal: {
    advertiser_name: string;
    phone: string;
    ad_type: string;
    notes?: string;
  }) => void;
}

const PAGE_TITLES: Record<string, string> = {
  about: 'About Terra News 24',
  contact: 'Contact & Feedback',
  advertise: 'Advertise with Us',
  privacy: 'Privacy Policy',
  terms: 'Terms & Conditions',
  disclaimer: 'Disclaimer',
  editorial: 'Editorial Policy'
};

export const ExtraPagesModal: React.FC<ExtraPagesModalProps> = ({
  pageId,
  onClose,
  settings,
  onSubmitAdProposal
}) => {
  const [advertiserName, setAdvertiserName] = useState('');
  const [phone, setPhone] = useState('');
  const [adType, setAdType] = useState('Banner');
  const [notes, setNotes] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const title = PAGE_TITLES[pageId] || 'Terra News 24';
  const email = settings.contact_email || 'editor@terranews24.pages.dev';

  const handleSubmitProposal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!advertiserName.trim() || !phone.trim()) return;
    onSubmitAdProposal?.({
      advertiser_name: advertiserName.trim(),
      phone: phone.trim(),
      ad_type: adType,
      notes: notes.trim() || undefined
    });
    setSubmitted(true);
  };

  const body = () => {
    switch (pageId) {
      case 'about':
        return (
          <>
            <p>
              Terra News 24 is an English-language international news portal. We cover
              world affairs — including conflicts and diplomacy — artificial
              intelligence, technology, gaming, and the biggest viral stories from
              the United States.
            </p>
            <p>
              Our newsroom rewrites and verifies every story before publication and
              credits the original source by name at the end of each article. We
              update around the clock so readers anywhere in the world can follow
              the stories that matter, as they happen.
            </p>
          </>
        );
      case 'contact':
        return (
          <>
            <p>
              News tips, corrections and feedback are welcome. If you spot an error
              in any story, tell us and we will review it promptly.
            </p>
            <p className="flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-100">
              <Mail className="w-4 h-4 text-red-600" /> {email}
            </p>
          </>
        );
      case 'advertise':
        return (
          <>
            <p>
              Reach an international, English-speaking audience interested in world
              news, AI, technology and gaming. Banner, native and sponsored
              placements are available across the homepage, section pages and
              articles.
            </p>
            <p>
              Send an advertising inquiry below and our team will get back to you
              with placements and pricing.
            </p>
            {submitted ? (
              <div className="flex items-center gap-2 p-4 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-xl text-emerald-800 dark:text-emerald-200 font-semibold">
                <CheckCircle className="w-5 h-5 shrink-0" />
                Thank you — your advertising inquiry has been received.
              </div>
            ) : (
              <form onSubmit={handleSubmitProposal} className="space-y-3 pt-2">
                <input
                  type="text"
                  required
                  value={advertiserName}
                  onChange={(e) => setAdvertiserName(e.target.value)}
                  placeholder="Your name / company"
                  className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-red-500"
                />
                <input
                  type="text"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Phone / WhatsApp number"
                  className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-red-500"
                />
                <select
                  value={adType}
                  onChange={(e) => setAdType(e.target.value)}
                  className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-red-500"
                >
                  <option>Banner</option>
                  <option>Native</option>
                  <option>Sponsored Story</option>
                  <option>Other</option>
                </select>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Tell us about your campaign (optional)"
                  className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-red-500"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white font-bold px-5 py-2.5 rounded-lg text-sm transition cursor-pointer"
                >
                  <Megaphone className="w-4 h-4" /> Send Inquiry
                </button>
              </form>
            )}
          </>
        );
      case 'privacy':
        return (
          <>
            <p>
              Terra News 24 respects your privacy. We collect only the information
              you voluntarily provide — for example when you post a comment or send
              an advertising inquiry — and basic, aggregated usage statistics that
              help us understand which stories readers value.
            </p>
            <p>
              We do not sell personal information. Advertising partners may use
              cookies to serve and measure ads; you can control cookies in your
              browser settings. For any privacy question, contact {email}.
            </p>
          </>
        );
      case 'terms':
        return (
          <>
            <p>
              By using Terra News 24 you agree to use the site lawfully and not to
              misuse its content or services. Articles are provided for personal,
              non-commercial reading; republication requires prior written
              permission.
            </p>
            <p>
              Comments must be civil and lawful. We may moderate or remove comments
              that are abusive, spam or illegal, and we may update these terms at
              any time.
            </p>
          </>
        );
      case 'disclaimer':
        return (
          <>
            <p>
              Terra News 24 works to publish accurate, verified news, but fast-moving
              events — especially conflicts and breaking stories — can change
              quickly. Information is provided in good faith without warranty of
              completeness.
            </p>
            <p>
              Views expressed in comments belong to their authors. Sponsored content
              is always labeled as advertising.
            </p>
          </>
        );
      case 'editorial':
        return (
          <>
            <p>
              Every Terra News 24 story is rewritten in our own words, checked
              against reliable reporting, and published with the original source
              credited by name. We never copy articles verbatim and we do not link
              out to source websites from article pages.
            </p>
            <p>
              For sensitive stories, including war and conflict coverage, we avoid
              graphic imagery, verify claims before publication, and correct errors
              transparently when they occur.
            </p>
          </>
        );
      default:
        return <p>Terra News 24 — World • AI • Technology • Gaming.</p>;
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/75 backdrop-blur-xs flex justify-center p-2 sm:p-4 md:p-6">
      <div className="relative w-full max-w-2xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl overflow-hidden my-auto border border-slate-200 dark:border-slate-800">
        <div className="sticky top-0 z-20 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 className="font-display text-lg font-extrabold text-slate-950 dark:text-white">
            {title}
          </h2>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 flex items-center justify-center font-bold transition cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-5 sm:p-8 max-h-[80vh] overflow-y-auto space-y-4 text-sm sm:text-base leading-relaxed text-slate-700 dark:text-slate-300">
          {body()}
        </div>
      </div>
    </div>
  );
};
