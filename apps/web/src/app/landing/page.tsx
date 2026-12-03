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
        const difference = panelHeight - windowHeight;
        const fakeScrollRatio = difference > 0 ? difference / (difference + windowHeight) : 0;

        if (fakeScrollRatio > 0) {
          panel.style.marginBottom = `${panelHeight * fakeScrollRatio}px`;
        }

        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: panel,
            start: 'top 63px',
            end: () => (fakeScrollRatio > 0 ? `+=${innerPanel.offsetHeight}` : 'bottom top'),
            pinSpacing: false,
            pin: true,
            scrub: true,
          },
        });

        if (fakeScrollRatio > 0) {
          tl.to(innerPanel, {
            yPercent: -100,
            y: window.innerHeight,
            duration: 1 / (1 - fakeScrollRatio) - 1,
            ease: 'none',
          });
        }

        tl.fromTo(
          panel,
          { scale: 1, opacity: 1 },
          { scale: 0.7, opacity: 0.5, duration: 0.9 },
        ).to(panel, { opacity: 0, duration: 0.1 });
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
