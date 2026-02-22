import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

// Get or create a conversation between two users
export const getOrCreateConversation = mutation({
  args: {
    currentUserId: v.id("users"),
    otherUserId: v.id("users"),
  },
  handler: async (ctx, args) => {
    const allConversations = await ctx.db.query("conversations").collect();

    const existing = allConversations.find((conv) => {
      const p = conv.participants;
      return (
        p.length === 2 &&
        p.includes(args.currentUserId) &&
        p.includes(args.otherUserId)
      );
    });

    if (existing) return existing._id;

    const conversationId = await ctx.db.insert("conversations", {
      participants: [args.currentUserId, args.otherUserId],
      lastMessageTime: Date.now(),
    });

    return conversationId;
  },
});

// Get all conversations for current user (for sidebar)
export const getUserConversations = query({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const allConversations = await ctx.db.query("conversations").collect();

    const userConversations = allConversations.filter((conv) =>
      conv.participants.includes(args.userId)
    );

    userConversations.sort((a, b) => b.lastMessageTime - a.lastMessageTime);

    const result = await Promise.all(
      userConversations.map(async (conv) => {
        const otherId = conv.participants.find((p) => p !== args.userId)!;
        // Fresh fetch of otherUser so isOnline is always current
        const otherUser = await ctx.db.get(otherId);

        const messages = await ctx.db
          .query("messages")
          .withIndex("by_conversation", (q) =>
            q.eq("conversationId", conv._id)
          )
          .collect();

        const lastMessage = messages[messages.length - 1] ?? null;

        return {
          ...conv,
          otherUser,
          lastMessage,
        };
      })
    );

    return result;
  },
});

// Get a single conversation with fresh otherUser data
export const getConversationById = query({
  args: {
    conversationId: v.id("conversations"),
    currentUserId: v.id("users"),
  },
  handler: async (ctx, args) => {
    const conv = await ctx.db.get(args.conversationId);
    if (!conv) return null;

    const otherId = conv.participants.find((p) => p !== args.currentUserId);
    if (!otherId) return null;

    // Always fresh — Convex re-runs this query whenever user data changes
    const otherUser = await ctx.db.get(otherId);

    return { ...conv, otherUser };
  },
});