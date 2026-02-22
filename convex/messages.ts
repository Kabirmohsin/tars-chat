import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

// Get all messages in a conversation
export const getMessages = query({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    const messages = await ctx.db
      .query("messages")
      .withIndex("by_conversation", (q) =>
        q.eq("conversationId", args.conversationId)
      )
      .collect();

    const messagesWithSender = await Promise.all(
      messages.map(async (msg) => {
        const sender = await ctx.db.get(msg.senderId);
        return { ...msg, sender };
      })
    );

    return messagesWithSender;
  },
});

// Send a message + increment unread for other participants
export const sendMessage = mutation({
  args: {
    conversationId: v.id("conversations"),
    senderId: v.id("users"),
    content: v.string(),
  },
  handler: async (ctx, args) => {
    await ctx.db.insert("messages", {
      conversationId: args.conversationId,
      senderId: args.senderId,
      content: args.content,
      isDeleted: false,
    });

    await ctx.db.patch(args.conversationId, {
      lastMessageTime: Date.now(),
    });

    const conversation = await ctx.db.get(args.conversationId);
    if (conversation) {
      const otherParticipants = conversation.participants.filter(
        (p) => p !== args.senderId
      );

      for (const userId of otherParticipants) {
        const existing = await ctx.db
          .query("unreadCounts")
          .withIndex("by_conversation", (q) =>
            q.eq("conversationId", args.conversationId)
          )
          .filter((q) => q.eq(q.field("userId"), userId))
          .first();

        if (existing) {
          await ctx.db.patch(existing._id, { count: existing.count + 1 });
        } else {
          await ctx.db.insert("unreadCounts", {
            conversationId: args.conversationId,
            userId,
            count: 1,
          });
        }
      }
    }

    const typingRecord = await ctx.db
      .query("typingIndicators")
      .withIndex("by_conversation", (q) =>
        q.eq("conversationId", args.conversationId)
      )
      .filter((q) => q.eq(q.field("userId"), args.senderId))
      .first();

    if (typingRecord) await ctx.db.delete(typingRecord._id);
  },
});

// Soft delete
export const deleteMessage = mutation({
  args: {
    messageId: v.id("messages"),
    senderId: v.id("users"),
  },
  handler: async (ctx, args) => {
    const message = await ctx.db.get(args.messageId);
    if (!message || message.senderId !== args.senderId) return;
    await ctx.db.patch(args.messageId, { isDeleted: true });
  },
});

// Set typing status
export const setTyping = mutation({
  args: {
    conversationId: v.id("conversations"),
    userId: v.id("users"),
    isTyping: v.boolean(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("typingIndicators")
      .withIndex("by_conversation", (q) =>
        q.eq("conversationId", args.conversationId)
      )
      .filter((q) => q.eq(q.field("userId"), args.userId))
      .first();

    if (args.isTyping) {
      if (existing) {
        await ctx.db.patch(existing._id, { timestamp: Date.now() });
      } else {
        await ctx.db.insert("typingIndicators", {
          conversationId: args.conversationId,
          userId: args.userId,
          timestamp: Date.now(),
        });
      }
    } else {
      if (existing) await ctx.db.delete(existing._id);
    }
  },
});

// Get who is typing in a conversation
export const getTypingUsers = query({
  args: {
    conversationId: v.id("conversations"),
    currentUserId: v.id("users"),
  },
  handler: async (ctx, args) => {
    const indicators = await ctx.db
      .query("typingIndicators")
      .withIndex("by_conversation", (q) =>
        q.eq("conversationId", args.conversationId)
      )
      .collect();

    const recent = indicators.filter(
      (i) =>
        i.userId !== args.currentUserId &&
        Date.now() - i.timestamp < 3000
    );

    const users = await Promise.all(
      recent.map((i) => ctx.db.get(i.userId))
    );

    return users.filter(Boolean);
  },
});

// Get reactions for all messages in a conversation
export const getReactions = query({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    const messages = await ctx.db
      .query("messages")
      .withIndex("by_conversation", (q) =>
        q.eq("conversationId", args.conversationId)
      )
      .collect();

    const allReactions = await Promise.all(
      messages.map(async (msg) => {
        const reactions = await ctx.db
          .query("reactions")
          .withIndex("by_message", (q) => q.eq("messageId", msg._id))
          .collect();
        return { messageId: msg._id, reactions };
      })
    );

    return allReactions;
  },
});

// Toggle reaction — same emoji dobara click karo to remove
export const toggleReaction = mutation({
  args: {
    messageId: v.id("messages"),
    userId: v.id("users"),
    emoji: v.string(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("reactions")
      .withIndex("by_message_user", (q) =>
        q.eq("messageId", args.messageId).eq("userId", args.userId)
      )
      .filter((q) => q.eq(q.field("emoji"), args.emoji))
      .first();

    if (existing) {
      // Same emoji — remove
      await ctx.db.delete(existing._id);
    } else {
      // Pehle is user ki koi aur reaction remove karo
      const otherReaction = await ctx.db
        .query("reactions")
        .withIndex("by_message_user", (q) =>
          q.eq("messageId", args.messageId).eq("userId", args.userId)
        )
        .first();
      if (otherReaction) await ctx.db.delete(otherReaction._id);

      // Naya reaction add
      await ctx.db.insert("reactions", {
        messageId: args.messageId,
        userId: args.userId,
        emoji: args.emoji,
      });
    }
  },
});