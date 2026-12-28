import type { ForumTypeString } from "@/lib/instanceSettings";
import { accessFilterMultiple, accessFilterSingle } from "@/lib/utils/schemaUtils";
import { documentIsNotDeleted } from "@/lib/vulcan-users/permissions";
import { createAnonymousContext } from "@/server/vulcan-lib/createContexts";

async function loadUsersMinimumInfo(
  userId: string | null | undefined,
  context: ResolverContext,
): Promise<UsersMinimumInfo | null> {
  if (!userId) return null;
  const rawUser = await context.loaders.Users.load(userId);
  const filteredUser = await accessFilterSingle(null, "Users", rawUser, context);
  if (!filteredUser?._id || !filteredUser.createdAt || !filteredUser.slug || !filteredUser.displayName) return null;
  return {
    __typename: "User",
    _id: filteredUser._id,
    slug: filteredUser.slug,
    createdAt: filteredUser.createdAt.toISOString(),
    username: filteredUser.username ?? null,
    displayName: filteredUser.displayName,
    profileImageId: filteredUser.profileImageId ?? null,
    karma: filteredUser.karma ?? 0,
    afKarma: filteredUser.afKarma ?? 0,
    deleted: filteredUser.deleted ?? false,
    isAdmin: filteredUser.isAdmin ?? false,
    htmlBio: filteredUser.biography?.html || "",
    postCount: filteredUser.postCount ?? 0,
    commentCount: filteredUser.commentCount ?? 0,
    sequenceCount: filteredUser.sequenceCount ?? 0,
    afPostCount: filteredUser.afPostCount ?? 0,
    afCommentCount: filteredUser.afCommentCount ?? 0,
    tagRevisionCount: filteredUser.tagRevisionCount ?? 0,
    reviewedByUserId: filteredUser.reviewedByUserId ?? null,
  };
}

export async function loadCurrentSpotlight(forumType: ForumTypeString): Promise<SpotlightDisplay | null> {
  const context = createAnonymousContext({ forumType });
  const rawSpotlight = await context.Spotlights.findOne(
    { draft: false, deletedDraft: false, lastPromotedAt: { $lt: new Date() } },
    { sort: { lastPromotedAt: -1, position: 1 } },
  );
  const spotlight = await accessFilterSingle(null, "Spotlights", rawSpotlight, context);
  if (
    !spotlight?._id
    || !spotlight.documentId
    || !spotlight.documentType
    || spotlight.draft === undefined
    || spotlight.deletedDraft === undefined
    || spotlight.position === undefined
    || !spotlight.lastPromotedAt
    || spotlight.duration === undefined
    || spotlight.showAuthor === undefined
    || spotlight.imageFade === undefined
  ) {
    return null;
  }

  let post: SpotlightDisplay["post"] = null;
  let sequence: SpotlightDisplay["sequence"] = null;
  let tag: SpotlightDisplay["tag"] = null;

  if (spotlight.documentType === "Post") {
    const rawPost = await context.loaders.Posts.load(spotlight.documentId);
    const filteredPost = await accessFilterSingle(null, "Posts", rawPost, context);
    if (filteredPost?._id && filteredPost.slug && filteredPost.title) {
      const [user, rawReviewsByPost] = await Promise.all([
        rawPost && documentIsNotDeleted(null, rawPost) ? loadUsersMinimumInfo(filteredPost.userId, context) : Promise.resolve(null),
        context.repos.comments.getPostReviews([filteredPost._id], 2, 10),
      ]);
      const filteredReviews = await accessFilterMultiple(null, "Comments", rawReviewsByPost[0] ?? [], context);
      const reviews = filteredReviews
        .filter((review): review is typeof review & { _id: string } => typeof review._id === "string")
        .map((review) => ({ __typename: "Comment" as const, _id: review._id }));
      post = {
        __typename: "Post",
        _id: filteredPost._id,
        slug: filteredPost.slug,
        title: filteredPost.title,
        user,
        reviews,
      };
    }
  } else if (spotlight.documentType === "Sequence") {
    const rawSequence = await context.loaders.Sequences.load(spotlight.documentId);
    const filteredSequence = await accessFilterSingle(null, "Sequences", rawSequence, context);
    if (filteredSequence?._id && filteredSequence.title) {
      const user = filteredSequence.userId ? await loadUsersMinimumInfo(filteredSequence.userId, context) : null;
      sequence = {
        __typename: "Sequence",
        _id: filteredSequence._id,
        title: filteredSequence.title,
        user,
      };
    }
  } else if (spotlight.documentType === "Tag") {
    const rawTag = await context.loaders.Tags.load(spotlight.documentId);
    const filteredTag = await accessFilterSingle(null, "Tags", rawTag, context);
    if (filteredTag?._id && filteredTag.name && filteredTag.slug) {
      const user = filteredTag.userId ? await loadUsersMinimumInfo(filteredTag.userId, context) : null;
      tag = {
        __typename: "Tag",
        _id: filteredTag._id,
        name: filteredTag.name,
        slug: filteredTag.slug,
        user,
      };
    }
  }

  return {
    __typename: "Spotlight",
    _id: spotlight._id,
    documentId: spotlight.documentId,
    documentType: spotlight.documentType,
    spotlightImageId: spotlight.spotlightImageId ?? null,
    spotlightDarkImageId: spotlight.spotlightDarkImageId ?? null,
    spotlightSplashImageUrl: spotlight.spotlightSplashImageUrl ?? null,
    draft: spotlight.draft,
    deletedDraft: spotlight.deletedDraft,
    position: spotlight.position,
    lastPromotedAt: spotlight.lastPromotedAt.toISOString(),
    customTitle: spotlight.customTitle ?? null,
    customSubtitle: spotlight.customSubtitle ?? null,
    subtitleUrl: spotlight.subtitleUrl ?? null,
    headerTitle: spotlight.headerTitle ?? null,
    headerTitleLeftColor: spotlight.headerTitleLeftColor ?? null,
    headerTitleRightColor: spotlight.headerTitleRightColor ?? null,
    duration: spotlight.duration,
    showAuthor: spotlight.showAuthor,
    imageFade: spotlight.imageFade,
    imageFadeColor: spotlight.imageFadeColor ?? null,
    post,
    sequence,
    tag,
    description: spotlight.description
      ? { __typename: "Revision", html: spotlight.description.html ?? null }
      : null,
  };
}
