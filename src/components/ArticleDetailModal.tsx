import { useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  Bookmark,
  Check,
  Eye,
  Heart,
  MessageSquare,
  Share2,
  Trash2,
  Type,
  X,
} from 'lucide-react';
import { ADMIN_EMAIL, db, handleFirestoreError, OperationType, signInWithGoogle } from '../firebase';
import { ARTICLE_CONSTRAINTS, type Article, type ArticleComment } from '../types/news';
import { formatBengaliDate, formatRelativeBengaliTime, toBengaliDigits } from '../utils/bengali';
import { EditorialImage } from './EditorialImage';

interface ArticleDetailModalProps {
  article: Article;
  user: User | null;
  isBookmarked: boolean;
  onToggleBookmark: (article: Article) => Promise<void>;
  onClose: () => void;
  onEditArticle?: (article: Article) => void;
}

export function ArticleDetailModal({
  article,
  user,
  isBookmarked,
  onToggleBookmark,
  onClose,
  onEditArticle,
}: ArticleDetailModalProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const viewedIdsRef = useRef<Set<string>>(new Set());

  const [scrollProgress, setScrollProgress] = useState(0);
  const [largeFont, setLargeFont] = useState(false);
  const [copied, setCopied] = useState(false);

  const [hasLiked, setHasLiked] = useState(false);
  const [likePending, setLikePending] = useState(false);

  const [comments, setComments] = useState<ArticleComment[]>([]);
  const [commentBody, setCommentBody] = useState('');
  const [commentPending, setCommentPending] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState('');

  const isAdmin = Boolean(user?.email === ADMIN_EMAIL && user?.emailVerified);
  const canEdit = Boolean(user && !article.isInauguralPreview && (isAdmin || user.uid === article.authorId));

  // Close on Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  // Increment view count once per opened Firestore article session when signed in
  useEffect(() => {
    if (!user || !user.emailVerified || article.isInauguralPreview) return;
    if (viewedIdsRef.current.has(article.id)) return;
    viewedIdsRef.current.add(article.id);

    const articleRef = doc(db, 'articles', article.id);
    updateDoc(articleRef, { viewsCount: increment(1) }).catch(() => {
      // Non-critical telemetry; avoid crashing reader view
    });
  }, [article.id, article.isInauguralPreview, user]);

  // Check if current signed-in user liked this Firestore article
  useEffect(() => {
    let cancelled = false;
    if (!user || article.isInauguralPreview) {
      setHasLiked(false);
      return;
    }

    const likeRef = doc(db, 'articles', article.id, 'likes', user.uid);
    getDoc(likeRef)
      .then((snap) => {
        if (!cancelled) setHasLiked(snap.exists());
      })
      .catch((err) => {
        handleFirestoreError(err, OperationType.GET, `articles/${article.id}/likes/${user.uid}`);
      });

    return () => {
      cancelled = true;
    };
  }, [article.id, article.isInauguralPreview, user]);

  // Subscribe to real-time comments for Firestore-backed articles
  useEffect(() => {
    if (article.isInauguralPreview) {
      setComments([]);
      return;
    }
    const commentsPath = `articles/${article.id}/comments`;
    const q = query(
      collection(db, commentsPath),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ArticleComment, 'id'>),
        }));
        setComments(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, commentsPath);
      }
    );
    return unsubscribe;
  }, [article.id, article.isInauguralPreview]);

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const maxScroll = el.scrollHeight - el.clientHeight;
    if (maxScroll <= 0) {
      setScrollProgress(0);
      return;
    }
    setScrollProgress(Math.min(100, Math.round((el.scrollTop / maxScroll) * 100)));
  };

  const handleToggleLike = async () => {
    setFeedbackMessage('');
    if (article.isInauguralPreview) {
      setFeedbackMessage('এই প্রাথমিক সংস্করণের সংবাদে লাইক দিতে বার্তাকক্ষ থেকে ডাটাবেসে সংরক্ষণ করুন অথবা নতুন সংবাদ প্রকাশ করুন।');
      return;
    }
    if (!user) {
      try {
        await signInWithGoogle();
      } catch {
        setFeedbackMessage('লাইক দিতে গুগল অ্যাকাউন্ট দিয়ে লগইন করুন।');
      }
      return;
    }
    if (likePending) return;
    setLikePending(true);

    const articleRef = doc(db, 'articles', article.id);
    const likeRef = doc(db, 'articles', article.id, 'likes', user.uid);
    const batch = writeBatch(db);

    try {
      if (hasLiked) {
        batch.delete(likeRef);
        batch.update(articleRef, { likesCount: increment(-1) });
        await batch.commit();
        setHasLiked(false);
      } else {
        batch.set(likeRef, {
          articleId: article.id,
          userId: user.uid,
          createdAt: serverTimestamp(),
        });
        batch.update(articleRef, { likesCount: increment(1) });
        await batch.commit();
        setHasLiked(true);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `articles/${article.id}/likes/${user.uid}`);
    } finally {
      setLikePending(false);
    }
  };

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedbackMessage('');

    const trimmed = commentBody.trim();
    if (trimmed.length < ARTICLE_CONSTRAINTS.COMMENT_MIN) {
      setFeedbackMessage('মন্তব্য অন্তত ২ অক্ষরের হতে হবে।');
      return;
    }
    if (trimmed.length > ARTICLE_CONSTRAINTS.COMMENT_MAX) {
      setFeedbackMessage('মন্তব্য সর্বোচ্চ ১০০০ অক্ষরের মধ্যে হতে হবে।');
      return;
    }
    if (article.isInauguralPreview) {
      setFeedbackMessage('প্রাথমিক সংস্করণের নমুনা সংবাদে মন্তব্য করতে বার্তাকক্ষ থেকে ডাটাবেসে সিড করুন।');
      return;
    }
    if (!user) {
      await signInWithGoogle();
      return;
    }

    setCommentPending(true);
    try {
      const commentRef = doc(collection(db, 'articles', article.id, 'comments'));
      const articleRef = doc(db, 'articles', article.id);
      const batch = writeBatch(db);

      batch.set(commentRef, {
        articleId: article.id,
        authorId: user.uid,
        authorName: (user.displayName || 'পাঠক').slice(0, 100),
        authorPhoto: (user.photoURL || '').slice(0, 500),
        body: trimmed,
        createdAt: serverTimestamp(),
      });
      batch.update(articleRef, {
        commentsCount: increment(1),
      });

      await batch.commit();
      setCommentBody('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `articles/${article.id}/comments`);
    } finally {
      setCommentPending(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!user) return;
    const path = `articles/${article.id}/comments/${commentId}`;
    try {
      await deleteDoc(doc(db, path));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setFeedbackMessage('লিঙ্ক কপি করা যায়নি।');
    }
  };

  const paragraphs = article.content
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-0 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="article-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-4xl h-full sm:h-[92vh] bg-[#FBF9F5] dark:bg-[#141210] sm:rounded-xl border border-stone-200 dark:border-stone-800 flex flex-col overflow-hidden shadow-2xl">
        {/* Reading Progress Bar */}
        <div className="h-1 w-full bg-stone-200 dark:bg-stone-800 shrink-0">
          <div
            className="h-full bg-[#991B1B] dark:bg-[#EA580C] transition-[width] duration-150"
            style={{ width: `${scrollProgress}%` }}
          />
        </div>

        {/* Sticky Reader Bar */}
        <div className="px-5 sm:px-8 py-3.5 border-b border-stone-200 dark:border-stone-800 flex items-center justify-between gap-4 bg-[#FBF9F5] dark:bg-[#141210] shrink-0">
          <div className="flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400 truncate">
            <span className="font-semibold text-[#991B1B] dark:text-[#FB923C]">{article.category}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{formatBengaliDate(article.createdAt)}</span>
            <span aria-hidden="true" className="hidden sm:inline">·</span>
            <span className="hidden sm:inline tabular-nums">
              {toBengaliDigits(article.readTimeMinutes)} মিনিট পাঠ
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {canEdit && onEditArticle && (
              <button
                type="button"
                onClick={() => onEditArticle(article)}
                className="px-3 py-1.5 text-xs font-medium rounded-md border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 whitespace-nowrap"
              >
                সম্পাদনা করুন
              </button>
            )}
            <button
              type="button"
              onClick={() => setLargeFont((prev) => !prev)}
              aria-label="অক্ষরের আকার পরিবর্তন করুন"
              title="অক্ষরের আকার পরিবর্তন করুন"
              className={`p-2 rounded-md border text-xs flex items-center gap-1 transition-colors ${
                largeFont
                  ? 'border-[#991B1B] text-[#991B1B] dark:border-[#EA580C] dark:text-[#FB923C]'
                  : 'border-stone-200 dark:border-stone-800 text-stone-600 dark:text-stone-300'
              }`}
            >
              <Type className="w-4 h-4" />
            </button>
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

        {/* Scrollable Editorial Article Content */}
        <div
          ref={scrollContainerRef}
          onScroll={handleScroll}
          className="flex-1 overflow-y-auto px-5 sm:px-10 py-8"
        >
          <article className="max-w-2xl mx-auto space-y-6">
            <header className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                <span className="font-semibold text-[#991B1B] dark:text-[#FB923C]">
                  {article.category}
                </span>
                <span aria-hidden="true">·</span>
                <span>প্রতিবেদক: {article.authorName}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{formatRelativeBengaliTime(article.createdAt)}</span>
              </div>

              <h1
                id="article-modal-title"
                className="text-2xl sm:text-4xl font-bold font-editorial leading-snug text-[#1C1917] dark:text-[#F5F2EB] [text-wrap:balance]"
              >
                {article.title}
              </h1>

              {article.subtitle && (
                <p className="text-base sm:text-lg text-stone-600 dark:text-stone-300 leading-relaxed">
                  {article.subtitle}
                </p>
              )}

              <div className="pt-4 border-t border-stone-200 dark:border-stone-800 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-5 text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                  <span className="inline-flex items-center gap-1.5">
                    <Eye className="w-4 h-4" />
                    {toBengaliDigits(article.viewsCount)} পাঠক
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Heart className="w-4 h-4" />
                    {toBengaliDigits(article.likesCount)} পছন্দ
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <MessageSquare className="w-4 h-4" />
                    {toBengaliDigits(
                      article.isInauguralPreview ? article.commentsCount : comments.length || article.commentsCount
                    )}{' '}
                    মন্তব্য
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleToggleLike}
                    disabled={likePending}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                      hasLiked
                        ? 'border-[#991B1B] bg-[#991B1B]/10 text-[#991B1B] dark:border-[#EA580C] dark:bg-[#EA580C]/15 dark:text-[#FB923C]'
                        : 'border-stone-200 dark:border-stone-800 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800'
                    }`}
                  >
                    <Heart className={`w-3.5 h-3.5 ${hasLiked ? 'fill-current' : ''}`} />
                    <span>{hasLiked ? 'পছন্দ করেছেন' : 'পছন্দ'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void onToggleBookmark(article)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                      isBookmarked
                        ? 'border-[#1C1917] bg-[#1C1917] text-white dark:border-[#F5F2EB] dark:bg-[#F5F2EB] dark:text-[#11100F]'
                        : 'border-stone-200 dark:border-stone-800 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800'
                    }`}
                  >
                    <Bookmark className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-current' : ''}`} />
                    <span>{isBookmarked ? 'সংরক্ষিত' : 'সংরক্ষণ'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleShare}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-stone-200 dark:border-stone-800 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
                    <span>{copied ? 'কপি হয়েছে' : 'শেয়ার'}</span>
                  </button>
                </div>
              </div>
            </header>

            {feedbackMessage && (
              <div className="p-3.5 text-xs rounded-md border border-stone-300 dark:border-stone-700 bg-stone-100 dark:bg-stone-900 text-stone-700 dark:text-stone-300">
                {feedbackMessage}
              </div>
            )}

            {/* Lead Photo & Caption */}
            <figure className="space-y-2">
              <EditorialImage
                src={article.imageUrl}
                alt={article.title}
                category={article.category}
                aspectClass="aspect-[16/9]"
                className="rounded-md"
              />
              {article.imageCaption && (
                <figcaption className="text-xs italic text-stone-500 dark:text-stone-400 font-editorial">
                  {article.imageCaption}
                </figcaption>
              )}
            </figure>

            {/* Body Prose with Editorial Drop Cap */}
            <div
              className={`space-y-5 text-[#292524] dark:text-[#E7E5E4] ${
                largeFont ? 'text-lg leading-[1.9]' : 'text-[16px] leading-[1.85]'
              }`}
            >
              {paragraphs.map((paragraph, idx) => (
                <p
                  key={idx}
                  className={
                    idx === 0
                      ? 'first-letter:text-4xl first-letter:font-editorial first-letter:font-bold first-letter:float-left first-letter:mr-2.5 first-letter:leading-none first-letter:text-[#991B1B] dark:first-letter:text-[#FB923C]'
                      : ''
                  }
                >
                  {paragraph}
                </p>
              ))}
            </div>

            {/* Unboxed Topical Tags */}
            {article.tags.length > 0 && (
              <div className="pt-5 border-t border-stone-200 dark:border-stone-800 flex flex-wrap items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                <span className="font-semibold text-stone-700 dark:text-stone-300">বিষয়সমূহ:</span>
                {article.tags.map((tag, idx) => (
                  <span key={tag} className="inline-flex items-center gap-2">
                    <span>#{tag}</span>
                    {idx < article.tags.length - 1 && <span aria-hidden="true">·</span>}
                  </span>
                ))}
              </div>
            )}

            {/* Dynamic Comments Section */}
            <section className="pt-8 border-t border-stone-200 dark:border-stone-800 space-y-6">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold font-editorial text-[#1C1917] dark:text-[#F5F2EB]">
                  পাঠকের মতামত ({toBengaliDigits(comments.length)})
                </h2>
              </div>

              <form onSubmit={handleSubmitComment} className="space-y-3">
                <textarea
                  value={commentBody}
                  onChange={(e) => setCommentBody(e.target.value)}
                  maxLength={ARTICLE_CONSTRAINTS.COMMENT_MAX}
                  rows={3}
                  placeholder={
                    user
                      ? 'এই সংবাদ সম্পর্কে আপনার সুচিন্তিত মতামত লিখুন...'
                      : 'মন্তব্য লিখতে গুগল দিয়ে লগইন করুন...'
                  }
                  className="w-full p-3.5 text-sm rounded-md border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1A1816] text-[#1C1917] dark:text-[#F5F2EB] placeholder:text-stone-400 focus:outline-none focus:border-[#991B1B] dark:focus:border-[#EA580C]"
                />
                <div className="flex items-center justify-between gap-4">
                  <span className="text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                    {toBengaliDigits(commentBody.length)} / {toBengaliDigits(ARTICLE_CONSTRAINTS.COMMENT_MAX)}
                  </span>
                  {user ? (
                    <button
                      type="submit"
                      disabled={commentPending}
                      className="px-4 py-2 text-xs font-medium rounded-md bg-[#1C1917] text-white dark:bg-[#F5F2EB] dark:text-[#11100F] hover:opacity-90 disabled:opacity-50 whitespace-nowrap"
                    >
                      {commentPending ? 'প্রকাশ হচ্ছে...' : 'মন্তব্য প্রকাশ করুন'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void signInWithGoogle()}
                      className="px-4 py-2 text-xs font-medium rounded-md bg-[#991B1B] text-white dark:bg-[#EA580C] hover:opacity-90 whitespace-nowrap"
                    >
                      মন্তব্য করতে লগইন করুন
                    </button>
                  )}
                </div>
              </form>

              {comments.length === 0 ? (
                <p className="text-sm text-stone-500 dark:text-stone-400 py-4 border-t border-stone-200/70 dark:border-stone-800/70">
                  এখনো কোনো মন্তব্য নেই। প্রথম মন্তব্যটি আপনিই করুন।
                </p>
              ) : (
                <div className="divide-y divide-stone-200 dark:divide-stone-800">
                  {comments.map((comment) => {
                    const canDelete = Boolean(
                      user && (user.uid === comment.authorId || isAdmin)
                    );
                    return (
                      <div key={comment.id} className="py-4 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-xs text-stone-600 dark:text-stone-400">
                            <span className="font-semibold text-[#1C1917] dark:text-[#F5F2EB]">
                              {comment.authorName}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">
                              {formatRelativeBengaliTime(comment.createdAt)}
                            </span>
                          </div>
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => void handleDeleteComment(comment.id)}
                              aria-label="মন্তব্য মুছুন"
                              className="p-1.5 text-stone-400 hover:text-[#991B1B] dark:hover:text-[#F87171] transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        <p className="text-sm text-stone-700 dark:text-stone-300 leading-relaxed whitespace-pre-line">
                          {comment.body}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </article>
        </div>
      </div>
    </div>
  );
}
