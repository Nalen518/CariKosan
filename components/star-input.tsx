import { Star } from "@phosphor-icons/react/dist/ssr";

// Native radios, no client JS: stars up to the checked one turn gold, all grey until one is picked. No default (REV-02 rating is a choice).
export function StarInput({ legend, name }: { legend: string; name: string }) {
  return (
    <fieldset>
      <legend className="text-ink mb-2.5 font-semibold">{legend}</legend>
      <div className="flex gap-1.5">
        {[1, 2, 3, 4, 5].map((n) => (
          <label
            key={n}
            className="text-border-strong has-checked:text-rating [&:has(~label_:checked)]:text-rating has-focus-visible:ring-ring cursor-pointer rounded-sm has-focus-visible:ring-2"
          >
            <input
              type="radio"
              name={name}
              value={n}
              required
              className="sr-only"
              aria-label={`${n} dari 5 bintang`}
            />
            <Star size={36} weight="fill" aria-hidden />
          </label>
        ))}
      </div>
    </fieldset>
  );
}
