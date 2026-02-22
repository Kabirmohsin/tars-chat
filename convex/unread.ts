import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

export const getUnreadCount = query({
  args: {
    conversationId: v.id("conversations"),
    userId: v.id("users"),
  },
  handler: async (ctx, args) => {
    const record = await ctx.db
      .query("unreadCounts")
      .withIndex("by_conversation", (q) =>
        q.eq("conversationId", args.conversationId)
      )
      .filter((q) => q.eq(q.field("userId"), args.userId))
      .first();
    return record?.count ?? 0;
  },
});

export const clearUnread = mutation({
  args: {
    conversationId: v.id("conversations"),
    userId: v.id("users"),
  },
  handler: async (ctx, args) => {
    const record = await ctx.db
      .query("unreadCounts")
      .withIndex("by_conversation", (q) =>
        q.eq("conversationId", args.conversationId)
      )
      .filter((q) => q.eq(q.field("userId"), args.userId))
      .first();
    if (record) await ctx.db.patch(record._id, { count: 0 });
  },
});