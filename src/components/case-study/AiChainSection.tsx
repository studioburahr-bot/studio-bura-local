import { cn } from "@/lib/utils";
import SectionGrid from "./SectionGrid";
import SectionLabel from "./SectionLabel";
import AiChainMotion from "./AiChainMotion";
import { RichParagraphs } from "./RichText";
import type { AiChainContent, ChainDiagramContent } from "./types";

// "How I used AI": label, h2 and intro (cols 1-6 from md, 12px apart, like CapabilityIntro), the chain
// motion with its caption (full width), then two lists, each a label over its items (12px apart):
// cols 1-5 and 8-12 from md, top-aligned; stacked below md. Blocks are 64px apart.
const AiChainSection = ({
  content,
  chain,
  overlay,
}: {
  content: AiChainContent;
  chain: ChainDiagramContent;
  overlay?: string;
}) => (
  <SectionGrid data-section="ai-chain" className="gap-y-16" overlay={overlay}>
    <div className="col-span-12 flex flex-col gap-3 md:col-span-6">
      <SectionLabel>{content.label}</SectionLabel>
      <h2 className="text-balance text-statement font-bold text-ink">{content.heading}</h2>
      <RichParagraphs paragraphs={content.intro} className="gap-7 text-body text-ink" />
    </div>
    <AiChainMotion content={content} chain={chain} className="col-span-12" />
    {content.columns.map((column, i) => (
      <div
        key={column.label}
        className={cn("col-span-12 flex flex-col gap-3 md:col-span-5", i === 0 ? "md:col-start-1" : "md:col-start-8")}
      >
        <SectionLabel>{column.label}</SectionLabel>
        <ul className="flex list-disc flex-col gap-3 pl-5 text-body text-ink marker:text-ink-muted">
          {column.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>
    ))}
  </SectionGrid>
);

export default AiChainSection;
