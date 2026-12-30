import { useUser } from "@clerk/clerk-react";
import { ArrowRightIcon, LogInIcon, ZapIcon } from "lucide-react";

function WelcomeSection({ onCreateSession, joinCode, onJoinCodeChange, onJoinByCode }) {
  const { user } = useUser();

  return (
    <div className="relative overflow-hidden">
      <div className="relative mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-14">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between lg:gap-8">
          <div className="min-w-0 flex-1">
            <div className="mb-3 flex items-center gap-3 sm:mb-4">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-base-100/95 p-1.5 shadow-md ring-1 ring-primary/20 sm:size-12 sm:rounded-2xl">
                <img src="/logo_.png" alt="Talent IQ logo" className="h-full w-full object-contain" />
              </div>
              <h1 className="bg-gradient-to-r from-primary via-secondary to-accent bg-clip-text text-3xl font-black text-transparent sm:text-4xl lg:text-5xl">
                Welcome back, {user?.firstName || "there"}!
              </h1>
            </div>
            <p className="text-base text-base-content/60 sm:ml-15 sm:text-lg">
              Ready to level up your coding skills?
            </p>
          </div>

          <div className="flex w-full flex-col gap-3.5 sm:max-w-md lg:w-[360px] lg:flex-none">
            <button
              type="button"
              onClick={onCreateSession}
              className="group w-full rounded-2xl bg-gradient-to-r from-primary to-secondary px-6 py-4 transition-all duration-200 hover:opacity-90"
            >
              <div className="flex items-center justify-center gap-3 text-base font-bold text-white sm:text-lg">
                <ZapIcon className="size-5 sm:size-6" />
                <span>Create Session</span>
                <ArrowRightIcon className="size-5 transition-transform group-hover:translate-x-1" />
              </div>
            </button>

            <div className="w-full rounded-2xl border border-base-200 bg-base-100/80 p-4 shadow-sm">
              <p className="mb-2.5 text-sm font-semibold text-base-content/80">Join with room code</p>
              <div className="flex flex-col gap-2.5 sm:flex-row">
                <input
                  type="text"
                  value={joinCode}
                  onChange={(event) => onJoinCodeChange(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      onJoinByCode();
                    }
                  }}
                  placeholder="Enter room code"
                  className="input input-bordered w-full flex-1"
                />
                <button type="button" onClick={onJoinByCode} className="btn btn-primary w-full gap-2 sm:w-auto">
                  <LogInIcon className="size-4" />
                  Join
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default WelcomeSection;
