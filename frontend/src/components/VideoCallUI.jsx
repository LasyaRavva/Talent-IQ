import {
  CallControls,
  CallingState,
  SpeakerLayout,
  useCallStateHooks,
} from "@stream-io/video-react-sdk";
import { Loader2Icon, MessageSquareIcon, UsersIcon, XIcon } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { Channel, Chat, MessageInput, MessageList, Thread, Window } from "stream-chat-react";

import "@stream-io/video-react-sdk/dist/css/styles.css";
import "stream-chat-react/dist/css/v2/index.css";

function VideoCallUI({ chatClient, channel, onLeave, aiParticipant }) {
  const navigate = useNavigate();
  const { useCallCallingState, useParticipantCount } = useCallStateHooks();
  const callingState = useCallCallingState();
  const participantCount = useParticipantCount();
  const [isChatOpen, setIsChatOpen] = useState(false);

  if (callingState === CallingState.JOINING) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center">
          <Loader2Icon className="w-12 h-12 mx-auto animate-spin text-primary mb-4" />
          <p className="text-lg">Joining call...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex h-full gap-3 overflow-hidden str-video">
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        {/* Participants count badge and Chat Toggle */}
        <div className="flex items-center justify-between gap-2 rounded-lg bg-base-100 p-2.5 shadow sm:p-3">
          <div className="flex items-center gap-2">
            <UsersIcon className="size-4 text-primary sm:size-5" />
            <span className="text-sm font-semibold sm:text-base">
              {participantCount} {participantCount === 1 ? "participant" : "participants"}
            </span>
          </div>
          {chatClient && channel && (
            <button
              onClick={() => setIsChatOpen(!isChatOpen)}
              className={`btn btn-sm gap-2 ${isChatOpen ? "btn-primary" : "btn-ghost"}`}
              title={isChatOpen ? "Hide chat" : "Show chat"}
            >
              <MessageSquareIcon className="size-4" />
              Chat
            </button>
          )}
        </div>

        <div className={`min-h-0 flex-1 ${aiParticipant ? "grid gap-3 lg:grid-cols-[minmax(0,1.6fr)_minmax(320px,0.9fr)]" : ""}`}>
          <div className="relative h-full min-h-[260px] overflow-hidden rounded-lg bg-base-300 sm:min-h-[380px]">
            <SpeakerLayout />
          </div>
          {aiParticipant ? (
            <div className="min-h-[320px]">{aiParticipant}</div>
          ) : null}
        </div>

        <div className="flex justify-center overflow-x-auto rounded-lg bg-base-100 p-2 shadow sm:p-3">
          <CallControls onLeave={() => (onLeave ? onLeave() : navigate("/dashboard"))} />
        </div>
      </div>

      {/* CHAT SECTION */}

      {chatClient && channel && (
        <div
          className={`flex flex-col overflow-hidden rounded-lg bg-[#272a30] shadow transition-all duration-300 ease-in-out ${
            isChatOpen
              ? "absolute inset-0 z-20 w-full opacity-100 md:static md:w-80"
              : "pointer-events-none w-0 opacity-0"
          }`}
        >
          {isChatOpen && (
            <>
              <div className="bg-[#1c1e22] p-3 border-b border-[#3a3d44] flex items-center justify-between">
                <h3 className="font-semibold text-white">Session Chat</h3>
                <button
                  onClick={() => setIsChatOpen(false)}
                  className="text-gray-400 hover:text-white transition-colors"
                  title="Close chat"
                >
                  <XIcon className="size-5" />
                </button>
              </div>
              <div className="flex-1 overflow-hidden stream-chat-dark">
                <Chat client={chatClient} theme="str-chat__theme-dark">
                  <Channel channel={channel}>
                    <Window>
                      <MessageList />
                      <MessageInput />
                    </Window>
                    <Thread />
                  </Channel>
                </Chat>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
export default VideoCallUI;
