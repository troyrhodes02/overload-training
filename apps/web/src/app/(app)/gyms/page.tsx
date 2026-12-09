import Link from "next/link";
import { BuildingComplex, Plus } from "lucide-react";
import { IconTile } from "@/components/layered/grouped-list";
import { Button } from "@/components/ui/button";
import { CreatedToast } from "@/components/feedback/created-toast";
import { EmptyState } from "@/components/feedback/empty-state";
import { tourAnchor } from "@/lib/tour/steps";
import { GymRowMenu } from "@/components/gyms/gym-row-menu";
import { listActiveGyms } from "@/lib/gyms/queries";
import { requireAccount } from "@/lib/data/account";

export const metadata = { title: "Gyms · Overload" };

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function GymsPage({ searchParams }: PageProps) {
  const account = await requireAccount();
  const [{ created }, gyms] = await Promise.all([
    searchParams,
    listActiveGyms(account),
  ]);

  return (
    <section className="space-y-4 pb-20 md:pb-0">
      <CreatedToast show={created === "1"} message="Gym added" />
      <div className="flex items-center justify-between gap-3">
        <h1
          className="text-[28px] leading-[34px] font-semibold tracking-[-0.02em]"
          {...tourAnchor("page-gyms")}
        >
          Gyms
        </h1>
        <Button asChild variant="outline" className="hidden md:inline-flex">
          <Link href="/gyms/new">
            <Plus aria-hidden />
            Add gym
          </Link>
        </Button>
      </div>

      {gyms.length === 0 ? (
        <EmptyState
          title="No gyms yet. Add the gym you train at."
          action={
            <Button asChild variant="outline">
              <Link href="/gyms/new">Add gym</Link>
            </Button>
          }
        />
      ) : (
        <ul className="layered-card divide-y divide-edge overflow-hidden rounded-card">
          {gyms.map((gym) => (
            <li
              key={gym.id}
              className="flex min-h-14 items-center gap-3 py-2 pr-1 pl-4"
            >
              {/* A4 design P4: the gyms icon tile. */}
              <IconTile icon={BuildingComplex} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] leading-[21px] font-medium">
                  {gym.name}
                </p>
                {/* Plain text only: never a map or an external link. */}
                {gym.address && (
                  <p className="truncate text-[13px] leading-[18px] text-text-secondary">
                    {gym.address}
                  </p>
                )}
              </div>
              <GymRowMenu gymId={gym.id} name={gym.name} />
            </li>
          ))}
        </ul>
      )}

      {/* Thumb-reach primary action on phones, at the bottom edge. */}
      <div className="fixed inset-x-0 bottom-(--tabbar-space) z-10 border-t border-edge bg-canvas/95 px-4 py-3 backdrop-blur md:hidden">
        <Button asChild className="h-11 w-full">
          <Link href="/gyms/new">
            <Plus aria-hidden />
            Add gym
          </Link>
        </Button>
      </div>
    </section>
  );
}
