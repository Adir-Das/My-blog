# Security Specification — Dainik Diganta News Portal

## 1. Data Invariants
1. **Article Identity Integrity**: An article cannot be created with an `authorId` different from `request.auth.uid`, and `authorId` and `createdAt` are immutable after creation.
2. **Publication Privacy**: Draft articles (`status == 'draft'`) can only be read or listed by their `authorId` or a verified admin (`isAdmin()`). Public visitors can only read/list `status == 'published'` articles.
3. **Comment Master Gate**: A comment cannot exist under `/articles/{articleId}/comments/{commentId}` unless `/articles/{articleId}` exists and is `published`, and its `commentsCount` is incremented atomically in the same batch.
4. **Like Atomicity**: Creating or deleting `/articles/{articleId}/likes/{userId}` must belong to `userId == request.auth.uid` and atomically increment/decrement the parent article's `likesCount` by exactly `1`.
5. **PII & Role Isolation**: Users cannot self-assign admin roles in `/users/{userId}`, and user profile documents are strictly readable only by the owner or admin.
6. **Temporal Integrity**: All `createdAt` and `updatedAt` timestamps must match `request.time`.

## 2. Dirty Dozen Adversarial Payloads
1. **Identity Spoofing on Article Create**: `authorId: "someone_else"` when `auth.uid == "user_1"` -> `PERMISSION_DENIED`.
2. **Ghost Field / Shadow Update**: Updating an article with `{ title: "New", isVerified: true }` -> `PERMISSION_DENIED`.
3. **Unverified Email Write**: Creating an article or comment when `token.email_verified == false` -> `PERMISSION_DENIED`.
4. **Email Spoofing Admin Bypass**: Setting `token.email == "s.dadir2015@gmail.com"` with `email_verified: false` -> `PERMISSION_DENIED`.
5. **Draft Scraping List Query**: Unauthenticated `list` on `/articles` without `where('status', '==', 'published')` -> `PERMISSION_DENIED`.
6. **ID Poisoning**: Creating `/articles/{1500_char_id}` -> `PERMISSION_DENIED`.
7. **Orphan Comment Create**: Creating comment under `/articles/nonexistent/comments/c1` -> `PERMISSION_DENIED`.
8. **Non-Atomic Like Inflation**: Updating `likesCount` from `5` to `500` directly on `/articles/{id}` -> `PERMISSION_DENIED`.
9. **Immortal Field Tampering**: Updating `createdAt` or `authorId` on an existing article -> `PERMISSION_DENIED`.
10. **Self-Assigned Admin Role**: Creating `/users/{uid}` with `role: "admin"` -> `PERMISSION_DENIED`.
11. **Cross-User Bookmark Theft**: Reading or writing `/users/otherUid/bookmarks/art1` -> `PERMISSION_DENIED`.
12. **Client Timestamp Forgery**: Creating an article with backdated `createdAt` (`!= request.time`) -> `PERMISSION_DENIED`.
