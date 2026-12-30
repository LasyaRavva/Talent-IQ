import { useState } from "react";
import { Link } from "react-router";
import {
  ArrowRightIcon,
  BotIcon,
  BrainCircuitIcon,
  Code2Icon,
  LayoutDashboardIcon,
  MessageSquareCodeIcon,
  MonitorPlayIcon,
  ScanSearchIcon,
  SparklesIcon,
  UsersIcon,
  VideoIcon,
} from "lucide-react";
import { SignInButton, useUser } from "@clerk/clerk-react";
import Navbar from "../components/Navbar";

const services = [
  {
    title: "Live Coding Interviews",
    description:
      "Create collaborative interview rooms with face-to-face communication, shared code editing, and structured problem-solving in one workflow.",
    icon: VideoIcon,
    accent: "from-[#f59e0b] via-[#f97316] to-[#ef4444]",
    to: "/dashboard",
  },
  {
    title: "AI Coach Studio",
    description:
      "Practice with an AI coach that can explain concepts, run mock interviews, stream feedback, and help candidates improve confidence and clarity.",
    icon: BotIcon,
    accent: "from-[#22c55e] via-[#14b8a6] to-[#06b6d4]",
    to: "/ai-coach",
  },
  {
    title: "Problem Practice Library",
    description:
      "Browse coding problems, open guided workspaces, and move from solo practice into live collaborative sessions without losing momentum.",
    icon: Code2Icon,
    accent: "from-[#38bdf8] via-[#6366f1] to-[#8b5cf6]",
    to: "/problems",
  },
  {
    title: "Session Dashboard",
    description:
      "Track active sessions, recent collaboration rooms, and your learning flow from preparation to mock interview to review.",
    icon: LayoutDashboardIcon,
    accent: "from-[#f43f5e] via-[#ec4899] to-[#a855f7]",
    to: "/dashboard",
  },
  {
    title: "Real-Time Pair Collaboration",
    description:
      "Use shared editing, instant discussion, and synchronized context to mimic the pace of real technical rounds and peer practice.",
    icon: UsersIcon,
    accent: "from-[#84cc16] via-[#22c55e] to-[#14b8a6]",
    to: "/dashboard",
  },
  {
    title: "Interview Feedback Loop",
    description:
      "Turn answers into feedback with coaching prompts, structured improvement notes, and conversational follow-ups that keep practice actionable.",
    icon: MessageSquareCodeIcon,
    accent: "from-[#fb7185] via-[#f97316] to-[#facc15]",
    to: "/ai-coach",
  },
  {
    title: "Resume Checker",
    description:
      "Compare your resume against a job description in real time, identify evidence-backed strengths and gaps, and generate safer rewrite suggestions without inventing experience.",
    icon: ScanSearchIcon,
    accent: "from-[#38bdf8] via-[#14b8a6] to-[#22c55e]",
    to: "/resume-checker",
  },
];

const deliveryPoints = [
  "Built for candidates preparing for coding interviews, pair-programming rounds, and technical discussions.",
  "Combines live communication, code execution, practice problems, and AI guidance in a single experience.",
  "Focuses on confidence building, clearer explanations, stronger technical reasoning, and faster iteration.",
];

const aboutHighlights = [
  {
    title: "Why it matters",
    text: "Technical interviews test communication and reasoning as much as final answers. Our platform supports both.",
  },
  {
    title: "Who it serves",
    text: "Students, job seekers, mentors, and peers who want structured mock interviews and collaborative coding practice.",
  },
  {
    title: "How it feels",
    text: "Fast to enter, easier to stay focused in, and more realistic than practicing from static notes alone.",
  },
  {
    title: "Core value",
    text: "Turning preparation into repeated, feedback-rich practice so users build confidence through action.",
  },
];

function ServicesPage() {
  const { isSignedIn } = useUser();
  const [mobileSection, setMobileSection] = useState("services");

  return (
    <div className="min-h-screen overflow-x-hidden pb-28 md:pb-0 bg-[linear-gradient(180deg,#120f16_0%,#171419_28%,#0d1218_100%)] text-white">
      {isSignedIn ? (
        <Navbar />
      ) : (
        <nav className="sticky top-0 z-50 border-b border-white/10 bg-[#120f16]/80 backdrop-blur-xl">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:py-4">
            <Link to="/" className="group flex items-center gap-2.5 sm:gap-3 transition-transform duration-300 hover:scale-[1.02]">
              <div className="flex size-9 sm:size-10 items-center justify-center rounded-xl sm:rounded-2xl bg-[linear-gradient(135deg,#f59e0b,#22c55e,#38bdf8)] shadow-[0_10px_30px_rgba(56,189,248,0.25)]">
                <SparklesIcon className="size-4 sm:size-5 text-white" />
              </div>
              <div className="flex flex-col">
                <span className="bg-[linear-gradient(90deg,#fde68a,#86efac,#7dd3fc)] bg-clip-text font-mono text-lg sm:text-xl font-black tracking-wider text-transparent">
                  Talent IQ
                </span>
                <span className="-mt-1 hidden text-xs text-white/55 sm:block">Code Together</span>
              </div>
            </Link>

            <div className="flex items-center gap-2 sm:gap-3">
              <Link
                to="/services"
                className="hidden rounded-full border border-white/15 bg-white/8 px-4 py-2 text-sm font-medium text-white/85 sm:inline-block"
              >
                Services
              </Link>
              <SignInButton mode="redirect">
                <button className="rounded-full bg-[linear-gradient(90deg,#f59e0b,#22c55e)] px-4 py-2 text-xs font-semibold text-slate-950 transition-transform duration-300 hover:scale-105 sm:px-5 sm:py-2.5 sm:text-sm">
                  Sign In
                </button>
              </SignInButton>
            </div>
          </div>
        </nav>
      )}

      {/* HERO SECTION */}
      <section className="service-hero relative">
        <div className="service-orb service-orb-amber" />
        <div className="service-orb service-orb-cyan" />
        <div className="service-grid-lines" />

        <div className="relative mx-auto grid max-w-7xl gap-6 px-3.5 py-6 sm:gap-12 sm:px-4 sm:py-16 lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:py-20">
          <div className="min-w-0 space-y-4 sm:space-y-8">
            <div className="inline-flex max-w-full items-center gap-2 rounded-full border border-white/12 bg-white/8 px-3 py-1.5 text-[11px] text-white/80 shadow-[0_8px_30px_rgba(0,0,0,0.18)] sm:px-4 sm:py-2 sm:text-sm">
              <BrainCircuitIcon className="size-3.5 shrink-0 text-[#86efac] sm:size-4" />
              <span className="truncate">Interview practice, live collaboration & AI</span>
            </div>

            <div className="space-y-2.5 sm:space-y-5">
              <h1 className="max-w-4xl text-2xl font-black leading-[1.12] sm:text-5xl lg:text-7xl">
                Services that turn
                <span className="bg-[linear-gradient(90deg,#fcd34d,#86efac,#7dd3fc)] bg-clip-text text-transparent">
                  {" "}
                  interview prep
                </span>
                {" "}into a real-time experience.
              </h1>
              <p className="max-w-2xl text-sm leading-6 text-white/68 sm:text-xl sm:leading-8">
                Practice coding, join live sessions, check your resume, and sharpen technical communication with AI coaching.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:gap-4">
              {isSignedIn ? (
                <Link
                  to="/dashboard"
                  className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[linear-gradient(90deg,#f59e0b,#22c55e)] px-4 py-2.5 text-xs font-semibold text-slate-950 transition-transform duration-300 hover:scale-105 sm:gap-2 sm:px-6 sm:py-3.5 sm:text-sm"
                >
                  Explore Platform
                  <ArrowRightIcon className="size-3.5 sm:size-4" />
                </Link>
              ) : (
                <SignInButton mode="redirect">
                  <button className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[linear-gradient(90deg,#f59e0b,#22c55e)] px-4 py-2.5 text-xs font-semibold text-slate-950 transition-transform duration-300 hover:scale-105 sm:gap-2 sm:px-6 sm:py-3.5 sm:text-sm">
                    Get Started
                    <ArrowRightIcon className="size-3.5 sm:size-4" />
                  </button>
                </SignInButton>
              )}

              <Link
                to={isSignedIn ? "/ai-coach" : "/"}
                className="inline-flex items-center justify-center gap-1.5 rounded-full border border-white/12 bg-white/6 px-4 py-2.5 text-xs font-semibold text-white transition-colors duration-300 hover:bg-white/12 sm:gap-2 sm:px-6 sm:py-3.5 sm:text-sm"
              >
                See AI Coach
                <MonitorPlayIcon className="size-3.5 sm:size-4" />
              </Link>
              {isSignedIn ? (
                <Link
                  to="/resume-checker"
                  className="col-span-2 inline-flex items-center justify-center gap-2 rounded-full border border-cyan-300/18 bg-cyan-400/10 px-5 py-2.5 text-xs font-semibold text-cyan-50 transition-colors duration-300 hover:bg-cyan-400/16 sm:col-span-1 sm:px-6 sm:py-3.5 sm:text-sm"
                >
                  Try Resume Checker
                  <ScanSearchIcon className="size-4" />
                </Link>
              ) : null}
            </div>

            {/* Desktop Delivery Points (hidden on mobile to eliminate stacked scrolling) */}
            <div className="hidden gap-4 md:grid md:grid-cols-3">
              {deliveryPoints.map((point) => (
                <div
                  key={point}
                  className="rounded-[24px] border border-white/10 bg-white/[0.05] p-5 text-sm leading-7 text-white/72 shadow-[0_16px_40px_rgba(0,0,0,0.16)] backdrop-blur-sm"
                >
                  {point}
                </div>
              ))}
            </div>
          </div>

          {/* Right Highlight Stage (desktop only; avoids repeating services stack on mobile) */}
          <div className="relative hidden lg:block">
            <div className="service-stage rounded-[32px] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,0.1),rgba(255,255,255,0.03))] p-5 shadow-[0_40px_90px_rgba(0,0,0,0.34)] backdrop-blur-xl">
              <div className="grid gap-4">
                {[
                  {
                    icon: VideoIcon,
                    label: "Live session rooms",
                    text: "Face-to-face collaboration with coding context always visible.",
                  },
                  {
                    icon: BotIcon,
                    label: "AI guidance",
                    text: "Mock interviews, live explanations, and follow-up coaching in one loop.",
                  },
                  {
                    icon: Code2Icon,
                    label: "Hands-on problem solving",
                    text: "Practice on real coding challenges instead of isolated theory.",
                  },
                ].map((item, index) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.label}
                      className="service-float-card rounded-[26px] border border-white/10 bg-[#0f1720]/75 p-5"
                      style={{ animationDelay: `${index * 180}ms` }}
                    >
                      <div className="flex items-start gap-4">
                        <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,rgba(245,158,11,0.2),rgba(34,197,94,0.2),rgba(56,189,248,0.2))] text-white">
                          <Icon className="size-5" />
                        </div>
                        <div>
                          <p className="text-sm uppercase tracking-[0.22em] text-white/45">
                            {item.label}
                          </p>
                          <p className="mt-2 text-sm leading-7 text-white/72">{item.text}</p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* MOBILE TAB SWITCHER (Services vs About to avoid deep vertical scrolling) */}
      <div className="mx-auto max-w-7xl px-3.5 md:hidden">
        <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-white/10 bg-white/[0.05] p-1">
          <button
            type="button"
            onClick={() => setMobileSection("services")}
            className={`rounded-xl py-2 text-xs font-semibold transition ${
              mobileSection === "services"
                ? "bg-[linear-gradient(90deg,#f59e0b,#22c55e)] text-slate-950"
                : "text-white/75"
            }`}
          >
            Services ({services.length})
          </button>
          <button
            type="button"
            onClick={() => setMobileSection("about")}
            className={`rounded-xl py-2 text-xs font-semibold transition ${
              mobileSection === "about"
                ? "bg-cyan-400 text-slate-950"
                : "text-white/75"
            }`}
          >
            About Platform
          </button>
        </div>
      </div>

      {/* SERVICES STACK */}
      <section
        className={`mx-auto max-w-7xl px-3.5 py-5 sm:px-4 md:py-16 ${
          mobileSection === "services" ? "block" : "hidden md:block"
        }`}
      >
        <div className="mb-4 flex flex-col gap-2 sm:mb-10 sm:gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-[0.26em] text-[#86efac] sm:text-sm">
              What We Provide
            </p>
            <h2 className="mt-1.5 max-w-3xl text-xl font-bold text-white sm:mt-3 sm:text-4xl lg:text-5xl">
              A service stack designed around interview readiness
            </h2>
          </div>
          <p className="hidden max-w-xl text-base leading-7 text-white/62 md:block">
            Each service is meant to reduce friction between learning, practicing, receiving
            feedback, and performing under interview pressure.
          </p>
        </div>

        {/* Compact Mobile Service List + Desktop Full Grid */}
        <div className="grid gap-3 md:grid-cols-2 md:gap-6 xl:grid-cols-3">
          {services.map((service, index) => {
            const Icon = service.icon;
            return (
              <Link
                key={service.title}
                to={isSignedIn ? service.to : "/"}
                className="service-card group flex items-start gap-3.5 rounded-2xl border border-white/10 bg-white/[0.045] p-3.5 shadow-[0_16px_45px_rgba(0,0,0,0.2)] md:block md:rounded-[30px] md:p-6 md:shadow-[0_20px_60px_rgba(0,0,0,0.22)]"
                style={{ animationDelay: `${index * 90}ms` }}
              >
                <div
                  className={`flex size-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${service.accent} text-white shadow-[0_12px_28px_rgba(0,0,0,0.22)] md:mb-6 md:size-14 md:rounded-2xl`}
                >
                  <Icon className="size-5 md:size-6" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-semibold text-white md:text-2xl">{service.title}</h3>
                    <ArrowRightIcon className="size-4 shrink-0 text-white/45 transition-transform group-hover:translate-x-0.5 md:hidden" />
                  </div>
                  <p className="mt-1 text-xs leading-5 text-white/68 md:mt-4 md:text-sm md:leading-7">
                    {service.description}
                  </p>
                  <div className="mt-6 hidden h-px w-full bg-gradient-to-r from-transparent via-white/15 to-transparent md:block" />
                  <p className="mt-5 hidden text-xs uppercase tracking-[0.2em] text-white/38 md:block">
                    Talent IQ Service
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* ABOUT SECTION */}
      <section
        className={`mx-auto max-w-7xl px-3.5 py-5 sm:px-4 md:grid md:gap-8 md:pb-20 md:pt-0 lg:grid-cols-[0.9fr_1.1fr] ${
          mobileSection === "about" ? "grid gap-4" : "hidden md:grid"
        }`}
      >
        <div className="rounded-2xl border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,0.08),rgba(255,255,255,0.03))] p-4 shadow-[0_20px_60px_rgba(0,0,0,0.24)] md:rounded-[32px] md:p-8">
          <p className="text-[11px] uppercase tracking-[0.26em] text-[#fcd34d] md:text-sm">
            About The Project
          </p>
          <h2 className="mt-2 text-xl font-bold text-white md:mt-4 md:text-4xl">
            Talent IQ helps learners practice like the interview is already happening.
          </h2>
          <p className="mt-2.5 text-xs leading-6 text-white/68 md:mt-5 md:text-base md:leading-8">
            The project brings together collaboration, guided problem solving, live discussion, and
            AI-powered coaching so candidates can improve both how they code and how they explain
            their thinking in one focused environment.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:gap-5">
          {aboutHighlights.map((item) => (
            <div
              key={item.title}
              className="rounded-2xl border border-white/10 bg-[#121a23] p-4 shadow-[0_16px_48px_rgba(0,0,0,0.18)] md:rounded-[28px] md:p-6"
            >
              <h3 className="text-base font-semibold text-white md:text-xl">{item.title}</h3>
              <p className="mt-1.5 text-xs leading-5 text-white/66 md:mt-3 md:text-sm md:leading-7">
                {item.text}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export default ServicesPage;
