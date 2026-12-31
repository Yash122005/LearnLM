import { MotionConfig } from "framer-motion";
import { AnswersMarquee } from "../components/AnswersMarquee";
import { ArchitectureSection } from "../components/ArchitectureSection";
import { FaqSection } from "../components/FaqSection";
import { FeaturesBento } from "../components/FeaturesBento";
import { HeroSection } from "../components/HeroSection";
import { HowItWorksSection } from "../components/HowItWorksSection";
import { LandingFooter } from "../components/LandingFooter";
import { LandingNavbar } from "../components/LandingNavbar";

/**
 * Public marketing / product showcase landing page at `/`.
 * Wrapped in MotionConfig reducedMotion="user" for accessibility.
 */
export default function LandingPage() {
  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-main text-foreground">
        <LandingNavbar />
        <main>
          <HeroSection />
          <AnswersMarquee />
          <FeaturesBento />
          <HowItWorksSection />
          <ArchitectureSection />
          <FaqSection />
        </main>
        <LandingFooter />
      </div>
    </MotionConfig>
  );
}
