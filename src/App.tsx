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
import { ArrowUpRight, Bookmark, Eye, Heart } from 'lucide-react';
import { ArticleDetailModal } from './components/ArticleDetailModal';
import { BreakingTicker } from './components/BreakingTicker';
import { EditorialImage } from './components/EditorialImage';
import { Header } from './components/Header';
import { HomepageSections } from './components/HomepageSections';
import { NewsroomModal, type NewsroomTab } from './components/NewsroomModal';
import { INAUGURAL_ARTICLES } from './data/inauguralArticles';
import { ADMIN_EMAIL, auth, db, handleFirestoreError, OperationType } from './firebase';
import {
  DEFAULT_HOMEPAGE_SECTIONS,
  NEWS_CATEGORIES,
  type Article,
  type BookmarkRecord,
  type HomepageSectionConfig,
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
const SECTIONS_PREVIEW_KEY = 'diganta_sections_preview';

function mergeSectionsWithDefaults(
  saved: HomepageSectionConfig[] | undefined
): HomepageSectionConfig[] {
  if (!Array.isArray(saved) || saved.length === 0) {
    return DEFAULT_HOMEPAGE_SECTIONS;
  }
  const knownIds = new Set(DEFAULT_HOMEPAGE_SECTIONS.map((d) => d.id));
  const validSaved = saved.filter((s) => s && knownIds.has(s.id));
  const savedIds = new Set(validSaved.map((s) => s.id));
  const missing = DEFAULT_HOMEPAGE_SECTIONS.filter((d) => !savedIds.has(d.id));
  return [...validSaved, ...missing];
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [firestoreArticles, setFirestoreArticles] = useState<Article[]>([]);
  const [feedLoaded, setFeedLoaded] = useState(false);

  const [sectionsConfig, setSectionsConfig] = useState<HomepageSectionConfig[]>(() => {
    try {
      const raw = localStorage.getItem(SECTIONS_PREVIEW_KEY);
      if (raw) {
        return mergeSectionsWithDefaults(JSON.parse(raw) as HomepageSectionConfig[]);
      }
    } catch {
      // Ignore storage error
    }
    return DEFAULT_HOMEPAGE_SECTIONS;
  });
  const [savingSections, setSavingSections] = useState(false);

  const [activeCategory, setActiveCategory] = useState<NewsCategory | 'সবগুলো'>('সবগুলো');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('latest');

  const [selectedArticleId, setSelectedArticleId] = useState<string | null>(null);
  const [newsroomState, setNewsroomState] = useState<{
    open: boolean;
    tab: NewsroomTab;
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

  const isAdmin = Boolean(user?.email === ADMIN_EMAIL && user?.emailVerified);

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

  // Real-time Homepage Sections Layout Listener
  useEffect(() => {
    if (!authReady) return;
    const configRef = doc(db, 'siteConfig', 'homepage');
    const unsubscribe = onSnapshot(
      configRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as { sections?: HomepageSectionConfig[] };
          setSectionsConfig(mergeSectionsWithDefaults(data.sections));
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, 'siteConfig/homepage');
      }
    );
    return unsubscribe;
  }, [authReady]);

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

  const breakingArticles = useMemo(() => {
    const breaking = allPublishedArticles.filter((a) => a.isBreaking);
    return breaking.length > 0 ? breaking : allPublishedArticles.slice(0, 3);
  }, [allPublishedArticles]);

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

  const isDefaultHomeView =
    activeCategory === 'সবগুলো' && !searchQuery.trim() && sortMode === 'latest';

  const mostReadArticles = useMemo(() => {
    return [...allPublishedArticles]
      .sort((a, b) => b.viewsCount - a.viewsCount)
      .slice(0, 5);
  }, [allPublishedArticles]);

  const selectedArticle = useMemo(() => {
    if (!selectedArticleId) return null;
    return allPublishedArticles.find((a) => a.id === selectedArticleId) ?? null;
  }, [allPublishedArticles, selectedArticleId]);

  const handleUpdateSections = async (next: HomepageSectionConfig[]) => {
    setSectionsConfig(next);
    try {
      localStorage.setItem(SECTIONS_PREVIEW_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage error
    }

    if (!isAdmin || !user) return;
    setSavingSections(true);
    try {
      await setDoc(doc(db, 'siteConfig', 'homepage'), {
        sections: next.map((s) => ({
          id: s.id,
          title: s.title.slice(0, 100),
          subtitle: s.subtitle.slice(0, 200),
          enabled: Boolean(s.enabled),
        })),
        updatedBy: user.uid,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'siteConfig/homepage');
    } finally {
      setSavingSections(false);
    }
  };

  const handleResetSections = async () => {
    await handleUpdateSections(DEFAULT_HOMEPAGE_SECTIONS);
  };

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

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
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
        ) : isDefaultHomeView ? (
          <HomepageSections
            sectionsConfig={sectionsConfig}
            articles={filteredArticles}
            mostReadArticles={mostReadArticles}
            bookmarkedIds={bookmarkedIds}
            onSelectArticle={(id) => setSelectedArticleId(id)}
            onSelectCategory={(cat) => setActiveCategory(cat)}
            onToggleBookmark={handleToggleBookmark}
            onOpenNewsroom={(tab) =>
              setNewsroomState({ open: true, tab, editingArticle: null })
            }
          />
        ) : (
          /* Focused Filtered / Search / Sorted View */
          <div className="space-y-8">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-stone-200 dark:border-stone-800">
              <div>
                <h1 className="text-2xl font-bold font-editorial text-[#1C1917] dark:text-[#F5F2EB]">
                  {activeCategory === 'সবগুলো' ? 'অনুসন্ধান ও বাছাইকৃত সংবাদ' : activeCategory}
                </h1>
                <p className="text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                  মোট {toBengaliDigits(filteredArticles.length)}টি প্রতিবেদন পাওয়া গেছে
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveCategory('সবগুলো');
                  setSearchQuery('');
                  setSortMode('latest');
                }}
                className="px-4 py-1.5 text-xs font-medium rounded-md border border-stone-200 dark:border-stone-800 hover:bg-stone-100 dark:hover:bg-stone-800"
              >
                প্রচ্ছদে ফিরে যান
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {filteredArticles.map((article) => (
                <article key={article.id} className="group flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <button
                      type="button"
                      onClick={() => setSelectedArticleId(article.id)}
                      className="block w-full text-left"
                    >
                      <EditorialImage
                        src={article.imageUrl}
                        alt={article.title}
                        category={article.category}
                        aspectClass="aspect-[4/3]"
                        className="rounded-md"
                      />
                    </button>
                    <div className="flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                      <span className="font-semibold text-[#991B1B] dark:text-[#FB923C]">
                        {article.category}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{formatRelativeBengaliTime(article.createdAt)}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedArticleId(article.id)}
                      className="block text-left"
                    >
                      <h2 className="text-xl font-bold font-editorial leading-snug text-[#1C1917] dark:text-[#F5F2EB] group-hover:text-[#991B1B] dark:group-hover:text-[#FB923C] transition-colors [text-wrap:balance]">
                        {article.title}
                      </h2>
                    </button>
                    <p className="text-sm text-stone-600 dark:text-stone-300 line-clamp-3 leading-relaxed">
                      {article.summary}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-stone-200/80 dark:border-stone-800 flex items-center justify-between text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                    <div className="flex items-center gap-3">
                      <span className="inline-flex items-center gap-1">
                        <Eye className="w-3.5 h-3.5" />
                        {toBengaliDigits(article.viewsCount)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Heart className="w-3.5 h-3.5" />
                        {toBengaliDigits(article.likesCount)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleToggleBookmark(article)}
                        aria-label="সংরক্ষণ করুন"
                        className={`p-1 rounded ${
                          bookmarkedIds.has(article.id)
                            ? 'text-[#991B1B] dark:text-[#FB923C]'
                            : 'text-stone-400 hover:text-stone-700 dark:hover:text-stone-200'
                        }`}
                      >
                        <Bookmark
                          className={`w-4 h-4 ${bookmarkedIds.has(article.id) ? 'fill-current' : ''}`}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedArticleId(article.id)}
                        className="inline-flex items-center gap-1 font-medium text-[#1C1917] dark:text-[#F5F2EB] hover:underline"
                      >
                        <span>পড়ুন</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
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
            {NEWS_CATEGORIES.map((cat) => (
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
          sectionsConfig={sectionsConfig}
          savingSections={savingSections}
          onUpdateSections={handleUpdateSections}
          onResetSections={handleResetSections}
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
