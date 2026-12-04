import { CircleHelp } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

/** Label com ? explicativo (evita dúvida nos campos sensíveis). */
export function FieldHint({ label, hint }: { label: string; hint: string }) {
  return (
    <TooltipProvider delayDuration={200}>
      <span className="inline-flex items-center gap-1.5">
        <span>{label}</span>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              className="inline-flex text-muted-foreground hover:text-foreground"
              aria-label={`Ajuda: ${label}`}
            >
              <CircleHelp className="h-3.5 w-3.5" />
            </button>
          </TooltipTrigger>
          <TooltipContent side="top" className="max-w-xs text-left font-normal leading-relaxed">
            {hint}
          </TooltipContent>
        </Tooltip>
      </span>
    </TooltipProvider>
  );
}
