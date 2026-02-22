"use client";

import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { useState, useRef, useEffect, useCallback } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Send, MessageSquare } from "lucide-react";
import { formatTimestamp } from "@/lib/utils";

type User = {
  _id: Id<"users">;
  name: string;
  imageUrl: string;
  isOnline: boolean;
  clerkId: string;
  email: string;
};

type Props = {
  currentUser: User;
  conversationId: Id<"conversations"> | null;
  onBack: () => void;
};

const EMOJIS = ["👍", "❤️", "😂", "😮", "😢"];

export default function ChatArea({ currentUser, conversationId, onBack }: Props) {
  const [message, setMessage] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);
  const [userScrolled, setUserScrolled] = useState(false);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [emojiPickerMsgId, setEmojiPickerMsgId] = useState<string | null>(null);

  const messages = useQuery(
    api.messages.getMessages,
    conversationId ? { conversationId } : "skip"
  );

  const reactions = useQuery(
    api.messages.getReactions,
    conversationId ? { conversationId } : "skip"
  );

  const typingUsers = useQuery(
    api.messages.getTypingUsers,
    conversationId
      ? { conversationId, currentUserId: currentUser._id }
      : "skip"
  );

  const convData = useQuery(
    api.conversations.getConversationById,
    conversationId
      ? { conversationId, currentUserId: currentUser._id }
      : "skip"
  );
  const displayUser = convData?.otherUser;

  const sendMessage = useMutation(api.messages.sendMessage);
  const setTyping = useMutation(api.messages.setTyping);
  const clearUnread = useMutation(api.unread.clearUnread);
  const deleteMessage = useMutation(api.messages.deleteMessage);
  const toggleReaction = useMutation(api.messages.toggleReaction);

  useEffect(() => {
    if (conversationId) {
      clearUnread({ conversationId, userId: currentUser._id });
    }
  }, [conversationId, currentUser._id, clearUnread]);

  useEffect(() => {
    if (!userScrolled) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, userScrolled]);

  const handleTyping = useCallback(() => {
    if (!conversationId) return;
    setTyping({ conversationId, userId: currentUser._id, isTyping: true });
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      setTyping({ conversationId, userId: currentUser._id, isTyping: false });
    }, 2000);
  }, [conversationId, currentUser._id, setTyping]);

  const handleSend = async () => {
    if (!message.trim() || !conversationId) return;
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    setIsSending(true);
    setSendError(null);
    try {
      await sendMessage({
        conversationId,
        senderId: currentUser._id,
        content: message.trim(),
      });
      setMessage("");
      setUserScrolled(false);
    } catch {
      setSendError("Failed to send. Try again.");
    } finally {
      setIsSending(false);
    }
  };

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    const isAtBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 50;
    setUserScrolled(!isAtBottom);
  };

  const getMessageReactions = (messageId: string) => {
    const msgReactions = reactions?.find((r) => r.messageId === messageId);
    if (!msgReactions) return [];

    const emojiMap = new Map<string, { count: number; userReacted: boolean }>();
    for (const r of msgReactions.reactions) {
      const existing = emojiMap.get(r.emoji);
      if (existing) {
        existing.count++;
        if (r.userId === currentUser._id) existing.userReacted = true;
      } else {
        emojiMap.set(r.emoji, {
          count: 1,
          userReacted: r.userId === currentUser._id,
        });
      }
    }

    const grouped: { emoji: string; count: number; userReacted: boolean }[] = [];
    emojiMap.forEach((val, emoji) => grouped.push({ emoji, ...val }));
    return grouped;
  };

  if (!conversationId) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-slate-50 text-slate-400">
        <MessageSquare className="h-16 w-16 mb-4 opacity-20" />
        <p className="text-lg font-medium">Select a conversation</p>
        <p className="text-sm mt-1">Choose from your chats or search for a user</p>
      </div>
    );
  }

  return (
    // Clicking anywhere on chat area closes emoji picker
    <div
      className="flex-1 flex flex-col bg-slate-50"
      onClick={() => setEmojiPickerMsgId(null)}
    >
      {/* Header */}
      <div className="bg-white border-b border-slate-200 p-4 flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={onBack} className="md:hidden">
          <ArrowLeft className="h-4 w-4" />
        </Button>

        {displayUser ? (
          <>
            <div className="relative">
              <Avatar className="h-9 w-9">
                <AvatarImage src={displayUser.imageUrl} />
                <AvatarFallback>{displayUser.name[0]}</AvatarFallback>
              </Avatar>
              {displayUser.isOnline && (
                <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-green-500 border-2 border-white" />
              )}
            </div>
            <div>
              <p className="font-semibold text-sm">{displayUser.name}</p>
              <p className="text-xs text-slate-400">
                {typingUsers && typingUsers.length > 0
                  ? "typing..."
                  : displayUser.isOnline
                  ? "Online"
                  : "Offline"}
              </p>
            </div>
          </>
        ) : (
          <div className="h-9 w-48 bg-slate-100 rounded animate-pulse" />
        )}
      </div>

      {/* Messages */}
      <div
        className="flex-1 overflow-y-auto p-4 space-y-3"
        onScroll={handleScroll}
      >
        {messages === undefined && (
          <div className="flex justify-center py-8">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-slate-400" />
          </div>
        )}

        {messages?.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-slate-400">
            <MessageSquare className="h-10 w-10 mb-2 opacity-30" />
            <p className="text-sm">No messages yet</p>
            <p className="text-xs mt-1">Say hello! 👋</p>
          </div>
        )}

        {messages?.map((msg) => {
          const isMe = msg.senderId === currentUser._id;
          const msgReactions = getMessageReactions(msg._id);
          const isPickerOpen = emojiPickerMsgId === msg._id;

          return (
            <div
              key={msg._id}
              className={`flex items-end gap-2 group ${isMe ? "flex-row-reverse" : "flex-row"}`}
            >
              {!isMe && (
                <Avatar className="h-6 w-6 flex-shrink-0">
                  <AvatarImage src={msg.sender?.imageUrl} />
                  <AvatarFallback className="text-xs">
                    {msg.sender?.name[0]}
                  </AvatarFallback>
                </Avatar>
              )}

              <div className={`max-w-xs lg:max-w-md flex flex-col ${isMe ? "items-end" : "items-start"}`}>
                {msg.isDeleted ? (
                  <p className="italic text-slate-400 text-sm px-4 py-2 bg-white border border-slate-200 rounded-2xl">
                    This message was deleted
                  </p>
                ) : (
                  <div className={`flex items-end gap-1 ${isMe ? "flex-row-reverse" : "flex-row"}`}>

                    {/* Action buttons — group hover pe dikhte hain */}
                    <div className={`flex items-center gap-1 pb-1 opacity-0 group-hover:opacity-100 transition-opacity ${isMe ? "flex-row-reverse" : "flex-row"}`}>

                      {/* Emoji picker button */}
                      <div className="relative">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setEmojiPickerMsgId(isPickerOpen ? null : msg._id);
                          }}
                          className="text-slate-400 hover:text-slate-600 text-base leading-none"
                          title="React"
                        >
                          😊
                        </button>

                        {/* Emoji picker popup */}
                        {isPickerOpen && (
                          <div
                            className={`absolute bottom-8 ${isMe ? "right-0" : "left-0"} bg-white border border-slate-200 rounded-xl shadow-xl px-2 py-2 flex gap-2 z-50`}
                            onClick={(e) => e.stopPropagation()}
                          >
                            {EMOJIS.map((emoji) => (
                              <button
                                key={emoji}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleReaction({
                                    messageId: msg._id,
                                    userId: currentUser._id,
                                    emoji,
                                  });
                                  setEmojiPickerMsgId(null);
                                }}
                                className="text-xl hover:scale-125 transition-transform"
                              >
                                {emoji}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Delete button — sirf apne messages pe */}
                      {isMe && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteMessage({
                              messageId: msg._id,
                              senderId: currentUser._id,
                            });
                          }}
                          className="text-slate-400 hover:text-red-500 text-base leading-none"
                          title="Delete"
                        >
                          🗑️
                        </button>
                      )}
                    </div>

                    {/* Message bubble */}
                    <div
                      className={`px-4 py-2 rounded-2xl text-sm ${
                        isMe
                          ? "bg-slate-800 text-white rounded-br-sm"
                          : "bg-white text-slate-800 border border-slate-200 rounded-bl-sm"
                      }`}
                    >
                      {msg.content}
                    </div>
                  </div>
                )}

                {/* Reactions display */}
                {msgReactions.length > 0 && (
                  <div className={`flex flex-wrap gap-1 mt-1 ${isMe ? "justify-end" : "justify-start"}`}>
                    {msgReactions.map(({ emoji, count, userReacted }) => (
                      <button
                        key={emoji}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleReaction({
                            messageId: msg._id,
                            userId: currentUser._id,
                            emoji,
                          });
                        }}
                        className={`flex items-center gap-0.5 text-xs px-2 py-0.5 rounded-full border transition-colors ${
                          userReacted
                            ? "bg-slate-800 text-white border-slate-800"
                            : "bg-white text-slate-600 border-slate-200 hover:border-slate-400"
                        }`}
                      >
                        <span>{emoji}</span>
                        <span>{count}</span>
                      </button>
                    ))}
                  </div>
                )}

                <span className="text-xs text-slate-400 mt-1 px-1">
                  {formatTimestamp(msg._creationTime)}
                </span>
              </div>
            </div>
          );
        })}

        {/* Typing indicator */}
        {typingUsers && typingUsers.length > 0 && (
          <div className="flex items-end gap-2">
            <Avatar className="h-6 w-6">
              <AvatarImage src={typingUsers[0]?.imageUrl} />
              <AvatarFallback className="text-xs">
                {typingUsers[0]?.name[0]}
              </AvatarFallback>
            </Avatar>
            <div className="bg-white border border-slate-200 rounded-2xl rounded-bl-sm px-4 py-3 flex gap-1">
              <span className="h-2 w-2 bg-slate-400 rounded-full animate-bounce [animation-delay:0ms]" />
              <span className="h-2 w-2 bg-slate-400 rounded-full animate-bounce [animation-delay:150ms]" />
              <span className="h-2 w-2 bg-slate-400 rounded-full animate-bounce [animation-delay:300ms]" />
            </div>
          </div>
        )}

        {userScrolled && (
          <button
            onClick={() => {
              bottomRef.current?.scrollIntoView({ behavior: "smooth" });
              setUserScrolled(false);
            }}
            className="fixed bottom-24 left-1/2 -translate-x-1/2 bg-slate-800 text-white text-xs px-4 py-2 rounded-full shadow-lg hover:bg-slate-700 transition-colors"
          >
            ↓ New messages
          </button>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="bg-white border-t border-slate-200 p-4">
        {sendError && (
          <div className="flex items-center justify-between bg-red-50 border border-red-200 rounded-lg px-3 py-2 mb-2">
            <span className="text-red-600 text-xs">{sendError}</span>
            <button
              onClick={() => setSendError(null)}
              className="text-red-400 hover:text-red-600 text-xs ml-2"
            >
              ✕
            </button>
          </div>
        )}
        <div className="flex gap-2">
          <Input
            placeholder="Type a message..."
            value={message}
            onChange={(e) => {
              setMessage(e.target.value);
              handleTyping();
            }}
            onKeyDown={(e) => e.key === "Enter" && !isSending && handleSend()}
            className="flex-1"
            disabled={isSending}
          />
          <Button
            onClick={handleSend}
            disabled={!message.trim() || isSending}
            className="bg-slate-800 hover:bg-slate-700"
          >
            {isSending ? (
              <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}