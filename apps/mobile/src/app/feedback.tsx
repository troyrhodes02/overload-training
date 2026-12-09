import { FeedbackScreen } from "../account/FeedbackScreen";
import { loadScreenshotAttachment } from "../account/native-picker";

// OVE-252 (RD-9; review #5): the Screenshot row only on a build that has the
// native image picker; otherwise the form sends text only.
const Attachment = loadScreenshotAttachment();

/**
 * A6 Send feedback (Pitch 21j design §6 A6): a root modal, so Settings and
 * Help & guides open one form (`?category=question` from Help; the search
 * words from "Not what you need?" arrive in memory, never as a route param,
 * Overload 2.0 A5 RD-A5-92).
 */
export default function FeedbackRoute() {
  return <FeedbackScreen Attachment={Attachment ?? undefined} />;
}
