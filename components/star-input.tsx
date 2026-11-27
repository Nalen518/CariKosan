import { Star } from "@phosphor-icons/react/dist/ssr";

// Native radios, no client JS: stars after the checked one turn grey.
export function StarInput({ legend, name }: { legend: string; name: string }) {
  return (
    <fieldset>
      <legend className="text-ink mb-2.5 font-semibold">{legend}</legend>
      <div className="flex gap-1.5">
        {[1, 2, 3, 4, 5].map((n) => (
          <label
            key={n}
            className="text-rating has-focus-visible:ring-ring [label:has(:checked)~&]:text-border-strong cursor-pointer rounded-sm has-focus-visible:ring-2"
          >
            <input
              type="radio"
              name={name}
              value={n}
              defaultChecked={n === 4}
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
