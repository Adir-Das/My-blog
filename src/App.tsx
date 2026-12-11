import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { ArrowUpRight, Bookmark, Eye, Heart, PenSquare } from 'lucide-react';
import { ArticleDetailModal } from './components/ArticleDetailModal';
import { BreakingTicker } from './components/BreakingTicker';
import { EditorialImage } from './components/EditorialImage';
import { Header } from './components/Header';
import { NewsroomModal } from './components/NewsroomModal';
import { INAUGURAL_ARTICLES } from './data/inauguralArticles';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import {
  NEWS_CATEGORIES,
  type Article,
  type BookmarkRecord,
  type NewsCategory,
  type SortMode,
} from './types/news';
import {
  formatRelativeBengaliTime,
  resolveDate,
  toBengaliDigits,
} from './utils/bengali';

const GUEST_BOOKMARKS_KEY = 'diganta_guest_bookmarks';
const THEME_STORAGE_KEY = 'diganta_theme_dark';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [firestoreArticles, setFirestoreArticles] = useState<Article[]>([]);
  const [feedLoaded, setFeedLoaded] = useState(false);

  const [activeCategory, setActiveCategory] = useState<NewsCategory | 'সবগুলো'>('সবগুলো');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('latest');

  const [selectedArticleId, setSelectedArticleId] = useState<string | null>(null);
  const [newsroomState, setNewsroomState] = useState<{
    open: boolean;
    tab: 'publish' | 'manage' | 'bookmarks';
    editingArticle: Article | null;
  }>({ open: false, tab: 'publish', editingArticle: null });

  const [firestoreBookmarks, setFirestoreBookmarks] = useState<BookmarkRecord[]>([]);
  const [guestBookmarks, setGuestBookmarks] = useState<BookmarkRecord[]>(() => {
    try {
      const raw = localStorage.getItem(GUEST_BOOKMARKS_KEY);
      return raw ? (JSON.parse(raw) as BookmarkRecord[]) : [];
    } catch {
      return [];
    }
  });

  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, String(isDark));
    } catch {
      // Ignore storage errors
    }
  }, [isDark]);

  // Auth Readiness Gate & User Profile initialization
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);

      if (currentUser && currentUser.emailVerified) {
        const userRef = doc(db, 'users', currentUser.uid);
        try {
          const snap = await getDoc(userRef);
          if (!snap.exists()) {
            await setDoc(userRef, {
              uid: currentUser.uid,
              displayName: (currentUser.displayName || 'পাঠক').slice(0, 100),
              photoUrl: (currentUser.photoURL || '').slice(0, 500),
              role: 'reader',
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `users/${currentUser.uid}`);
        }
      }
    });
    return unsubscribe;
  }, []);

  // Real-time Published Articles Feed
  useEffect(() => {
    if (!authReady) return;
    const q = query(
      collection(db, 'articles'),
      where('status', '==', 'published'),
      limit(40)
    );
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const docs = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Article, 'id'>),
        }));
        setFirestoreArticles(docs);
        setFeedLoaded(true);
      },
      (err) => {
        setFeedLoaded(true);
        handleFirestoreError(err, OperationType.LIST, 'articles');
      }
    );
    return unsubscribe;
  }, [authReady]);

  // Real-time User Bookmarks (when signed in)
  useEffect(() => {
    if (!authReady || !user) {
      setFirestoreBookmarks([]);
      return;
    }
    const path = `users/${user.uid}/bookmarks`;
    const q = query(
      collection(db, path),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const items = snapshot.docs.map((d) => d.data() as BookmarkRecord);
        setFirestoreBookmarks(items);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, path);
      }
    );
    return unsubscribe;
  }, [authReady, user]);

  // Active Articles: live Firestore articles, falling back to inaugural edition until seeded/published
  const allPublishedArticles = useMemo(() => {
    if (firestoreArticles.length > 0) {
      return firestoreArticles;
    }
    return feedLoaded ? INAUGURAL_ARTICLES : [];
  }, [firestoreArticles, feedLoaded]);

  const activeBookmarks = user ? firestoreBookmarks : guestBookmarks;
  const bookmarkedIds = useMemo(
    () => new Set(activeBookmarks.map((b) => b.articleId)),
    [activeBookmarks]
  );

  // Breaking news items
  const breakingArticles = useMemo(() => {
    const breaking = allPublishedArticles.filter((a) => a.isBreaking);
    return breaking.length > 0 ? breaking : allPublishedArticles.slice(0, 3);
  }, [allPublishedArticles]);

  // Filtered & Sorted articles
  const filteredArticles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = allPublishedArticles.filter((article) => {
      if (activeCategory !== 'সবগুলো' && article.category !== activeCategory) {
        return false;
      }
      if (!q) return true;
      return (
        article.title.toLowerCase().includes(q) ||
        article.subtitle.toLowerCase().includes(q) ||
        article.summary.toLowerCase().includes(q) ||
        article.authorName.toLowerCase().includes(q) ||
        article.tags.some((t) => t.toLowerCase().includes(q))
      );
    });

    return [...list].sort((a, b) => {
      if (sortMode === 'most_read') return b.viewsCount - a.viewsCount;
      if (sortMode === 'most_liked') return b.likesCount - a.likesCount;
      return resolveDate(b.createdAt).getTime() - resolveDate(a.createdAt).getTime();
    });
  }, [allPublishedArticles, activeCategory, searchQuery, sortMode]);

  // Editorial Tiering
  const isDefaultView = activeCategory === 'সবগুলো' && !searchQuery.trim() && sortMode === 'latest';
  const leadArticle = useMemo(() => {
    if (filteredArticles.length === 0) return null;
    if (isDefaultView) {
      return filteredArticles.find((a) => a.isFeatured) ?? filteredArticles[0];
    }
    return filteredArticles[0];
  }, [filteredArticles, isDefaultView]);

  const remainingArticles = useMemo(() => {
    if (!leadArticle) return [];
    return filteredArticles.filter((a) => a.id !== leadArticle.id);
  }, [filteredArticles, leadArticle]);

  const secondaryFeatures = remainingArticles.slice(0, 3);
  const archiveDispatches = remainingArticles.slice(3);

  const mostReadArticles = useMemo(() => {
    return [...allPublishedArticles]
      .sort((a, b) => b.viewsCount - a.viewsCount)
      .slice(0, 5);
  }, [allPublishedArticles]);

  const selectedArticle = useMemo(() => {
    if (!selectedArticleId) return null;
    return allPublishedArticles.find((a) => a.id === selectedArticleId) ?? null;
  }, [allPublishedArticles, selectedArticleId]);

  const handleToggleBookmark = async (article: Article) => {
    const exists = bookmarkedIds.has(article.id);

    if (!user) {
      const updated = exists
        ? guestBookmarks.filter((b) => b.articleId !== article.id)
        : [
            {
              userId: 'guest',
              articleId: article.id,
              title: article.title,
              category: article.category,
              createdAt: new Date().toISOString(),
            },
            ...guestBookmarks,
          ];
      setGuestBookmarks(updated);
      try {
        localStorage.setItem(GUEST_BOOKMARKS_KEY, JSON.stringify(updated));
      } catch {
        // Ignore storage errors
      }
      return;
    }

    const path = `users/${user.uid}/bookmarks/${article.id}`;
    try {
      if (exists) {
        await deleteDoc(doc(db, path));
      } else {
        await setDoc(doc(db, path), {
          userId: user.uid,
          articleId: article.id,
          title: article.title.slice(0, 180),
          category: article.category,
          createdAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, exists ? OperationType.DELETE : OperationType.CREATE, path);
    }
  };

  const handleRemoveBookmarkById = async (articleId: string) => {
    if (!user) {
      const updated = guestBookmarks.filter((b) => b.articleId !== articleId);
      setGuestBookmarks(updated);
      try {
        localStorage.setItem(GUEST_BOOKMARKS_KEY, JSON.stringify(updated));
      } catch {
        // Ignore storage errors
      }
      return;
    }

    const path = `users/${user.uid}/bookmarks/${articleId}`;
    try {
      await deleteDoc(doc(db, path));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FBF9F5] text-[#1C1917] dark:bg-[#11100F] dark:text-[#F5F2EB]">
      <Header
        activeCategory={activeCategory}
        onSelectCategory={(cat) => setActiveCategory(cat)}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        sortMode={sortMode}
        onSortChange={setSortMode}
        user={user}
        bookmarkCount={activeBookmarks.length}
        isDark={isDark}
        onToggleTheme={() => setIsDark((prev) => !prev)}
        onOpenNewsroom={(tab = 'publish') =>
          setNewsroomState({ open: true, tab, editingArticle: null })
        }
      />

      <BreakingTicker
        articles={breakingArticles}
        onSelectArticle={(article) => setSelectedArticleId(article.id)}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-12">
        {!feedLoaded ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8" aria-busy="true">
            <div className="lg:col-span-7 aspect-[16/9] rounded-md bg-stone-200 dark:bg-stone-800" />
            <div className="lg:col-span-5 space-y-4 py-4">
              <div className="h-4 w-32 bg-stone-200 dark:bg-stone-800 rounded" />
              <div className="h-10 w-full bg-stone-200 dark:bg-stone-800 rounded" />
              <div className="h-10 w-4/5 bg-stone-200 dark:bg-stone-800 rounded" />
              <div className="h-20 w-full bg-stone-200 dark:bg-stone-800 rounded" />
            </div>
          </div>
        ) : filteredArticles.length === 0 ? (
          <section className="py-16 text-center space-y-4 border-y border-stone-200 dark:border-stone-800">
            <h1 className="text-2xl font-bold font-editorial text-[#1C1917] dark:text-[#F5F2EB]">
              কোনো সংবাদ খুঁজে পাওয়া যায়নি
            </h1>
            <p className="text-sm text-stone-600 dark:text-stone-400 max-w-md mx-auto">
              আপনার নির্বাচিত বিভাগ বা অনুসন্ধানের সাথে মিলে এমন কোনো প্রতিবেদন এই মুহূর্তে নেই।
            </p>
            <button
              type="button"
              onClick={() => {
                setActiveCategory('সবগুলো');
                setSearchQuery('');
                setSortMode('latest');
              }}
              className="px-5 py-2 text-xs font-medium rounded-md bg-[#1C1917] text-white dark:bg-[#F5F2EB] dark:text-[#11100F] hover:opacity-90"
            >
              সব সংবাদ দেখুন
            </button>
          </section>
        ) : (
          <>
            {/* Tier 1: Lead Story Split */}
            {leadArticle && (
              <section aria-label="প্রধান সংবাদ" className="pb-10 border-b border-stone-200 dark:border-stone-800">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
                  <button
                    type="button"
                    onClick={() => setSelectedArticleId(leadArticle.id)}
                    className="lg:col-span-7 group block text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#991B1B]"
                  >
                    <EditorialImage
                      src={leadArticle.imageUrl}
                      alt={leadArticle.title}
                      category={leadArticle.category}
                      aspectClass="aspect-[16/9] lg:h-full"
                      className="rounded-md"
                    />
                  </button>

                  <div className="lg:col-span-5 flex flex-col justify-between gap-6 py-1">
                    <div className="space-y-4">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                        <span className="font-semibold text-[#991B1B] dark:text-[#FB923C]">
                          {leadArticle.category}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {formatRelativeBengaliTime(leadArticle.createdAt)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {toBengaliDigits(leadArticle.readTimeMinutes)} মিনিট পাঠ
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => setSelectedArticleId(leadArticle.id)}
                        className="text-left group block focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#991B1B]"
                      >
                        <h1 className="text-2xl sm:text-3xl lg:text-[34px] font-bold font-editorial leading-[1.28] text-[#1C1917] dark:text-[#F5F2EB] group-hover:text-[#991B1B] dark:group-hover:text-[#FB923C] transition-colors [text-wrap:balance]">
                          {leadArticle.title}
                        </h1>
                      </button>

                      <p className="text-base text-stone-600 dark:text-stone-300 leading-relaxed line-clamp-4">
                        {leadArticle.summary}
                      </p>
                    </div>

                    <div className="pt-4 border-t border-stone-200 dark:border-stone-800 flex items-center justify-between gap-4">
                      <div className="text-xs text-stone-500 dark:text-stone-400 flex items-center gap-3 tabular-nums">
                        <span>{leadArticle.authorName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          <Eye className="w-3.5 h-3.5" />
                          {toBengaliDigits(leadArticle.viewsCount)}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Heart className="w-3.5 h-3.5" />
                          {toBengaliDigits(leadArticle.likesCount)}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleToggleBookmark(leadArticle)}
                          aria-label="সংবাদ সংরক্ষণ করুন"
                          className={`p-2 rounded-md border transition-colors ${
                            bookmarkedIds.has(leadArticle.id)
                              ? 'border-[#1C1917] bg-[#1C1917] text-white dark:border-[#F5F2EB] dark:bg-[#F5F2EB] dark:text-[#11100F]'
                              : 'border-stone-200 dark:border-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                          }`}
                        >
                          <Bookmark className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedArticleId(leadArticle.id)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md bg-[#1C1917] text-white dark:bg-[#F5F2EB] dark:text-[#11100F] hover:opacity-90 whitespace-nowrap"
                        >
                          <span>বিস্তারিত পড়ুন</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* Tier 2: Secondary Editorial Features */}
            {secondaryFeatures.length > 0 && (
              <section aria-label="বিশেষ প্রতিবেদন" className="pb-10 border-b border-stone-200 dark:border-stone-800 space-y-6">
                <div className="flex items-baseline justify-between">
                  <h2 className="text-xl font-bold font-editorial text-[#1C1917] dark:text-[#F5F2EB]">
                    শীর্ষ প্রতিবেদন
                  </h2>
                  <span className="text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                    মোট {toBengaliDigits(filteredArticles.length)}টি সংবাদ
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                  {secondaryFeatures.map((article) => (
                    <article key={article.id} className="group flex flex-col justify-between gap-4">
                      <div className="space-y-3.5">
                        <button
                          type="button"
                          onClick={() => setSelectedArticleId(article.id)}
                          className="block w-full text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#991B1B]"
                        >
                          <EditorialImage
                            src={article.imageUrl}
                            alt={article.title}
                            category={article.category}
                            aspectClass="aspect-[4/3]"
                            className="rounded-md"
                          />
                        </button>

                        <div className="flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                          <span className="font-semibold text-[#991B1B] dark:text-[#FB923C]">
                            {article.category}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {formatRelativeBengaliTime(article.createdAt)}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => setSelectedArticleId(article.id)}
                          className="block text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#991B1B]"
                        >
                          <h3 className="text-xl font-bold font-editorial leading-snug text-[#1C1917] dark:text-[#F5F2EB] group-hover:text-[#991B1B] dark:group-hover:text-[#FB923C] transition-colors [text-wrap:balance]">
                            {article.title}
                          </h3>
                        </button>

                        <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed line-clamp-3">
                          {article.summary}
                        </p>
                      </div>

                      <div className="pt-3 border-t border-stone-200/80 dark:border-stone-800/80 flex items-center justify-between text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                        <span>
                          {article.authorName} · {toBengaliDigits(article.readTimeMinutes)} মি.
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleToggleBookmark(article)}
                          aria-label="সংরক্ষণ করুন"
                          className={`p-1.5 rounded transition-colors ${
                            bookmarkedIds.has(article.id)
                              ? 'text-[#991B1B] dark:text-[#FB923C]'
                              : 'text-stone-400 hover:text-stone-700 dark:hover:text-stone-200'
                          }`}
                        >
                          <Bookmark
                            className={`w-4 h-4 ${bookmarkedIds.has(article.id) ? 'fill-current' : ''}`}
                          />
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            )}

            {/* Tier 3: Asymmetric Dispatch List + Most Read Sidebar */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-10">
              <div className="lg:col-span-8 space-y-6">
                <h2 className="text-xl font-bold font-editorial text-[#1C1917] dark:text-[#F5F2EB] pb-3 border-b border-stone-200 dark:border-stone-800">
                  আরও সংবাদ ও বিশ্লেষণ
                </h2>

                {archiveDispatches.length === 0 ? (
                  <p className="text-sm text-stone-500 dark:text-stone-400 py-4">
                    এই বিভাগে আরও নতুন প্রতিবেদন যুক্ত করতে &ldquo;বার্তাকক্ষ&rdquo; ব্যবহার করুন।
                  </p>
                ) : (
                  <div className="divide-y divide-stone-200 dark:divide-stone-800">
                    {archiveDispatches.map((article) => (
                      <article
                        key={article.id}
                        className="py-6 first:pt-2 grid grid-cols-1 sm:grid-cols-12 gap-5 items-start group"
                      >
                        <div className="sm:col-span-8 space-y-2.5">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                            <span className="font-semibold text-[#991B1B] dark:text-[#FB923C]">
                              {article.category}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">
                              {formatRelativeBengaliTime(article.createdAt)}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">
                              {toBengaliDigits(article.readTimeMinutes)} মিনিট পাঠ
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => setSelectedArticleId(article.id)}
                            className="block text-left"
                          >
                            <h3 className="text-lg sm:text-xl font-bold font-editorial leading-snug text-[#1C1917] dark:text-[#F5F2EB] group-hover:text-[#991B1B] dark:group-hover:text-[#FB923C] transition-colors [text-wrap:balance]">
                              {article.title}
                            </h3>
                          </button>

                          <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed line-clamp-2">
                            {article.summary}
                          </p>

                          <div className="flex items-center gap-4 pt-1 text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                            <span>{article.authorName}</span>
                            <span className="inline-flex items-center gap-1">
                              <Eye className="w-3.5 h-3.5" />
                              {toBengaliDigits(article.viewsCount)}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Heart className="w-3.5 h-3.5" />
                              {toBengaliDigits(article.likesCount)}
                            </span>
                            <button
                              type="button"
                              onClick={() => void handleToggleBookmark(article)}
                              className="inline-flex items-center gap-1 hover:text-[#1C1917] dark:hover:text-white"
                            >
                              <Bookmark
                                className={`w-3.5 h-3.5 ${bookmarkedIds.has(article.id) ? 'fill-current text-[#991B1B] dark:text-[#FB923C]' : ''}`}
                              />
                              <span>{bookmarkedIds.has(article.id) ? 'সংরক্ষিত' : 'সংরক্ষণ'}</span>
                            </button>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setSelectedArticleId(article.id)}
                          className="sm:col-span-4 w-full block text-left"
                        >
                          <EditorialImage
                            src={article.imageUrl}
                            alt={article.title}
                            category={article.category}
                            aspectClass="aspect-[4/3]"
                            className="rounded-md"
                          />
                        </button>
                      </article>
                    ))}
                  </div>
                )}
              </div>

              {/* Sidebar: Most Read & Newsroom CTA */}
              <aside className="lg:col-span-4 space-y-8">
                <div className="border border-stone-200 dark:border-stone-800 rounded-lg bg-white dark:bg-[#1A1816] p-6 space-y-5">
                  <h2 className="text-lg font-bold font-editorial text-[#1C1917] dark:text-[#F5F2EB] pb-3 border-b border-stone-200 dark:border-stone-800">
                    সর্বাধিক পঠিত
                  </h2>
                  <ol className="divide-y divide-stone-200/80 dark:divide-stone-800/80">
                    {mostReadArticles.map((item, idx) => (
                      <li key={item.id} className="py-3.5 first:pt-0 last:pb-0 flex items-start gap-3.5">
                        <span className="font-mono-num text-lg font-semibold text-stone-400 dark:text-stone-500 tabular-nums shrink-0 leading-tight">
                          {toBengaliDigits(String(idx + 1).padStart(2, '0'))}
                        </span>
                        <div className="space-y-1 min-w-0">
                          <span className="text-xs font-medium text-[#991B1B] dark:text-[#FB923C]">
                            {item.category}
                          </span>
                          <button
                            type="button"
                            onClick={() => setSelectedArticleId(item.id)}
                            className="block text-left text-sm font-semibold font-editorial text-[#1C1917] dark:text-[#F5F2EB] hover:text-[#991B1B] dark:hover:text-[#FB923C] leading-snug"
                          >
                            {item.title}
                          </button>
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="border border-stone-200 dark:border-stone-800 rounded-lg bg-[#F3EFE7] dark:bg-[#1A1816] p-6 space-y-3">
                  <h3 className="text-base font-bold font-editorial text-[#1C1917] dark:text-[#F5F2EB]">
                    স্বাধীন সাংবাদিকতা ও নাগরিক সংবাদ
                  </h3>
                  <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
                    আপনার এলাকার গুরুত্বপূর্ণ খবর, প্রতিবেদন কিংবা মতামত সরাসরি দৈনিক দিগন্তের ডিজিটাল বার্তাকক্ষে প্রকাশ করুন।
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      setNewsroomState({ open: true, tab: 'publish', editingArticle: null })
                    }
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md bg-[#1C1917] text-white dark:bg-[#F5F2EB] dark:text-[#11100F] hover:opacity-90 whitespace-nowrap"
                  >
                    <PenSquare className="w-3.5 h-3.5" />
                    <span>প্রতিবেদন জমা দিন</span>
                  </button>
                </div>
              </aside>
            </section>
          </>
        )}
      </main>

      {/* Clean Broadsheet Footer */}
      <footer className="border-t border-stone-200 dark:border-stone-800 bg-[#F3EFE7] dark:bg-[#1A1816] mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-1">
            <div className="text-lg font-bold font-editorial text-[#1C1917] dark:text-[#F5F2EB]">
              দৈনিক দিগন্ত
            </div>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              © {toBengaliDigits(new Date().getFullYear())} দৈনিক দিগন্ত। সর্বস্বত্ব সংরক্ষিত।
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-stone-600 dark:text-stone-400">
            {NEWS_CATEGORIES.slice(0, 5).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setActiveCategory(cat);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="hover:text-[#1C1917] dark:hover:text-white transition-colors"
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
      </footer>

      {selectedArticle && (
        <ArticleDetailModal
          article={selectedArticle}
          user={user}
          isBookmarked={bookmarkedIds.has(selectedArticle.id)}
          onToggleBookmark={handleToggleBookmark}
          onClose={() => setSelectedArticleId(null)}
          onEditArticle={(art) => {
            setSelectedArticleId(null);
            setNewsroomState({ open: true, tab: 'publish', editingArticle: art });
          }}
        />
      )}

      {newsroomState.open && (
        <NewsroomModal
          initialTab={newsroomState.tab}
          editingArticle={newsroomState.editingArticle}
          user={user}
          bookmarks={activeBookmarks}
          allPublishedArticles={allPublishedArticles}
          onOpenArticleById={(id) => setSelectedArticleId(id)}
          onRemoveBookmark={handleRemoveBookmarkById}
          onClose={() =>
            setNewsroomState({ open: false, tab: 'publish', editingArticle: null })
          }
        />
      )}
    </div>
  );
}
