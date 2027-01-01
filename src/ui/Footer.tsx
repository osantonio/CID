import { Fragment, useId, type ReactNode } from "react";
import type { ThemePreference } from "./theme/theme-store.ts";

export interface FooterLink {
  label: string;
  href: string;
}

export interface FooterLinkProps {
  href: string;
  className: string;
  children: ReactNode;
}

export interface FooterProps {
  siteName: string;
  notice?: string | null;
  links?: FooterLink[];
  theme: ThemePreference;
  onSelectTheme: (theme: ThemePreference) => void;
  renderLink?: (props: FooterLinkProps) => ReactNode;
}

function SunIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-3.5 w-3.5"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="4" fill="currentColor" />
      <path d="M12 2v2" />
      <path d="M12 20v2" />
      <path d="m4.93 4.93 1.41 1.41" />
      <path d="m17.66 17.66 1.41 1.41" />
      <path d="M2 12h2" />
      <path d="M20 12h2" />
      <path d="m6.34 17.66-1.41 1.41" />
      <path d="m19.07 4.93-1.41 1.41" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className="h-3.5 w-3.5"
      aria-hidden="true"
    >
      <path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79Z" />
    </svg>
  );
}

function MonitorIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-3.5 w-3.5"
      aria-hidden="true"
    >
      <rect x="2" y="3" width="20" height="14" rx="2" />
      <path d="M8 21h8" />
      <path d="M12 17v4" />
    </svg>
  );
}

const THEME_OPTIONS: Array<{
  value: ThemePreference;
  label: string;
  icon: () => ReactNode;
}> = [
  { value: "light", label: "Tema claro", icon: SunIcon },
  { value: "dark", label: "Tema oscuro", icon: MoonIcon },
  { value: "system", label: "Tema del sistema", icon: MonitorIcon },
];

function defaultRenderLink({ href, className, children }: FooterLinkProps) {
  return (
    <a href={href} className={className}>
      {children}
    </a>
  );
}

export function Footer({
  siteName,
  notice,
  links = [],
  theme,
  onSelectTheme,
  renderLink = defaultRenderLink,
}: FooterProps) {
  const groupName = useId();

  return (
    <footer className="border-t border-border-subtle/70 bg-surface">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-subtle">
          <p>
            {siteName}
            {notice ? ` · ${notice}` : null}
          </p>
          {links.map(({ label, href }) => (
            <Fragment key={href}>
              {renderLink({
                href,
                className:
                  "underline-offset-4 transition hover:text-ink hover:underline",
                children: label,
              })}
            </Fragment>
          ))}
        </div>

        <div
          role="radiogroup"
          aria-label="Selector de tema"
          className="inline-flex items-center gap-0.5 rounded-lg border border-border-subtle/80 bg-surface-subtle/70 p-0.5"
        >
          {THEME_OPTIONS.map(({ value, label, icon: Icon }) => {
            const active = theme === value;
            return (
              <label
                key={value}
                title={label}
                className={
                  active
                    ? "relative flex h-6 w-6 cursor-pointer items-center justify-center rounded-md bg-surface-elevated text-ink shadow-xs transition has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-border-strong"
                    : "relative flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-ink-subtle transition hover:text-ink"
                }
              >
                <input
                  type="radio"
                  name={groupName}
                  value={value}
                  checked={active}
                  aria-label={label}
                  onChange={() => onSelectTheme(value)}
                  className="sr-only"
                />
                <Icon />
              </label>
            );
          })}
        </div>
      </div>
    </footer>
  );
}
