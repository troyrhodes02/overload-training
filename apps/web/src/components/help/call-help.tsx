import type { CallHelp } from "@overload/shared/help/contextual";
import { HelpSteps, HelpText, ToneTag } from "./article-body";

/**
 * CX1 The call sheet's explanation (Overload 2.0 A5, design §12 CX1;
 * `p3t-workoutHelp-*`; spec §8.7, RD-A5-8): the call's own tag and action,
 * the plan's range and the call's evidence exactly as the engine wrote them,
 * then the kind's explanation and two steps from `callHelp`. Nothing here
 * computes, rounds or rewords a value: every number is one the call already
 * carried or one the shared progression config supplies. Pure markup.
 */
export function CallHelpView({ model }: { model: CallHelp }) {
  return (
    <div className="grid gap-3" data-call-help="">
      <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
        {model.tag ? <ToneTag tone={model.tag} /> : null}
        <span
          className="text-base leading-[22px] font-semibold tabular-nums"
          data-call-help-action=""
        >
          {model.action}
        </span>
      </p>
      <p className="text-base leading-6 text-foreground tabular-nums">
        {model.planLine ? <>{model.planLine} </> : null}
        <strong className="font-semibold" data-call-help-evidence="">
          {model.evidence}
        </strong>{" "}
        <HelpText text={model.explanation} />
      </p>
      {model.steps.length > 0 ? <HelpSteps items={model.steps} /> : null}
    </div>
  );
}
