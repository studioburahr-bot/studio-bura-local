import { cn } from "@/lib/utils";
import SectionGrid from "./SectionGrid";
import SectionLabel from "./SectionLabel";
import { RichParagraphs } from "./RichText";
import type { CapabilityIntroContent } from "./types";

// Introduces a capability: an optional label, h2 (Statement) and Body paragraphs, 12px apart (Figma gap
// 12, the same as the Overview's heading-to-body gap). Cols 1-6 from md, full width below.
// className goes on the section (e.g. padding where the page's other sections are images);
// headingClassName and bodyClassName replace the h2's and the paragraphs' text sizes where a page needs its own.
const CapabilityIntro = ({
  intro,
  overlay,
  overlayOffset,
  className,
  headingClassName,
  bodyClassName,
}: {
  intro: CapabilityIntroContent;
  overlay?: string;
  overlayOffset?: string;
  className?: string;
  headingClassName?: string;
  bodyClassName?: string;
}) => (
  <SectionGrid data-section="capability-intro" overlay={overlay} overlayOffset={overlayOffset} className={className}>
    <div className="col-span-12 flex flex-col gap-3 md:col-span-6">
      {intro.label && <SectionLabel>{intro.label}</SectionLabel>}
      <h2 className={cn("text-balance text-statement font-bold text-ink", headingClassName)}>{intro.heading}</h2>
      <RichParagraphs paragraphs={intro.paragraphs} className={cn("gap-7 text-body text-ink", bodyClassName)} />
    </div>
  </SectionGrid>
);

export default CapabilityIntro;
