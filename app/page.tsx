import { AihubLanding } from "@/components/landing/aihub-landing";

// Read AIHUB_PUBLIC_TRIAL_API_KEY at request time, not at image build time.
export const dynamic = "force-dynamic";

export default function LandingPage() {
  return <AihubLanding signedIn={false} />;
}
