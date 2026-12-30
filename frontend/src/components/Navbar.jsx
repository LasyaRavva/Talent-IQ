import { Link, useLocation } from "react-router";
import {
  BookOpenIcon,
  BotIcon,
  BriefcaseBusinessIcon,
  FileSearchIcon,
  LayoutDashboardIcon,
} from "lucide-react";
import { UserButton } from "@clerk/clerk-react";

const navItems = [
  { to: "/problems", label: "Problems", icon: BookOpenIcon },
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboardIcon },
  { to: "/ai-coach", label: "AI Coach", icon: BotIcon },
  { to: "/resume-checker", label: "Resume", icon: FileSearchIcon },
  { to: "/services", label: "Services", icon: BriefcaseBusinessIcon },
];

function Navbar() {
  const location = useLocation();

  const isActive = (path) => location.pathname === path;

  return (
    <nav className="sticky top-0 z-50 border-b border-primary/20 bg-base-100/85 shadow-lg backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2.5 sm:p-4">
        {/* LOGO */}
        <Link
          to="/"
          className="group flex shrink-0 items-center gap-2.5 transition-transform duration-200 hover:scale-105 sm:gap-3"
        >
          <div className="flex size-9 items-center justify-center rounded-xl bg-base-100/95 p-1 shadow-md ring-1 ring-primary/20 sm:size-11 sm:rounded-2xl sm:p-1.5">
            <img src="/logo_.png" alt="Talent IQ logo" className="h-full w-full object-contain" />
          </div>

          <div className="flex flex-col">
            <span className="bg-gradient-to-r from-primary via-secondary to-accent bg-clip-text font-mono text-base font-black tracking-wider text-transparent sm:text-xl">
              Talent IQ
            </span>
            <span className="-mt-1 hidden text-xs font-medium text-base-content/60 sm:block">
              Code Together
            </span>
          </div>
        </Link>

        {/* DESKTOP NAV */}
        <div className="hidden items-center gap-1.5 md:flex">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                title={item.label}
                aria-label={item.label}
                className={`rounded-lg px-3.5 py-2.5 transition-all duration-200 ${
                  active
                    ? "bg-primary text-primary-content"
                    : "text-base-content/70 hover:bg-base-200 hover:text-base-content"
                }`}
              >
                <div className="flex items-center gap-x-2">
                  <Icon className="size-4 shrink-0" />
                  <span className="font-medium">{item.label}</span>
                </div>
              </Link>
            );
          })}

          <div className="ml-3 flex items-center">
            <UserButton />
          </div>
        </div>

        {/* MOBILE TOP ACTIONS (Services quick link + Profile, no duplicate hamburger) */}
        <div className="flex items-center gap-2.5 md:hidden">
          <Link
            to="/services"
            title="Services"
            aria-label="Services"
            className={`flex size-9 items-center justify-center rounded-full border transition-colors ${
              isActive("/services")
                ? "border-primary bg-primary text-primary-content"
                : "border-white/15 bg-base-200/80 text-base-content/80 hover:text-base-content"
            }`}
          >
            <BriefcaseBusinessIcon className="size-4" />
          </Link>

          <div className="flex items-center justify-center">
            <UserButton />
          </div>
        </div>
      </div>
    </nav>
  );
}
export default Navbar;
