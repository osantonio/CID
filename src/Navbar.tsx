import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";

export interface NavbarUser {
  name?: string | null;
  email?: string | null;
  username?: string | null;
  avatarUrl?: string | null;
}

export interface NavbarMenuItem {
  id: string;
  label: string;
  href: string;
}

export interface NavbarLinkProps {
  href: string;
  className: string;
  role?: string;
  "aria-current"?: "page";
  onClick?: () => void;
  children: ReactNode;
}

export interface NavbarProps {
  siteName: string;
  homeHref?: string;
  activeHref?: string;
  status: "loading" | "unavailable" | "anonymous" | "authenticated";
  user?: NavbarUser | null;
  menuItems?: NavbarMenuItem[];
  signInHref?: string;
  signUpHref?: string;
  signInLabel?: string;
  signUpLabel?: string;
  unavailableLabel?: string;
  signOutLabel?: string;
  signingOutLabel?: string;
  localSignOutLabel?: string;
  isSigningOut?: boolean;
  signOutError?: string | null;
  onSignOut?: () => void | Promise<void>;
  onLocalSignOut?: () => void | Promise<void>;
  renderLink?: (props: NavbarLinkProps) => ReactNode;
}

function getUserInitials(user: NavbarUser): string {
  const source =
    user.name?.trim() || user.username?.trim() || user.email?.trim() || "U";
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]?.[0] ?? ""}${parts[1]?.[0] ?? ""}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function ChevronDownIcon({ open }: { open: boolean }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`h-3.5 w-3.5 text-navbar-ink transition-transform ${open ? "rotate-180" : ""}`}
      aria-hidden="true"
    >
      <path d="m5 7.5 5 5 5-5" />
    </svg>
  );
}

function defaultRenderLink({
  href,
  className,
  role,
  "aria-current": ariaCurrent,
  onClick,
  children,
}: NavbarLinkProps): ReactNode {
  return (
    <a
      href={href}
      className={className}
      role={role}
      aria-current={ariaCurrent}
      onClick={onClick}
    >
      {children}
    </a>
  );
}

const GHOST_BTN_CLASS =
  "rounded px-2.5 py-1 text-xs font-medium text-navbar-ink transition hover:bg-navbar-ink/15 sm:px-3 sm:text-sm";
const PRIMARY_BTN_CLASS =
  "rounded bg-navbar-ink px-2.5 py-1 text-xs font-medium text-navbar transition hover:opacity-90 sm:px-3 sm:text-sm";
const MENU_ITEM_CLASS =
  "block w-full rounded px-3 py-2 text-left text-sm text-ink transition hover:bg-surface-subtle";

export function Navbar({
  siteName,
  homeHref = "/",
  activeHref,
  status,
  user = null,
  menuItems = [],
  signInHref = "/sign-in",
  signUpHref = "/sign-up",
  signInLabel = "Iniciar sesión",
  signUpLabel = "Crear cuenta",
  unavailableLabel = "Sesión no disponible",
  signOutLabel = "Cerrar sesión",
  signingOutLabel = "Cerrando sesión...",
  localSignOutLabel = "Salir solo de esta web",
  isSigningOut = false,
  signOutError = null,
  onSignOut,
  onLocalSignOut,
  renderLink = defaultRenderLink,
}: NavbarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;

    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  return (
    <header className="sticky top-0 z-30 border-b border-navbar-ink/15 bg-navbar text-navbar-ink dark:border-b-0">
      <nav
        aria-label="Navegación principal"
        className="mx-auto flex h-12 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6"
      >
        {renderLink({
          href: homeHref,
          className:
            "inline-flex shrink-0 items-center gap-2 rounded-sm text-base font-semibold tracking-tight text-navbar-ink",
          children: (
            <>
              <span
                className="h-2 w-2 shrink-0 rounded-full bg-navbar-ink"
                aria-hidden="true"
              />
              <span>{siteName}</span>
            </>
          ),
        })}

        {status === "loading" ? (
          <div
            className="h-7 w-12 rounded-full bg-navbar-ink/20"
            aria-hidden="true"
          />
        ) : status === "unavailable" ? (
          <span className="shrink-0 text-xs text-navbar-ink/80">
            {unavailableLabel}
          </span>
        ) : status === "authenticated" && user ? (
          <div className="ml-auto flex h-full items-center gap-4 sm:gap-5">
            {menuItems.length > 0 ? (
              <>
                <div className="hidden h-full items-center gap-5 sm:flex">
                  {menuItems.map((item) => {
                    const isActive = activeHref === item.href;
                    return (
                      <Fragment key={item.id}>
                        {renderLink({
                          href: item.href,
                          "aria-current": isActive ? "page" : undefined,
                          className: isActive
                            ? "inline-flex h-full items-center border-b-2 border-navbar-ink text-sm font-medium text-navbar-ink"
                            : "inline-flex h-full items-center border-b-2 border-transparent text-sm text-navbar-ink/75 transition hover:text-navbar-ink",
                          children: item.label,
                        })}
                      </Fragment>
                    );
                  })}
                </div>
                <span
                  className="hidden h-4 w-px bg-navbar-ink/25 sm:block"
                  aria-hidden="true"
                />
              </>
            ) : null}

            <div className="relative shrink-0" ref={menuRef}>
              <button
                type="button"
                aria-label="Menú de cuenta"
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                onClick={() => setMenuOpen((open) => !open)}
                className="inline-flex items-center gap-1 rounded-full bg-navbar-ink/15 p-0.5 pr-1.5 transition hover:bg-navbar-ink/25"
              >
                <span className="flex h-6 w-6 items-center justify-center overflow-hidden rounded-full bg-navbar-ink text-xs font-semibold text-navbar">
                  {user.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt={user.name || user.username || "Avatar"}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    getUserInitials(user)
                  )}
                </span>
                <ChevronDownIcon open={menuOpen} />
              </button>

              {menuOpen ? (
                <div
                  role="menu"
                  className="absolute right-0 z-20 mt-2 w-60 rounded-lg border border-border-subtle bg-surface-elevated p-1.5 text-ink shadow-lg"
                >
                  <div className="mb-1 border-b border-border-subtle px-3 py-2">
                    <p className="truncate text-sm font-medium text-ink">
                      {user.name || user.username || "Cuenta"}
                    </p>
                    {user.email ? (
                      <p className="truncate text-xs text-ink-muted">
                        {user.email}
                      </p>
                    ) : null}
                  </div>

                  {menuItems.map((item) => (
                    <Fragment key={item.id}>
                      {renderLink({
                        href: item.href,
                        role: "menuitem",
                        onClick: () => setMenuOpen(false),
                        className: MENU_ITEM_CLASS,
                        children: item.label,
                      })}
                    </Fragment>
                  ))}

                  {onLocalSignOut || onSignOut ? (
                    <>
                      <div
                        role="separator"
                        className="my-1 border-t border-border-subtle"
                      />
                      {onLocalSignOut ? (
                        <button
                          type="button"
                          role="menuitem"
                          disabled={isSigningOut}
                          onClick={() => {
                            setMenuOpen(false);
                            void onLocalSignOut();
                          }}
                          className="w-full rounded px-3 py-2 text-left text-sm text-ink transition hover:bg-surface-subtle disabled:opacity-50"
                        >
                          {localSignOutLabel}
                        </button>
                      ) : null}
                      {onSignOut ? (
                        <button
                          type="button"
                          role="menuitem"
                          disabled={isSigningOut}
                          onClick={onSignOut}
                          className="w-full rounded px-3 py-2 text-left text-sm text-error transition hover:bg-surface-subtle disabled:opacity-50"
                        >
                          {isSigningOut ? signingOutLabel : signOutLabel}
                        </button>
                      ) : null}
                      {signOutError ? (
                        <p role="alert" className="px-3 pt-1 text-xs text-error">
                          {signOutError}
                        </p>
                      ) : null}
                    </>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        ) : (
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {renderLink({
              href: signInHref,
              className: GHOST_BTN_CLASS,
              children: signInLabel,
            })}
            {renderLink({
              href: signUpHref,
              className: PRIMARY_BTN_CLASS,
              children: signUpLabel,
            })}
          </div>
        )}
      </nav>
    </header>
  );
}
