import { OpenSharedForm } from "@/components/sharing/open-shared-form";

export const metadata = { title: "Open a shared workout · Overload" };

/** Pitch 27 S3: paste a link or code someone sent. */
export default function OpenSharedWorkoutPage() {
  return (
    <section className="mx-auto max-w-2xl">
      <OpenSharedForm />
    </section>
  );
}
