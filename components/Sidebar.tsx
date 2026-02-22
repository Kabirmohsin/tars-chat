"use client";

import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { useState } from "react";
import { useClerk } from "@clerk/nextjs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { LogOut, Search, MessageSquare } from "lucide-react";
import { formatTimestamp } from "@/lib/utils";

type User = {
  _id: Id<"users">;
  name: string;
  imageUrl: string;
  isOnline: boolean;
  clerkId: string;
  email: string;
};

type ConvType = {
  _id: Id<"conversations">;
  participants: Id<"users">[];
  lastMessageTime: number;
  otherUser?: User | null;
  lastMessage?: {
    _id: Id<"messages">;
    _creationTime: number;
    content: string;
    isDeleted?: boolean;
    senderId: Id<"users">;
    conversationId: Id<"conversations">;
  } | null;
};

type Props = {
  currentUser: User;
  selectedConversationId: Id<"conversations"> | null;
  onSelectConversation: (id: Id<"conversations">) => void;
};

// Separate component so each conversation can call useQuery for unread count
function ConversationItem({
  conv,
  currentUser,
  isSelected,
  onClick,
}: {
  conv: ConvType;
  currentUser: User;
  isSelected: boolean;
  onClick: () => void;
}) {
  const unreadCount = useQuery(api.unread.getUnreadCount, {
    conversationId: conv._id,
    userId: currentUser._id,
  });

  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-3 w-full p-3 rounded-lg hover:bg-slate-100 transition-colors text-left ${
        isSelected ? "bg-slate-100" : ""
      }`}
    >
      <div className="relative">
        <Avatar className="h-10 w-10">
          <AvatarImage src={conv.otherUser?.imageUrl} />
          <AvatarFallback>{conv.otherUser?.name[0]}</AvatarFallback>
        </Avatar>
        {conv.otherUser?.isOnline && (
          <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-green-500 border-2 border-white" />
        )}
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex justify-between items-center">
          <p className="font-medium text-sm truncate">{conv.otherUser?.name}</p>
          <div className="flex items-center gap-1 flex-shrink-0 ml-1">
            {conv.lastMessage && (
              <span className="text-xs text-slate-400">
                {formatTimestamp(conv.lastMessage._creationTime)}
              </span>
            )}
            {/* 🔴 Unread badge */}
            {unreadCount && unreadCount > 0 ? (
              <span className="bg-slate-800 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center font-medium">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            ) : null}
          </div>
        </div>
        <p className="text-xs text-slate-400 truncate">
          {conv.lastMessage
            ? conv.lastMessage.isDeleted
              ? "Message deleted"
              : conv.lastMessage.content
            : "No messages yet"}
        </p>
      </div>
    </button>
  );
}

export default function Sidebar({
  currentUser,
  selectedConversationId,
  onSelectConversation,
}: Props) {
  const [search, setSearch] = useState("");
  const [showUsers, setShowUsers] = useState(false);
  const { signOut } = useClerk();

  const conversations = useQuery(api.conversations.getUserConversations, {
    userId: currentUser._id,
  });

  const allUsers = useQuery(api.users.getAllUsers, {
    clerkId: currentUser.clerkId,
  });

  const getOrCreate = useMutation(api.conversations.getOrCreateConversation);

  const filteredUsers = allUsers?.filter((u) =>
    u.name.toLowerCase().includes(search.toLowerCase())
  );

  const handleUserClick = async (userId: Id<"users">) => {
    const convId = await getOrCreate({
      currentUserId: currentUser._id,
      otherUserId: userId,
    });
    onSelectConversation(convId);
    setShowUsers(false);
    setSearch("");
  };

  return (
    <div className="flex flex-col w-full bg-white border-r border-slate-200">
      {/* Header */}
      <div className="p-4 border-b border-slate-200">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Avatar className="h-8 w-8">
              <AvatarImage src={currentUser.imageUrl} />
              <AvatarFallback>{currentUser.name[0]}</AvatarFallback>
            </Avatar>
            <span className="font-semibold text-sm">{currentUser.name}</span>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => signOut()}
            title="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </div>

        {/* Search bar */}
        <div className="relative">
          <Search className="absolute left-2 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Search or start new chat..."
            className="pl-8"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setShowUsers(e.target.value.length > 0);
            }}
            onFocus={() => setShowUsers(true)}
          />
        </div>
      </div>

      <ScrollArea className="flex-1">
        {/* User search results */}
        {showUsers ? (
          <div className="p-2">
            <p className="text-xs text-slate-400 px-2 py-1">All Users</p>
            {filteredUsers?.length === 0 && (
              <div className="text-center py-8 text-slate-400 text-sm">
                No users found
              </div>
            )}
            {filteredUsers?.map((user) => (
              <button
                key={user._id}
                onClick={() => handleUserClick(user._id)}
                className="flex items-center gap-3 w-full p-3 rounded-lg hover:bg-slate-100 transition-colors text-left"
              >
                <div className="relative">
                  <Avatar className="h-10 w-10">
                    <AvatarImage src={user.imageUrl} />
                    <AvatarFallback>{user.name[0]}</AvatarFallback>
                  </Avatar>
                  {user.isOnline && (
                    <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-green-500 border-2 border-white" />
                  )}
                </div>
                <div>
                  <p className="font-medium text-sm">{user.name}</p>
                  <p className="text-xs text-slate-400">{user.email}</p>
                </div>
              </button>
            ))}
          </div>
        ) : (
          // Conversations list
          <div className="p-2">
            {conversations === undefined && (
              <div className="flex justify-center py-8">
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-slate-400" />
              </div>
            )}

            {conversations?.length === 0 && (
              <div className="flex flex-col items-center justify-center py-16 text-slate-400">
                <MessageSquare className="h-10 w-10 mb-2 opacity-40" />
                <p className="text-sm">No conversations yet</p>
                <p className="text-xs mt-1">Search for a user to start chatting</p>
              </div>
            )}

            {conversations?.map((conv) => (
              <ConversationItem
                key={conv._id}
                conv={conv as ConvType}
                currentUser={currentUser}
                isSelected={selectedConversationId === conv._id}
                onClick={() => onSelectConversation(conv._id)}
              />
            ))}
          </div>
        )}
      </ScrollArea>
    </div>
  );
}