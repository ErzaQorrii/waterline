import { motion, useReducedMotion } from "motion/react";

const FACTORS = [
  {
    title: "How strong the evidence is",
    body: "Each flagged ingredient carries a mild, moderate or high rating based on how often it causes reactions in published patch-test and eye-clinic data.",
    detail: "High counts eight times as much as mild. Active presets raise matching ingredients by 60%.",
  },
  {
    title: "Where it sits on the label",
    body: "Ingredients are listed from most to least concentrated, so the first few carry full weight and later ones count for less.",
    detail: "Shade lists marked +/- count for half.",
  },
  {
    title: "Where you put the product",
    body: "The same preservative matters more in mascara than in a face wash you rinse off after a minute.",
    detail: "Eye area raises the weight; rinse-off lowers it.",
  },
];

const PATCH_TEST = [
  { verb: "Apply", text: "a small amount behind the ear or on the inner arm, twice a day." },
  { verb: "Wait", text: "for 5 to 7 days and watch for redness, itching or bumps." },
  { verb: "Try", text: "it on a small patch of the outer eyelid only if nothing happened." },
];

export function Method() {
  const reduce = useReducedMotion();
  return (
    <section id="method" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
      <div className="grid gap-12 lg:grid-cols-[1fr_1.3fr] lg:gap-20">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <h2 className="max-w-[18ch] text-3xl font-semibold tracking-tight text-ink md:text-4xl">
            How the score works
          </h2>
          <p className="mt-4 max-w-[52ch] text-ink-2">
            The score runs from 0 to 100 and combines three factors. Anything on your trigger list overrides the score
            and is marked to avoid.
          </p>
        </div>

        <ol className="grid gap-10">
          {FACTORS.map((factor, i) => (
            <motion.li
              key={factor.title}
              initial={reduce ? false : { opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.4 }}
              transition={{ duration: 0.6, delay: i * 0.06, ease: [0.16, 1, 0.3, 1] }}
              className="grid grid-cols-[auto_1fr] gap-x-5"
            >
              <span className="font-mono text-sm text-accent">{i + 1}</span>
              <div>
                <h3 className="text-lg font-semibold text-ink">{factor.title}</h3>
                <p className="mt-2 max-w-[58ch] text-ink-2">{factor.body}</p>
                <p className="mt-2 font-mono text-xs text-ink-3">{factor.detail}</p>
              </div>
            </motion.li>
          ))}
        </ol>
      </div>

      <div className="mt-20 rounded-2xl bg-accent-soft p-6 sm:p-10">
        <div className="grid gap-8 lg:grid-cols-[1fr_2fr] lg:items-start">
          <div>
            <h3 className="text-2xl font-semibold tracking-tight text-ink">A low score is not a guarantee</h3>
            <p className="mt-3 text-ink-2">
              Allergy is personal. Before a new product goes near your eyes, test it.
            </p>
          </div>
          <ul className="grid gap-4 sm:grid-cols-3">
            {PATCH_TEST.map((step) => (
              <li key={step.verb} className="rounded-2xl bg-surface p-5">
                <p className="font-semibold text-ink">{step.verb}</p>
                <p className="mt-1 text-sm text-ink-2">{step.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
