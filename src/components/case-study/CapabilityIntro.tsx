import SectionGrid from "./SectionGrid";
import SectionLabel from "./SectionLabel";
import { RichParagraphs } from "./RichText";
import type { CapabilityIntroContent } from "./types";

// Introduces a capability: an optional label, h2 (Statement) and Body paragraphs, 12px apart (Figma gap
// 12, the same as the Overview's heading-to-body gap). Cols 1-6 from md, full width below.
// className goes on the section (e.g. padding where the page's other sections are images).
const CapabilityIntro = ({
  intro,
  overlay,
  overlayOffset,
  className,
}: {
  intro: CapabilityIntroContent;
  overlay?: string;
  overlayOffset?: string;
  className?: string;
}) => (
  <SectionGrid data-section="capability-intro" overlay={overlay} overlayOffset={overlayOffset} className={className}>
    <div className="col-span-12 flex flex-col gap-3 md:col-span-6">
      {intro.label && <SectionLabel>{intro.label}</SectionLabel>}
      <h2 className="text-balance text-statement font-bold text-ink">{intro.heading}</h2>
      <RichParagraphs paragraphs={intro.paragraphs} className="gap-7 text-body text-ink" />
    </div>
  </SectionGrid>
);

export default CapabilityIntro;
