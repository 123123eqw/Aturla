/**
 * Skip Navigation Link for Accessibility
 * Allows keyboard users to skip to main content
 * WCAG 2.1 AA — 2.4.1 Bypass Blocks
 */

export function SkipNav() {
  return (
    <a
      href="#main-content"
      // tabIndex=0 ensures element is in natural tab order and focusable
      tabIndex={0}
      style={{
        // Use inline styles so skip link is always focusable — Tailwind
        // sr-only/focus:not-sr-only relies on :focus which may not work
        // in all browsers when the element has been moved off-screen via CSS.
        position: 'absolute',
        top: '-9999px',
        left: '-9999px',
        zIndex: 9999,
      }}
      onFocus={(e) => {
        // Move to visible position on focus
        e.currentTarget.style.top = '1rem';
        e.currentTarget.style.left = '1rem';
      }}
      onBlur={(e) => {
        // Move back off-screen on blur
        e.currentTarget.style.top = '-9999px';
        e.currentTarget.style.left = '-9999px';
      }}
      onClick={(e) => {
        // Ensure #main-content target is focusable and scroll to it
        const main = document.getElementById('main-content');
        if (main) {
          main.setAttribute('tabindex', '-1');
          main.focus();
          main.removeAttribute('tabindex');
        }
      }}
      className="bg-primary text-white font-medium px-4 py-2 rounded-md shadow-lg outline-none ring-2 ring-primary ring-offset-2"
    >
      Lewati ke konten utama
    </a>
  );
}

export function MainContent({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <main id="main-content" className={className} tabIndex={-1}>
      {children}
    </main>
  );
}
