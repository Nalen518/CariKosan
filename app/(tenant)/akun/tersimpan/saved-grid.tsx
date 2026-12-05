"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Columns } from "@phosphor-icons/react";
import { ListingCard, type ListingCardProps } from "@/components/listing-card";
import { buttonVariants } from "@/components/ui/button";

// FR-FAV-01 saved list + FR-FAV-02 pick 2–3 to compare (FAV-04 on /bandingkan).
export function SavedGrid({ cards }: { cards: ListingCardProps[] }) {
  const router = useRouter();
  const [picked, setPicked] = useState<string[]>([]);
  const canCompare = picked.length >= 2 && picked.length <= 3;

  // SaveButton (FAV-03) updates the shared ["favorites","ids"] query; reload the list when it shrinks.
  const { data: ids } = useQuery<Set<string>>({ queryKey: ["favorites", "ids"], enabled: false });
  const lastSize = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (!ids) return;
    if (lastSize.current !== undefined && ids.size < lastSize.current) router.refresh();
    lastSize.current = ids.size;
  }, [ids, router]);

  return (
    <>
      <div className="flex items-center justify-between">
        <div className="flex flex-col gap-1">
          <h2 className="text-ink text-xl leading-7 font-semibold">{cards.length} kos tersimpan</h2>
          <p className="text-ink-soft text-sm">Pilih 2 sampai 3 kos untuk dibandingkan.</p>
        </div>
        <Link
          href={canCompare ? `/bandingkan?ids=${picked.join(",")}` : "#"}
          aria-disabled={!canCompare}
          onClick={(e) => !canCompare && e.preventDefault()}
          className={`${buttonVariants()} aria-disabled:pointer-events-none aria-disabled:opacity-50`}
        >
          <Columns aria-hidden />
          Bandingkan {picked.length ? `${picked.length} ` : ""}kos
        </Link>
      </div>

      <ul className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => {
          const isPicked = picked.includes(card.id);
          return (
            <li key={card.id} className="flex flex-col gap-2.5">
              <ListingCard {...card} />
              <label className="text-ink-soft flex cursor-pointer items-center gap-2.5 text-sm">
                <input
                  type="checkbox"
                  checked={isPicked}
                  disabled={!isPicked && picked.length >= 3}
                  onChange={() =>
                    setPicked((p) => (isPicked ? p.filter((x) => x !== card.id) : [...p, card.id]))
                  }
                  className="accent-primary size-5"
                />
                Pilih untuk bandingkan
                <span className="sr-only"> {card.name}</span>
              </label>
            </li>
          );
        })}
      </ul>
    </>
  );
}
