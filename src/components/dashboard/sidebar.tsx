"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  LineChart,
  Wrench,
  Cpu,
} from "lucide-react";
import { ArgusLogo } from "@/components/ui/argus-logo";

interface NavItem {
  label: string;
  icon: React.ReactNode;
  href: string;
}

const navItems: NavItem[] = [
  {
    label: "Overview",
    icon: <LayoutDashboard className="h-4 w-4" />,
    href: "#overview",
  },
  {
    label: "Trends",
    icon: <LineChart className="h-4 w-4" />,
    href: "#trends",
  },
  {
    label: "Modes & Models",
    icon: <Cpu className="h-4 w-4" />,
    href: "#modes-models",
  },
  {
    label: "Tools",
    icon: <Wrench className="h-4 w-4" />,
    href: "#tools",
  },
];

export function Sidebar() {
  const [activeHref, setActiveHref] = useState("#overview");

  useEffect(() => {
    const updateHash = () => {
      setActiveHref(window.location.hash || "#overview");
    };

    updateHash();
    window.addEventListener("hashchange", updateHash);
    return () => window.removeEventListener("hashchange", updateHash);
  }, []);

  return (
    <aside className="hidden md:flex flex-col w-64 bg-background/50 backdrop-blur-xl h-screen sticky top-0 border-r border-border/40">
      {/* Logo */}
      <div className="p-6">
        <div className="flex items-center gap-3">
          <ArgusLogo size={40} />
          <div>
            <h1 className="font-bold text-lg tracking-tight text-foreground">Argus</h1>
            <p className="text-[10px] text-muted-foreground tracking-wide">Agent Observability</p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-4 py-2">
        <div className="space-y-2">
          {navItems.map((item) => (
            <a
              key={item.label}
              href={item.href}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-md text-sm transition-all duration-200",
                item.href === activeHref
                  ? "bg-primary/10 text-primary font-semibold"
                  : "text-muted-foreground font-medium hover:text-foreground hover:bg-card/80"
              )}
            >
              {item.icon}
              <span>{item.label}</span>
            </a>
          ))}
        </div>
      </nav>

      {/* Footer */}
      <div className="p-6 text-[11px] text-muted-foreground/60 tracking-wide">
        Data accuracy starts with fresh ingestion.
      </div>
    </aside>
  );
}
