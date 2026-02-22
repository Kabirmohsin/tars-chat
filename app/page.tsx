"use client";

import { useUser } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useState } from "react";
import Sidebar from "@/components/Sidebar";
import ChatArea from "@/components/ChatArea";
import { Id } from "@/convex/_generated/dataModel";

export default function Home() {
  const { user } = useUser();
  const [selectedConversationId, setSelectedConversationId] =
    useState<Id<"conversations"> | null>(null);

  // Get current user from Convex
  const currentUser = useQuery(
    api.users.getCurrentUser,
    user ? { clerkId: user.id } : "skip"
  );

  if (!currentUser) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-slate-800" />
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-slate-100">
      {/* Sidebar — hidden on mobile when chat is open */}
      <div
        className={`${
          selectedConversationId ? "hidden md:flex" : "flex"
        } w-full md:w-80 flex-shrink-0`}
      >
        <Sidebar
          currentUser={currentUser}
          selectedConversationId={selectedConversationId}
          onSelectConversation={setSelectedConversationId}
        />
      </div>

      {/* Chat Area */}
      <div
        className={`${
          selectedConversationId ? "flex" : "hidden md:flex"
        } flex-1`}
      >
        <ChatArea
          currentUser={currentUser}
          conversationId={selectedConversationId}
          onBack={() => setSelectedConversationId(null)}
        />
      </div>
    </div>
  );
}