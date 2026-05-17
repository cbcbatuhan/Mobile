import { LandingFooter } from "@/components/layout/LandingFooter";
import { LandingHeader } from "@/components/layout/LandingHeader";
import { AboutSection } from "@/components/sections/AboutSection";
import { FeaturesSection } from "@/components/sections/FeaturesSection";
import { FinalCtaSection } from "@/components/sections/FinalCtaSection";
import { HeroSection } from "@/components/sections/HeroSection";
import { IntroSection } from "@/components/sections/IntroSection";
import { MissionSection } from "@/components/sections/MissionSection";
import { PricingPlansSection } from "@/components/landing/PricingPlansSection";
import { TrustSection } from "@/components/sections/TrustSection";
import { WhatWeDoSection } from "@/components/sections/WhatWeDoSection";

export function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <LandingHeader />
      <main className="flex-1">
        <HeroSection />
        <IntroSection />
        <AboutSection />
        <WhatWeDoSection />
        <MissionSection />
        <FeaturesSection />
        <PricingPlansSection />
        <TrustSection />
        <FinalCtaSection />
      </main>
      <LandingFooter />
    </div>
  );
}
