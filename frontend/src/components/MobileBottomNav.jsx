import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router";
import { SignInButton, useUser } from "@clerk/clerk-react";
import {
  BookOpenIcon,
  BotIcon,
  BriefcaseBusinessIcon,
  FileSearchIcon,
  HomeIcon,
  LayoutDashboardIcon,
  LogInIcon,
  MessageCircleIcon,
  XIcon,
} from "lucide-react";

function MobileBottomNav() {
  const location = useLocation();
  const { isSignedIn } = useUser();
  const [isHelpOpen, setIsHelpOpen] = useState(false);

  useEffect(() => {
    const handleHelpState = (event) => {
      setIsHelpOpen(Boolean(event?.detail?.isOpen));
    };

    window.addEventListener("talent-iq:help-state", handleHelpState);
    return () => window.removeEventListener("talent-iq:help-state", handleHelpState);
  }, []);

  if (
    location.pathname.startsWith("/problem/") ||
    location.pathname.startsWith("/session/")
  ) {
    return null;
  }

  const isActive = (path) => location.pathname === path;

  const toggleHelp = () => {
    window.dispatchEvent(new CustomEvent("talent-iq:toggle-help"));
  };

  const leftItems = isSignedIn
    ? [
        { to: "/problems", label: "Problems", icon: BookOpenIcon },
        { to: "/dashboard", label: "Dashboard", icon: LayoutDashboardIcon },
      ]
    : [
        { to: "/", label: "Home", icon: HomeIcon },
        { to: "/services", label: "Services", icon: BriefcaseBusinessIcon },
      ];

  const renderNavLink = (item) => {
    const Icon = item.icon;
    const active = isActive(item.to);

    return (
      <Link
        key={item.to}
        to={item.to}
        aria-label={item.label}
        className={`flex flex-col items-center justify-center gap-1 rounded-2xl py-1 transition-colors ${
          active
            ? "text-primary"
            : "text-white/70 hover:text-white"
        }`}
      >
        <Icon className="size-[19px] shrink-0 stroke-[1.9]" />
        <span className={`text-[10px] leading-none tracking-tight ${active ? "font-semibold" : "font-medium"}`}>
          {item.label}
        </span>
      </Link>
    );
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-3 z-[65] flex justify-center px-3 md:hidden">
      <nav
        aria-label="Mobile navigation"
        className="pointer-events-auto relative grid w-full max-w-[400px] grid-cols-5 items-end rounded-[26px] border border-white/15 bg-[#12161f]/90 px-2 pb-2 pt-2 shadow-[0_18px_50px_rgba(0,0,0,0.58),inset_0_1px_0_rgba(255,255,255,0.1)] backdrop-blur-2xl"
      >
        {leftItems.map(renderNavLink)}

        {/* Center Elevated Need Help Orb */}
        <button
          type="button"
          onClick={toggleHelp}
          aria-label={isHelpOpen ? "Close Need Help chat" : "Open Need Help chat"}
          className="group flex flex-col items-center justify-end gap-1 pb-0.5 focus:outline-none"
        >
          <span
            className={`-mt-6 flex size-[54px] items-center justify-center rounded-full bg-[#12161f]/95 p-1.5 ring-1 transition-transform duration-200 group-active:scale-95 ${
              isHelpOpen
                ? "ring-emerald-300/70 shadow-[0_0_26px_rgba(52,211,153,0.45)]"
                : "ring-white/18 shadow-[0_8px_28px_rgba(56,189,248,0.28)]"
            }`}
          >
            <span className="flex size-full items-center justify-center rounded-full bg-[linear-gradient(135deg,#f59e0b_0%,#22c55e_45%,#06b6d4_80%,#a855f7_100%)] text-white shadow-inner">
              {isHelpOpen ? (
                <XIcon className="size-5 stroke-[2.4]" />
              ) : (
                <MessageCircleIcon className="size-5 stroke-[2.2]" />
              )}
            </span>
          </span>
          <span className="text-[10.5px] font-bold leading-none tracking-tight text-white">
            Need Help
          </span>
        </button>

        {isSignedIn ? (
          <>
            {renderNavLink({ to: "/ai-coach", label: "AI Coach", icon: BotIcon })}
            {renderNavLink({ to: "/resume-checker", label: "Resume", icon: FileSearchIcon })}
          </>
        ) : (
          <>
            {renderNavLink({ to: "/problems", label: "Practice", icon: BookOpenIcon })}
            <SignInButton mode="redirect">
              <button
                type="button"
                aria-label="Sign In"
                className="flex flex-col items-center justify-center gap-1 rounded-2xl py-1 text-white/70 transition-colors hover:text-white"
              >
                <LogInIcon className="size-[19px] shrink-0 stroke-[1.9]" />
                <span className="text-[10px] font-medium leading-none tracking-tight">
                  Sign In
                </span>
              </button>
            </SignInButton>
          </>
        )}
      </nav>
    </div>
  );
}

export default MobileBottomNav;
