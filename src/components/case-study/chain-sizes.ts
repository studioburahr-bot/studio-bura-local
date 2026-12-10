// Shared by ChainDiagram and AiChainMotion, so the motion's corrected chain lines up with the static one.

// The chain row's sizes in px, matching ChainDiagram's classes (w-36 h-20 cards, w-10 connectors, w-32 gate).
export const CHAIN_SIZES = { card: 144, cardHeight: 80, connector: 40, gate: 128 } as const;

// The time gate's pill: mono text in a surface box with an accent border.
export const GATE_PILL = "rounded border border-project-accent bg-surface font-mono text-diagram-mono text-ink-muted";
