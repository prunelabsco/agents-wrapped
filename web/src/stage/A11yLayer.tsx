export function A11yLayer({
  text,
  className,
}: {
  text: string;
  className?: string;
}) {
  return (
    <p className={className} aria-live="polite" aria-atomic>
      {text}
    </p>
  );
}
