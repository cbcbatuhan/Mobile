type Props = {
  title: string;
  description: string;
  bullets?: string[];
};

export function ConsoleSectionIntro({ title, description, bullets }: Props) {
  return (
    <div className="max-w-3xl space-y-4">
      <div>
        <h1 className="font-meta text-xl font-semibold text-white sm:text-2xl">{title}</h1>
        <p className="mt-2 text-sm text-slate-400">{description}</p>
      </div>
      {bullets?.length ? (
        <ul className="list-disc space-y-1 pl-5 text-sm text-slate-300">
          {bullets.map((b) => (
            <li key={b}>{b}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
