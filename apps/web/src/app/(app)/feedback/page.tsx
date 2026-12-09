import { requireAccount } from "@/lib/data/account";
import { feedbackPrefill } from "@/lib/feedback/prefill";
import { SendFeedback } from "@/components/send-feedback/send-feedback-form";

export const metadata = { title: "Send feedback · Overload" };

/**
 * Send feedback (Admin Center & Feedback design doc Screen 10; spec §10.1).
 * Every signed-in lifter, on every plan (Free; no capability check). The
 * message goes to the owner's inbox with nothing attached. Since Overload
 * 2.0 A5 (RD-A5-7, RD-A5-85), `?category=` chooses the category from Help,
 * and the form reads Help's search words from `#message=` in the browser, so
 * they never reach the server; the lifter edits and sends it, or not.
 */
export default async function FeedbackPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string | string[] }>;
}) {
  await requireAccount();
  return <SendFeedback prefill={feedbackPrefill(await searchParams)} />;
}
