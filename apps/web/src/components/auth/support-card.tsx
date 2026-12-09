import Link from "next/link";
import { Mail, MessageSquare } from "lucide-react";
import { PRIVACY_POLICY_PATH } from "@overload/shared/legal/privacy";
import { LayeredCard } from "@/components/layered/card";
import { Button } from "@/components/ui/button";

/**
 * The contact card (Public Accounts design doc Screen 9, D5; spec §6, R10),
 * at the bottom of the public Help & guides since Overload 2.0 A5
 * (`/help#contact`; spec §10.1, RD-A5-11, RD-A5-36; design §11 PW1), restyled
 * to the Layered tokens. Two variants, chosen by whether the visitor is
 * signed in (the session's presence only, never account data):
 *
 *  - Signed OUT: a plain contact affordance — the support address and a
 *    `mailto:` button that opens the visitor's own mail client. It is NOT a
 *    database-writing form: a signed-out write path would be an
 *    unauthenticated write and an abuse surface the pitch rules out
 *    (CLAUDE.md: no new unauthenticated write paths). The `mailto:` is the
 *    one external link allowed here, because it is the contact mechanism
 *    itself. The public frame's header carries Sign in, so the card no
 *    longer repeats it (the A5 preview's contact card).
 *
 *  - Signed IN: the same card, but the primary action is "Send feedback" →
 *    /feedback (the existing, richer path that writes to the owner's inbox),
 *    with the support address shown only as a muted fallback.
 *
 * The support address is resolved on the server (supportEmail()) and passed in,
 * so this component holds no secret. Static markup — no client interactivity.
 */
export function SupportCard({
  signedIn,
  supportAddress,
}: {
  signedIn: boolean;
  supportAddress: string;
}) {
  if (signedIn) {
    return (
      <LayeredCard className="grid max-w-[520px] gap-3 p-5">
        <div className="space-y-1.5">
          <h2 className="text-[17px] leading-[22px] font-semibold">Get help</h2>
          <p className="text-[15px] leading-[21px] text-text-secondary">
            You can send feedback or a question from inside Overload.
          </p>
        </div>
        <Button asChild className="w-full">
          <Link href="/feedback">
            <MessageSquare aria-hidden="true" />
            Send feedback
          </Link>
        </Button>
        <p className="text-center text-[13px] text-text-secondary">
          Or email{" "}
          <a
            href={`mailto:${supportAddress}`}
            className="text-foreground underline-offset-4 hover:underline"
          >
            {supportAddress}
          </a>
        </p>
        <PrivacyLine />
      </LayeredCard>
    );
  }

  return (
    <LayeredCard className="grid max-w-[520px] gap-3 p-5">
      <div className="space-y-1.5">
        <h2 className="text-[17px] leading-[22px] font-semibold">Get help</h2>
        <p className="text-[15px] leading-[21px] text-text-secondary">
          Email the person who runs Overload and they&apos;ll get back to you.
        </p>
      </div>
      <p className="text-base text-foreground">{supportAddress}</p>
      <Button asChild className="w-full">
        <a href={`mailto:${supportAddress}`}>
          <Mail aria-hidden="true" />
          Email support
        </a>
      </Button>
      <PrivacyLine />
    </LayeredCard>
  );
}

/** How Overload handles your data (OVE-265): the public privacy policy. */
function PrivacyLine() {
  return (
    <p className="text-center text-[13px] text-text-secondary">
      <Link
        href={PRIVACY_POLICY_PATH}
        className="underline-offset-4 hover:text-foreground hover:underline"
      >
        Privacy Policy
      </Link>
    </p>
  );
}
