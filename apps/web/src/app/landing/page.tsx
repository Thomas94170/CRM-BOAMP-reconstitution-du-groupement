'use client';

import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { FaqCtaFooterSection } from '@/components/landing/FaqCtaFooterSection';
import { HeroSection } from '@/components/landing/HeroSection';
import { HowItWorksKpiSection } from '@/components/landing/HowItWorksKpiSection';
import { LandingHeader } from '@/components/landing/LandingHeader';
import { NarrativeSection } from '@/components/landing/NarrativeSection';
import { ProblemSolutionSection } from '@/components/landing/ProblemSolutionSection';
import { ScrollSlideSection } from '@/components/landing/ScrollSlideSection';

export default function LandingPage() {
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);

    const ctx = gsap.context(() => {
      const panels = gsap.utils.toArray<HTMLElement>('.landing-slide');
      panels.pop(); // Keep the final section unpinned / full-scale

      panels.forEach((panel) => {
        const innerPanel = panel.querySelector<HTMLElement>('.landing-slide-inner');
        if (!innerPanel) return;

        const panelHeight = innerPanel.offsetHeight;
        const windowHeight = window.innerHeight;
        const panelViewportHeight = panel.offsetHeight || windowHeight - 64;
        const difference = panelHeight - panelViewportHeight;
        const fakeScrollRatio =
          difference > 0 ? difference / (difference + panelViewportHeight) : 0;
        const dwellPx = Math.round(windowHeight * 0.45);

        panel.style.marginBottom = `${
          fakeScrollRatio > 0 ? panelHeight * fakeScrollRatio + dwellPx : dwellPx
        }px`;

        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: panel,
            start: 'top 64px',
            end: () => `+=${Math.max(innerPanel.offsetHeight, panelViewportHeight) + dwellPx}`,
            pinSpacing: false,
            pin: true,
            scrub: 0.8,
          },
        });

        if (fakeScrollRatio > 0) {
          tl.to(innerPanel, {
            yPercent: -100,
            y: panelViewportHeight,
            duration: 1 / (1 - fakeScrollRatio) - 1,
            ease: 'none',
          });
        }

        tl.to(panel, { scale: 1, opacity: 1, duration: 0.45, ease: 'none' })
          .to(panel, { scale: 0.85, opacity: 0.4, duration: 0.45, ease: 'power1.inOut' })
          .to(panel, { opacity: 0, duration: 0.1 });
      });
    }, wrapperRef);

    return () => ctx.revert();
  }, []);

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 selection:bg-blue-100">
      <LandingHeader />

      <div ref={wrapperRef} className="mt-16 space-y-1">
        <ScrollSlideSection className="bg-white">
          <HeroSection />
        </ScrollSlideSection>

        <ScrollSlideSection className="bg-white">
          <NarrativeSection />
        </ScrollSlideSection>

        <ScrollSlideSection tall className="bg-slate-50">
          <ProblemSolutionSection />
        </ScrollSlideSection>

        <ScrollSlideSection className="bg-white">
          <HowItWorksKpiSection />
        </ScrollSlideSection>

        <section className="landing-slide relative w-full overflow-hidden rounded-2xl border border-slate-100 bg-white">
          <FaqCtaFooterSection />
        </section>
      </div>
    </div>
  );
}
