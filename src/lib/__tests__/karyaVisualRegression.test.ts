import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { STARTER_CARS } from '../../data/starterData';

const ROOT_DIR = path.resolve(__dirname, '../../..');

describe('Karya Visual Identity & Regression Verification (Phase 07.4)', () => {
  const indexCss = fs.readFileSync(path.join(ROOT_DIR, 'src/index.css'), 'utf-8');
  const indexHtml = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf-8');
  const carOfferCard = fs.readFileSync(path.join(ROOT_DIR, 'src/components/CarOfferCard.tsx'), 'utf-8');
  const customerPortal = fs.readFileSync(path.join(ROOT_DIR, 'src/components/CustomerPortal.tsx'), 'utf-8');
  const scrollRevealHook = fs.readFileSync(path.join(ROOT_DIR, 'src/lib/useKaryaScrollReveal.ts'), 'utf-8');

  it('1. Guarantees content visibility by default without relying on JS Scroll Reveal', () => {
    // In CSS, .karya-reveal MUST be opacity: 1 by default (never opacity: 0)
    expect(indexCss).toMatch(/\.karya-reveal\s*\{[^}]*opacity:\s*1/);
    expect(indexCss).toMatch(/\.karya-reveal\s*\{[^}]*transform:\s*translateY\(0\)/);

    // In index.html noscript, opacity: 1 is enforced unconditionally
    expect(indexHtml).toContain('.karya-reveal {');
    expect(indexHtml).toContain('opacity: 1 !important;');
  });

  it('2. Calibrates Scroll Reveal with safe pending activation and smooth 10-15% eased transitions', () => {
    // Reveal duration increased to 0.85s with natural cubic-bezier
    expect(indexCss).toContain('0.85s cubic-bezier(0.16, 1, 0.3, 1)');

    // Only elements explicitly marked with pending state have opacity: 0
    expect(indexCss).toContain('.karya-reveal[data-reveal-state="pending"]');
    expect(indexCss).toMatch(/\.karya-reveal\[data-reveal-state="pending"\]\s*\{[^}]*opacity:\s*0/);

    // Hook does NOT set pending state on elements already above or in the viewport
    expect(scrollRevealHook).toContain('if (rect.top < windowHeight - 40)');
    expect(scrollRevealHook).toContain('observer.unobserve(target)');
    expect(scrollRevealHook).toContain('fallbackTimer');
  });

  it('3. Protects CarOfferCard from scroll reveal interference while preserving card lift micro-interaction', () => {
    // CarOfferCard must NOT have karya-reveal on the article tag
    expect(carOfferCard).not.toMatch(/className=\{`[^`]*karya-reveal[^`]*`\}/);

    // Must preserve karya-card-lift micro-interaction
    expect(carOfferCard).toContain('karya-card-lift');

    // Card lift duration is 0.35s with natural cubic-bezier and subtle Atlantic shadow
    expect(indexCss).toContain('0.35s cubic-bezier(0.16, 1, 0.3, 1)');
    expect(indexCss).toContain('rgba(23, 59, 87, 0.16)');
  });

  it('4. Enforces Cairo font inheritance across HTML, body, buttons, and form inputs', () => {
    // index.html imports Cairo font
    expect(indexHtml).toContain('family=Cairo:wght@400;500;600;700;800');

    // index.css @theme defines Cairo as the primary font
    expect(indexCss).toContain("--font-sans: 'Cairo'");

    // All form controls explicitly inherit font-sans
    expect(indexCss).toMatch(/body,\s*button,\s*input,\s*select,\s*textarea\s*\{[^}]*font-family:\s*var\(--font-sans\)/);
  });

  it('5. Protects demo agencies and verified badges across all cities and route transitions', () => {
    // STARTER_CARS contains demo agencies with ratings and badges
    expect(STARTER_CARS.length).toBeGreaterThanOrEqual(6);
    const demo1 = STARTER_CARS.find((c) => c.agency_id === 'demo-agency-1');
    expect(demo1).toBeDefined();
    expect(demo1?.agency_name).toContain('أطلس كار');
    expect(demo1?.agency_trusted_badge).toBe(true);

    // CustomerPortal sets agency_verified: true on demo fallbacks
    expect(customerPortal).toContain('agency_verified: true, is_demo: true');

    // CustomerPortal assigns selected city when falling back
    expect(customerPortal).toContain('city: cityToLoad');
  });

  it('6. Preserves Atlantic brand palette tokens (#173B57, #256A9A, #D49A42)', () => {
    expect(indexCss).toContain('--karya-primary: #173B57');
    expect(indexCss).toContain('--karya-primary-hover: #102B40');
    expect(indexCss).toContain('--karya-action: #256A9A');
    expect(indexCss).toContain('--karya-accent: #D49A42');
    expect(indexCss).toContain('--karya-bg: #F4F6F9');
    expect(indexCss).toContain('--karya-surface: #FFFFFF');
  });

  it('7. Guarantees full accessibility for prefers-reduced-motion', () => {
    // index.css reduces motion to 0.01ms and keeps reveal opacity at 1
    expect(indexCss).toContain('@media (prefers-reduced-motion: reduce)');
    expect(indexCss).toContain('.karya-reveal,\n  .karya-reveal[data-reveal-state="pending"] {\n    opacity: 1 !important;');

    // Hook immediately reveals elements if prefersReduced is active
    expect(scrollRevealHook).toContain('prefers-reduced-motion: reduce');
  });
});
