import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  ArrowDown,
  ArrowUp,
  BookmarkCheck,
  Database,
  Edit3,
  LogIn,
  LogOut,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import {
  ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from '../firebase';
import { EDITORIAL_IMAGE_PRESETS, INAUGURAL_ARTICLES } from '../data/inauguralArticles';
import {
  ARTICLE_CONSTRAINTS,
  NEWS_CATEGORIES,
  type Article,
  type ArticleStatus,
  type BookmarkRecord,
  type HomepageSectionConfig,
  type NewsCategory,
} from '../types/news';
import {
  calculateReadTimeMinutes,
  clampString,
  formatBengaliDate,
  toBengaliDigits,
} from '../utils/bengali';

export type NewsroomTab = 'publish' | 'manage' | 'sections' | 'bookmarks';

interface NewsroomModalProps {
  initialTab: NewsroomTab;
  editingArticle: Article | null;
  user: User | null;
  bookmarks: BookmarkRecord[];
  allPublishedArticles: Article[];
  sectionsConfig: HomepageSectionConfig[];
  savingSections: boolean;
  onUpdateSections: (next: HomepageSectionConfig[]) => Promise<void>;
  onResetSections: () => Promise<void>;
  onOpenArticleById: (articleId: string) => void;
  onRemoveBookmark: (articleId: string) => Promise<void>;
  onClose: () => void;
}

export function NewsroomModal({
  initialTab,
  editingArticle,
  user,
  bookmarks,
  allPublishedArticles,
  sectionsConfig,
  savingSections,
  onUpdateSections,
  onResetSections,
  onOpenArticleById,
  onRemoveBookmark,
  onClose,
}: NewsroomModalProps) {
  const [activeTab, setActiveTab] = useState<NewsroomTab>(initialTab);

  // Form states
  const [editingId, setEditingId] = useState<string | null>(editingArticle?.id ?? null);
  const [title, setTitle] = useState(editingArticle?.title ?? '');
  const [subtitle, setSubtitle] = useState(editingArticle?.subtitle ?? '');
  const [summary, setSummary] = useState(editingArticle?.summary ?? '');
  const [content, setContent] = useState(editingArticle?.content ?? '');
  const [category, setCategory] = useState<NewsCategory>(editingArticle?.category ?? 'জাতীয়');
  const [imageUrl, setImageUrl] = useState(
    editingArticle?.imageUrl ?? EDITORIAL_IMAGE_PRESETS[0].url
  );
  const [imageCaption, setImageCaption] = useState(
    editingArticle?.imageCaption ?? EDITORIAL_IMAGE_PRESETS[0].caption
  );
  const [authorName, setAuthorName] = useState(
    editingArticle?.authorName ?? user?.displayName ?? 'বিশেষ প্রতিবেদক'
  );
  const [status, setStatus] = useState<ArticleStatus>(editingArticle?.status ?? 'published');
  const [isFeatured, setIsFeatured] = useState(editingArticle?.isFeatured ?? false);
  const [isBreaking, setIsBreaking] = useState(editingArticle?.isBreaking ?? false);
  const [tagsInput, setTagsInput] = useState(editingArticle?.tags.join(', ') ?? '');

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');

  // Section inline title editing
  const [editingSectionId, setEditingSectionId] = useState<string | null>(null);
  const [sectionTitleDraft, setSectionTitleDraft] = useState('');
  const [sectionFeedback, setSectionFeedback] = useState('');

  // Manage list
  const [myArticles, setMyArticles] = useState<Article[]>([]);
  const [isSeeded, setIsSeeded] = useState<boolean>(true);
  const [seeding, setSeeding] = useState(false);

  const isAdmin = Boolean(user?.email === ADMIN_EMAIL && user?.emailVerified);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (editingArticle) {
      setEditingId(editingArticle.id);
      setTitle(editingArticle.title);
      setSubtitle(editingArticle.subtitle);
      setSummary(editingArticle.summary);
      setContent(editingArticle.content);
      setCategory(editingArticle.category);
      setImageUrl(editingArticle.imageUrl);
      setImageCaption(editingArticle.imageCaption);
      setAuthorName(editingArticle.authorName);
      setStatus(editingArticle.status);
      setIsFeatured(editingArticle.isFeatured);
      setIsBreaking(editingArticle.isBreaking);
      setTagsInput(editingArticle.tags.join(', '));
      setActiveTab('publish');
    }
  }, [editingArticle]);

  useEffect(() => {
    if (!editingId && user?.displayName && authorName === 'বিশেষ প্রতিবেদক') {
      setAuthorName(user.displayName);
    }
  }, [user, editingId, authorName]);

  // Check sentinel doc once when admin opens newsroom
  useEffect(() => {
    if (!isAdmin) return;
    getDoc(doc(db, 'meta', 'seed_v1'))
      .then((snap) => setIsSeeded(snap.exists()))
      .catch(() => setIsSeeded(true));
  }, [isAdmin]);

  // Load managed articles from Firestore when signed in
  useEffect(() => {
    if (!user) {
      setMyArticles([]);
      return;
    }

    const q = isAdmin
      ? query(collection(db, 'articles'), limit(50))
      : query(collection(db, 'articles'), where('authorId', '==', user.uid), limit(50));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Article, 'id'>),
        }));
        list.sort((a, b) => {
          const da = typeof a.createdAt === 'object' && 'toMillis' in a.createdAt ? a.createdAt.toMillis() : 0;
          const dbTime = typeof b.createdAt === 'object' && 'toMillis' in b.createdAt ? b.createdAt.toMillis() : 0;
          return dbTime - da;
        });
        setMyArticles(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'articles');
      }
    );
    return unsubscribe;
  }, [user, isAdmin]);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setSubtitle('');
    setSummary('');
    setContent('');
    setCategory('জাতীয়');
    setImageUrl(EDITORIAL_IMAGE_PRESETS[0].url);
    setImageCaption(EDITORIAL_IMAGE_PRESETS[0].caption);
    setAuthorName(user?.displayName || 'বিশেষ প্রতিবেদক');
    setStatus('published');
    setIsFeatured(false);
    setIsBreaking(false);
    setTagsInput('');
    setFormError('');
  };

  const handleSeedInaugural = async () => {
    if (!user || !isAdmin || seeding) return;
    setSeeding(true);
    setFormError('');
    setFormSuccess('');

    try {
      const batch = writeBatch(db);
      for (const item of INAUGURAL_ARTICLES) {
        const ref = doc(db, 'articles', item.id);
        batch.set(ref, {
          title: item.title,
          subtitle: item.subtitle,
          summary: item.summary,
          content: item.content,
          category: item.category,
          imageUrl: item.imageUrl,
          imageCaption: item.imageCaption,
          authorId: user.uid,
          authorName: item.authorName,
          status: 'published',
          isFeatured: item.isFeatured,
          isBreaking: item.isBreaking,
          readTimeMinutes: item.readTimeMinutes,
          viewsCount: 0,
          likesCount: 0,
          commentsCount: 0,
          tags: item.tags,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      batch.set(doc(db, 'meta', 'seed_v1'), {
        seededBy: user.uid,
        seededAt: serverTimestamp(),
      });
      await batch.commit();
      setIsSeeded(true);
      setFormSuccess(`প্রাথমিক ${toBengaliDigits(INAUGURAL_ARTICLES.length)}টি সংবাদ সফলভাবে ডাটাবেসে যুক্ত হয়েছে।`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'articles');
    } finally {
      setSeeding(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setFormSuccess('');

    if (!user || !user.emailVerified) {
      setFormError('সংবাদ প্রকাশ করতে যাচাইকৃত গুগল অ্যাকাউন্ট দিয়ে লগইন করুন।');
      return;
    }

    const cleanTitle = clampString(title, ARTICLE_CONSTRAINTS.TITLE_MAX);
    const cleanSubtitle = clampString(subtitle, ARTICLE_CONSTRAINTS.SUBTITLE_MAX);
    const cleanSummary = clampString(summary, ARTICLE_CONSTRAINTS.SUMMARY_MAX);
    const cleanContent = clampString(content, ARTICLE_CONSTRAINTS.CONTENT_MAX);
    const cleanImage = clampString(imageUrl, ARTICLE_CONSTRAINTS.IMAGE_URL_MAX);
    const cleanCaption = clampString(imageCaption, ARTICLE_CONSTRAINTS.IMAGE_CAPTION_MAX);
    const cleanAuthor = clampString(
      authorName || user.displayName || 'প্রতিবেদক',
      ARTICLE_CONSTRAINTS.AUTHOR_NAME_MAX
    );

    if (cleanTitle.length < ARTICLE_CONSTRAINTS.TITLE_MIN) {
      setFormError('শিরোনাম অন্তত ৩ অক্ষরের হতে হবে।');
      return;
    }
    if (cleanSummary.length < ARTICLE_CONSTRAINTS.SUMMARY_MIN) {
      setFormError('সংক্ষিপ্তসার অন্তত ১০ অক্ষরের হতে হবে।');
      return;
    }
    if (cleanContent.length < ARTICLE_CONSTRAINTS.CONTENT_MIN) {
      setFormError('মূল সংবাদ অন্তত ২০ অক্ষরের হতে হবে।');
      return;
    }
    if (cleanAuthor.length < ARTICLE_CONSTRAINTS.AUTHOR_NAME_MIN) {
      setFormError('প্রতিবেদকের নাম অন্তত ২ অক্ষরের হতে হবে।');
      return;
    }

    const parsedTags = tagsInput
      .split(',')
      .map((t) => clampString(t, ARTICLE_CONSTRAINTS.TAG_MAX_LEN))
      .filter(Boolean)
      .slice(0, ARTICLE_CONSTRAINTS.TAG_MAX_COUNT);

    const readTimeMinutes = calculateReadTimeMinutes(cleanContent);

    setSubmitting(true);
    try {
      if (editingId) {
        const targetRef = doc(db, 'articles', editingId);
        const updatePayload: Record<string, unknown> = {
          title: cleanTitle,
          subtitle: cleanSubtitle,
          summary: cleanSummary,
          content: cleanContent,
          category,
          imageUrl: cleanImage,
          imageCaption: cleanCaption,
          status,
          readTimeMinutes,
          tags: parsedTags,
          updatedAt: serverTimestamp(),
        };
        if (isAdmin) {
          updatePayload.authorName = cleanAuthor;
          updatePayload.isFeatured = isFeatured;
          updatePayload.isBreaking = isBreaking;
        }
        await updateDoc(targetRef, updatePayload);
        setFormSuccess('সংবাদ সফলভাবে হালনাগাদ করা হয়েছে।');
        resetForm();
      } else {
        const newRef = doc(collection(db, 'articles'));
        await setDoc(newRef, {
          title: cleanTitle,
          subtitle: cleanSubtitle,
          summary: cleanSummary,
          content: cleanContent,
          category,
          imageUrl: cleanImage,
          imageCaption: cleanCaption,
          authorId: user.uid,
          authorName: cleanAuthor,
          status,
          isFeatured: isAdmin ? isFeatured : false,
          isBreaking: isAdmin ? isBreaking : false,
          readTimeMinutes,
          viewsCount: 0,
          likesCount: 0,
          commentsCount: 0,
          tags: parsedTags,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setFormSuccess('নতুন সংবাদ সফলভাবে প্রকাশিত হয়েছে।');
        resetForm();
      }
    } catch (err) {
      handleFirestoreError(err, editingId ? OperationType.UPDATE : OperationType.CREATE, 'articles');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteArticle = async (articleId: string) => {
    try {
      await deleteDoc(doc(db, 'articles', articleId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `articles/${articleId}`);
    }
  };

  const handleMoveSection = async (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= sectionsConfig.length) return;
    const next = [...sectionsConfig];
    const [moved] = next.splice(index, 1);
    next.splice(targetIndex, 0, moved);
    setSectionFeedback('');
    await onUpdateSections(next);
    setSectionFeedback(
      isAdmin
        ? 'সেকশনের ক্রম ডাটাবেসে সংরক্ষিত হয়েছে।'
        : 'লোকাল প্রিভিউতে সেকশনের ক্রম পরিবর্তিত হয়েছে।'
    );
  };

  const handleToggleSection = async (index: number) => {
    const next = sectionsConfig.map((sec, idx) =>
      idx === index ? { ...sec, enabled: !sec.enabled } : sec
    );
    setSectionFeedback('');
    await onUpdateSections(next);
    setSectionFeedback(
      isAdmin
        ? 'সেকশনের দৃশ্যমানতা ডাটাবেসে সংরক্ষিত হয়েছে।'
        : 'লোকাল প্রিভিউতে সেকশনের অবস্থা পরিবর্তিত হয়েছে।'
    );
  };

  const handleSaveSectionTitle = async (index: number) => {
    const cleaned = clampString(sectionTitleDraft, 100);
    if (!cleaned) return;
    const next = sectionsConfig.map((sec, idx) =>
      idx === index ? { ...sec, title: cleaned } : sec
    );
    setEditingSectionId(null);
    setSectionTitleDraft('');
    await onUpdateSections(next);
    setSectionFeedback(
      isAdmin
        ? 'সেকশনের শিরোনাম ডাটাবেসে সংরক্ষিত হয়েছে।'
        : 'লোকাল প্রিভিউতে সেকশনের শিরোনাম পরিবর্তিত হয়েছে।'
    );
  };

  const enabledSectionsCount = sectionsConfig.filter((s) => s.enabled).length;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-0 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="বার্তাকক্ষ, সেকশন ব্যবস্থাপনা ও সংরক্ষিত তালিকা"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl h-full sm:h-[90vh] bg-[#FBF9F5] dark:bg-[#141210] sm:rounded-xl border border-stone-200 dark:border-stone-800 flex flex-col overflow-hidden shadow-2xl">
        {/* Top Modal Header */}
        <div className="px-5 sm:px-8 py-4 border-b border-stone-200 dark:border-stone-800 flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2 className="text-xl font-bold font-editorial text-[#1C1917] dark:text-[#F5F2EB]">
              ডিজিটাল বার্তাকক্ষ ও অ্যাডমিন প্যানেল
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              {user
                ? `${user.displayName || user.email} · ${isAdmin ? 'প্রধান সম্পাদক (Admin)' : 'প্রতিবেদক'}`
                : 'অতিথি পাঠক মোড'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {user ? (
              <button
                type="button"
                onClick={() => void signOutUser()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-stone-200 dark:border-stone-800 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>লগআউট</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md bg-[#991B1B] text-white dark:bg-[#EA580C] hover:opacity-90 whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>গুগল দিয়ে লগইন</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="বন্ধ করুন"
              className="p-2 rounded-md border border-stone-200 dark:border-stone-800 text-stone-700 dark:text-stone-200 hover:bg-stone-200/70 dark:hover:bg-stone-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="px-5 sm:px-8 py-2.5 border-b border-stone-200 dark:border-stone-800 bg-[#F3EFE7] dark:bg-[#1A1816] flex items-center gap-2 overflow-x-auto shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('publish')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
              activeTab === 'publish'
                ? 'bg-[#1C1917] text-white dark:bg-[#F5F2EB] dark:text-[#11100F]'
                : 'text-stone-600 dark:text-stone-300 hover:bg-stone-200/70 dark:hover:bg-stone-800'
            }`}
          >
            {editingId ? 'সংবাদ সম্পাদনা' : 'নতুন সংবাদ লিখুন'}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('manage')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors tabular-nums ${
              activeTab === 'manage'
                ? 'bg-[#1C1917] text-white dark:bg-[#F5F2EB] dark:text-[#11100F]'
                : 'text-stone-600 dark:text-stone-300 hover:bg-stone-200/70 dark:hover:bg-stone-800'
            }`}
          >
            আমার সংবাদসমূহ ({toBengaliDigits(myArticles.length)})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('sections')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors tabular-nums ${
              activeTab === 'sections'
                ? 'bg-[#1C1917] text-white dark:bg-[#F5F2EB] dark:text-[#11100F]'
                : 'text-stone-600 dark:text-stone-300 hover:bg-stone-200/70 dark:hover:bg-stone-800'
            }`}
          >
            সেকশন ব্যবস্থাপনা ({toBengaliDigits(enabledSectionsCount)}/{toBengaliDigits(sectionsConfig.length)})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('bookmarks')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors tabular-nums ${
              activeTab === 'bookmarks'
                ? 'bg-[#1C1917] text-white dark:bg-[#F5F2EB] dark:text-[#11100F]'
                : 'text-stone-600 dark:text-stone-300 hover:bg-stone-200/70 dark:hover:bg-stone-800'
            }`}
          >
            সংরক্ষিত তালিকা ({toBengaliDigits(bookmarks.length)})
          </button>
        </div>

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-8">
          {activeTab === 'publish' && (
            <>
              {!user ? (
                <div className="max-w-lg mx-auto py-12 text-center space-y-4">
                  <h3 className="text-lg font-bold font-editorial text-[#1C1917] dark:text-[#F5F2EB]">
                    সংবাদ প্রকাশ করতে বার্তাকক্ষে লগইন করুন
                  </h3>
                  <p className="text-sm text-stone-600 dark:text-stone-400 leading-relaxed">
                    আপনার গুগল অ্যাকাউন্ট ব্যবহার করে লগইন করলে সরাসরি নতুন সংবাদ প্রকাশ, খসড়া সংরক্ষণ এবং প্রকাশিত প্রতিবেদন সম্পাদনা করতে পারবেন।
                  </p>
                  <button
                    type="button"
                    onClick={() => void signInWithGoogle()}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-md bg-[#991B1B] text-white dark:bg-[#EA580C] hover:opacity-90"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>গুগল অ্যাকাউন্টে প্রবেশ করুন</span>
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="max-w-2xl mx-auto space-y-5">
                  {isAdmin && !isSeeded && (
                    <div className="p-4 rounded-md border border-stone-300 dark:border-stone-700 bg-[#F3EFE7] dark:bg-[#1E1C19] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="text-xs text-stone-700 dark:text-stone-300">
                        ডাটাবেসে প্রাথমিক {toBengaliDigits(INAUGURAL_ARTICLES.length)}টি নমুনা সংবাদ এখনো সংরক্ষণ করা হয়নি।
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleSeedInaugural()}
                        disabled={seeding}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-[#1C1917] text-white dark:bg-[#F5F2EB] dark:text-[#11100F] hover:opacity-90 whitespace-nowrap shrink-0"
                      >
                        <Database className="w-3.5 h-3.5" />
                        <span>
                          {seeding
                            ? 'সংরক্ষণ হচ্ছে...'
                            : `প্রাথমিক ${toBengaliDigits(INAUGURAL_ARTICLES.length)}টি সংবাদ ডাটাবেসে যুক্ত করুন`}
                        </span>
                      </button>
                    </div>
                  )}

                  {formError && (
                    <div className="p-3.5 text-xs rounded-md border border-[#991B1B]/40 bg-[#991B1B]/10 text-[#991B1B] dark:text-[#FCA5A5]">
                      {formError}
                    </div>
                  )}
                  {formSuccess && (
                    <div className="p-3.5 text-xs rounded-md border border-emerald-700/30 bg-emerald-700/10 text-emerald-800 dark:text-emerald-300">
                      {formSuccess}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                        বিভাগ *
                      </label>
                      <select
                        value={category}
                        onChange={(e) => setCategory(e.target.value as NewsCategory)}
                        className="w-full px-3 py-2 text-sm rounded-md border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1A1816]"
                      >
                        {NEWS_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                        প্রকাশের অবস্থা
                      </label>
                      <select
                        value={status}
                        onChange={(e) => setStatus(e.target.value as ArticleStatus)}
                        className="w-full px-3 py-2 text-sm rounded-md border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1A1816]"
                      >
                        <option value="published">সরাসরি প্রকাশ (Published)</option>
                        <option value="draft">খসড়া (Draft)</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                      সংবাদ শিরোনাম *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={ARTICLE_CONSTRAINTS.TITLE_MAX}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="আকর্ষণীয় ও তথ্যনির্ভর শিরোনাম লিখুন..."
                      className="w-full px-3.5 py-2 text-sm rounded-md border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1A1816]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                      উপ-শিরোনাম (ঐচ্ছিক)
                    </label>
                    <input
                      type="text"
                      maxLength={ARTICLE_CONSTRAINTS.SUBTITLE_MAX}
                      value={subtitle}
                      onChange={(e) => setSubtitle(e.target.value)}
                      placeholder="শিরোনামের পরিপূরক সংক্ষিপ্ত বিবরণ..."
                      className="w-full px-3.5 py-2 text-sm rounded-md border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1A1816]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                      সংক্ষিপ্তসার (কার্ডে প্রদর্শিত হবে) *
                    </label>
                    <textarea
                      required
                      rows={2}
                      maxLength={ARTICLE_CONSTRAINTS.SUMMARY_MAX}
                      value={summary}
                      onChange={(e) => setSummary(e.target.value)}
                      placeholder="২-৩ লাইনে সংবাদের মূল নির্যাস লিখুন..."
                      className="w-full px-3.5 py-2 text-sm rounded-md border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1A1816]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                      বিস্তারিত সংবাদ *
                    </label>
                    <textarea
                      required
                      rows={7}
                      maxLength={ARTICLE_CONSTRAINTS.CONTENT_MAX}
                      value={content}
                      onChange={(e) => setContent(e.target.value)}
                      placeholder="প্রতিবেদনের সম্পূর্ণ বিবরণ অনুচ্ছেদ আকারে লিখুন..."
                      className="w-full px-3.5 py-2 text-sm rounded-md border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1A1816] leading-relaxed"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                        আলোকচিত্র নির্বাচন করুন
                      </label>
                      <select
                        value={
                          EDITORIAL_IMAGE_PRESETS.some((p) => p.url === imageUrl)
                            ? imageUrl
                            : '__custom__'
                        }
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === '__custom__') return;
                          setImageUrl(val);
                          const preset = EDITORIAL_IMAGE_PRESETS.find((p) => p.url === val);
                          if (preset) setImageCaption(preset.caption);
                        }}
                        className="w-full px-3 py-2 text-sm rounded-md border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1A1816]"
                      >
                        {EDITORIAL_IMAGE_PRESETS.map((preset) => (
                          <option key={preset.label} value={preset.url}>
                            {preset.label}
                          </option>
                        ))}
                        {!EDITORIAL_IMAGE_PRESETS.some((p) => p.url === imageUrl) && (
                          <option value="__custom__">কাস্টম ছবির লিঙ্ক</option>
                        )}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                        প্রতিবেদকের নাম *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={ARTICLE_CONSTRAINTS.AUTHOR_NAME_MAX}
                        value={authorName}
                        onChange={(e) => setAuthorName(e.target.value)}
                        className="w-full px-3.5 py-2 text-sm rounded-md border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1A1816]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                        ছবির ক্যাপশন
                      </label>
                      <input
                        type="text"
                        maxLength={ARTICLE_CONSTRAINTS.IMAGE_CAPTION_MAX}
                        value={imageCaption}
                        onChange={(e) => setImageCaption(e.target.value)}
                        className="w-full px-3.5 py-2 text-sm rounded-md border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1A1816]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                        ট্যাগসমূহ (কমা দিয়ে লিখুন)
                      </label>
                      <input
                        type="text"
                        value={tagsInput}
                        onChange={(e) => setTagsInput(e.target.value)}
                        placeholder="যেমন: অর্থনীতি, ঢাকা, উন্নয়ন"
                        className="w-full px-3.5 py-2 text-sm rounded-md border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1A1816]"
                      />
                    </div>
                  </div>

                  {isAdmin && (
                    <div className="flex flex-wrap items-center gap-6 pt-1">
                      <label className="inline-flex items-center gap-2 text-xs font-medium text-stone-700 dark:text-stone-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isFeatured}
                          onChange={(e) => setIsFeatured(e.target.checked)}
                          className="rounded border-stone-300 accent-[#991B1B]"
                        />
                        <span>প্রধান সংবাদ (Lead Story) হিসেবে দেখান</span>
                      </label>

                      <label className="inline-flex items-center gap-2 text-xs font-medium text-stone-700 dark:text-stone-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isBreaking}
                          onChange={(e) => setIsBreaking(e.target.checked)}
                          className="rounded border-stone-300 accent-[#991B1B]"
                        />
                        <span>সদ্যপ্রাপ্ত শিরোনাম (Breaking Ticker)</span>
                      </label>
                    </div>
                  )}

                  <div className="pt-4 border-t border-stone-200 dark:border-stone-800 flex items-center justify-end gap-3">
                    {editingId && (
                      <button
                        type="button"
                        onClick={resetForm}
                        className="px-4 py-2 text-xs font-medium rounded-md border border-stone-200 dark:border-stone-800 text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800"
                      >
                        সম্পাদনা বাতিল
                      </button>
                    )}
                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-md bg-[#991B1B] text-white dark:bg-[#EA580C] hover:opacity-90 disabled:opacity-50"
                    >
                      <Plus className="w-4 h-4" />
                      <span>
                        {submitting
                          ? 'সংরক্ষণ হচ্ছে...'
                          : editingId
                            ? 'পরিবর্তন সংরক্ষণ করুন'
                            : 'সংবাদ প্রকাশ করুন'}
                      </span>
                    </button>
                  </div>
                </form>
              )}
            </>
          )}

          {activeTab === 'manage' && (
            <div className="max-w-3xl mx-auto space-y-4">
              {!user ? (
                <p className="text-sm text-stone-500 dark:text-stone-400 text-center py-10">
                  আপনার প্রকাশিত ও খসড়া সংবাদ দেখতে লগইন করুন।
                </p>
              ) : myArticles.length === 0 ? (
                <div className="text-center py-12 space-y-3">
                  <p className="text-sm text-stone-500 dark:text-stone-400">
                    এখনো আপনার কোনো নিজস্ব সংবাদ ডাটাবেসে যুক্ত হয়নি।
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('publish')}
                    className="px-4 py-2 text-xs font-medium rounded-md bg-[#1C1917] text-white dark:bg-[#F5F2EB] dark:text-[#11100F]"
                  >
                    প্রথম সংবাদ লিখুন
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-stone-200 dark:divide-stone-800 border border-stone-200 dark:border-stone-800 rounded-lg bg-white dark:bg-[#1A1816]">
                  {myArticles.map((item) => (
                    <div
                      key={item.id}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                          <span className="font-semibold text-[#991B1B] dark:text-[#FB923C]">
                            {item.category}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{item.status === 'published' ? 'প্রকাশিত' : 'খসড়া'}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{formatBengaliDate(item.createdAt)}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onOpenArticleById(item.id);
                            onClose();
                          }}
                          className="font-editorial font-semibold text-base text-[#1C1917] dark:text-[#F5F2EB] hover:text-[#991B1B] dark:hover:text-[#FB923C] text-left line-clamp-1"
                        >
                          {item.title}
                        </button>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(item.id);
                            setTitle(item.title);
                            setSubtitle(item.subtitle);
                            setSummary(item.summary);
                            setContent(item.content);
                            setCategory(item.category);
                            setImageUrl(item.imageUrl);
                            setImageCaption(item.imageCaption);
                            setAuthorName(item.authorName);
                            setStatus(item.status);
                            setIsFeatured(item.isFeatured);
                            setIsBreaking(item.isBreaking);
                            setTagsInput(item.tags.join(', '));
                            setActiveTab('publish');
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>সম্পাদনা</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteArticle(item.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded border border-stone-200 dark:border-stone-700 text-[#991B1B] dark:text-[#FCA5A5] hover:bg-[#991B1B]/10"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>মুছুন</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'sections' && (
            <div className="max-w-3xl mx-auto space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-stone-200 dark:border-stone-800">
                <div className="space-y-1">
                  <h3 className="text-lg font-bold font-editorial text-[#1C1917] dark:text-[#F5F2EB]">
                    প্রচ্ছদের সেকশন সাজানো ও চালু/বন্ধ নিয়ন্ত্রণ
                  </h3>
                  <p className="text-xs text-stone-600 dark:text-stone-400">
                    {isAdmin
                      ? 'প্রধান সম্পাদক হিসেবে আপনার প্রতিটি পরিবর্তন সরাসরি ডাটাবেসে সংরক্ষিত হয়ে সকল পাঠকের জন্য প্রদর্শিত হবে।'
                      : 'তীর চিহ্নে ক্লিক করে সেকশন উপরে-নিচে নিন এবং সুইচ দিয়ে চালু বা বন্ধ করুন। স্থায়ীভাবে সবার জন্য সংরক্ষণ করতে অ্যাডমিন অ্যাকাউন্টে লগইন করুন।'}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={savingSections}
                  onClick={async () => {
                    await onResetSections();
                    setSectionFeedback('ডিফল্ট সেকশন ক্রম ফিরিয়ে আনা হয়েছে।');
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border border-stone-200 dark:border-stone-700 bg-white dark:bg-[#1A1816] text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>ডিফল্ট ক্রম</span>
                </button>
              </div>

              {!isAdmin && !user && (
                <div className="p-4 rounded-md border border-stone-200 dark:border-stone-800 bg-[#F3EFE7] dark:bg-[#1A1816] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <span className="text-xs text-stone-700 dark:text-stone-300">
                    বর্তমানে লোকাল প্রিভিউ মোড সক্রিয় রয়েছে। ডাটাবেসে স্থায়ী করতে অ্যাডমিন গুগল অ্যাকাউন্টে লগইন করুন।
                  </span>
                  <button
                    type="button"
                    onClick={() => void signInWithGoogle()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md bg-[#991B1B] text-white dark:bg-[#EA580C] hover:opacity-90 whitespace-nowrap shrink-0"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>অ্যাডমিন লগইন</span>
                  </button>
                </div>
              )}

              {sectionFeedback && (
                <div className="p-3 text-xs rounded-md border border-emerald-700/30 bg-emerald-700/10 text-emerald-800 dark:text-emerald-300">
                  {sectionFeedback}
                </div>
              )}

              <div className="divide-y divide-stone-200 dark:divide-stone-800 border border-stone-200 dark:border-stone-800 rounded-lg bg-white dark:bg-[#1A1816]">
                {sectionsConfig.map((section, idx) => {
                  const isEditingThis = editingSectionId === section.id;
                  return (
                    <div
                      key={section.id}
                      className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-opacity ${
                        section.enabled ? 'opacity-100' : 'opacity-65'
                      }`}
                    >
                      <div className="flex items-start gap-3.5 min-w-0 flex-1">
                        <span className="font-mono-num text-sm font-semibold text-stone-400 dark:text-stone-500 tabular-nums pt-0.5 shrink-0">
                          {toBengaliDigits(String(idx + 1).padStart(2, '0'))}
                        </span>

                        <div className="space-y-1 min-w-0 flex-1">
                          {isEditingThis ? (
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                maxLength={100}
                                value={sectionTitleDraft}
                                onChange={(e) => setSectionTitleDraft(e.target.value)}
                                className="px-2.5 py-1 text-sm rounded border border-stone-300 dark:border-stone-700 bg-[#FBF9F5] dark:bg-[#141210] w-full max-w-xs"
                              />
                              <button
                                type="button"
                                onClick={() => void handleSaveSectionTitle(idx)}
                                className="px-3 py-1 text-xs font-medium rounded bg-[#1C1917] text-white dark:bg-[#F5F2EB] dark:text-[#11100F] whitespace-nowrap"
                              >
                                সংরক্ষণ
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingSectionId(null)}
                                className="px-2.5 py-1 text-xs rounded border border-stone-200 dark:border-stone-700 whitespace-nowrap"
                              >
                                বাতিল
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2">
                              <span className="font-editorial font-semibold text-base text-[#1C1917] dark:text-[#F5F2EB]">
                                {section.title}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingSectionId(section.id);
                                  setSectionTitleDraft(section.title);
                                }}
                                aria-label={`${section.title} শিরোনাম পরিবর্তন করুন`}
                                className="p-1 text-stone-400 hover:text-[#1C1917] dark:hover:text-white transition-colors"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                          <p className="text-xs text-stone-500 dark:text-stone-400">
                            {section.subtitle}
                          </p>
                        </div>
                      </div>

                      {/* Reorder Up/Down + On/Off Toggle Controls */}
                      <div className="flex items-center gap-2 shrink-0">
                        <div className="inline-flex items-center rounded-md border border-stone-200 dark:border-stone-700 overflow-hidden">
                          <button
                            type="button"
                            disabled={idx === 0 || savingSections}
                            onClick={() => void handleMoveSection(idx, -1)}
                            aria-label={`${section.title} উপরে নিন`}
                            title="উপরে নিন"
                            className="p-2 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-30 disabled:pointer-events-none border-r border-stone-200 dark:border-stone-700"
                          >
                            <ArrowUp className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === sectionsConfig.length - 1 || savingSections}
                            onClick={() => void handleMoveSection(idx, 1)}
                            aria-label={`${section.title} নিচে নিন`}
                            title="নিচে নিন"
                            className="p-2 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-30 disabled:pointer-events-none"
                          >
                            <ArrowDown className="w-4 h-4" />
                          </button>
                        </div>

                        <button
                          type="button"
                          role="switch"
                          aria-checked={section.enabled}
                          disabled={savingSections}
                          onClick={() => void handleToggleSection(idx)}
                          className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap min-w-[76px] justify-center ${
                            section.enabled
                              ? 'border-[#1C1917] bg-[#1C1917] text-white dark:border-[#F5F2EB] dark:bg-[#F5F2EB] dark:text-[#11100F]'
                              : 'border-stone-300 dark:border-stone-700 bg-transparent text-stone-500 dark:text-stone-400'
                          }`}
                        >
                          <span>{section.enabled ? 'চালু' : 'বন্ধ'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'bookmarks' && (
            <div className="max-w-3xl mx-auto space-y-4">
              {bookmarks.length === 0 ? (
                <div className="text-center py-12 space-y-2">
                  <BookmarkCheck className="w-8 h-8 mx-auto text-stone-400" />
                  <p className="text-sm text-stone-500 dark:text-stone-400">
                    আপনার সংরক্ষিত তালিকায় এখনো কোনো সংবাদ নেই। যেকোনো সংবাদের ভেতর থেকে &ldquo;সংরক্ষণ&rdquo; বোতামে ক্লিক করুন।
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-stone-200 dark:divide-stone-800 border border-stone-200 dark:border-stone-800 rounded-lg bg-white dark:bg-[#1A1816]">
                  {bookmarks.map((bm) => {
                    const existsInFeed = allPublishedArticles.some((a) => a.id === bm.articleId);
                    return (
                      <div
                        key={bm.articleId}
                        className="p-4 flex items-center justify-between gap-4"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="text-xs text-[#991B1B] dark:text-[#FB923C] font-semibold">
                            {bm.category}
                          </div>
                          <button
                            type="button"
                            disabled={!existsInFeed}
                            onClick={() => {
                              onOpenArticleById(bm.articleId);
                              onClose();
                            }}
                            className="font-editorial font-semibold text-base text-[#1C1917] dark:text-[#F5F2EB] hover:text-[#991B1B] dark:hover:text-[#FB923C] text-left line-clamp-1 disabled:opacity-50"
                          >
                            {bm.title}
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => void onRemoveBookmark(bm.articleId)}
                          aria-label="সংরক্ষণ সরান"
                          className="p-2 text-stone-400 hover:text-[#991B1B] dark:hover:text-[#FCA5A5] shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
