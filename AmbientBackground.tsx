export function AmbientBackground() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
      <div className="absolute inset-0 bg-surface dark:bg-night-950" />
      <div className="absolute -top-40 left-[8%] h-[34rem] w-[34rem] rounded-full bg-primary-600/20 blur-[120px] motion-reduce:bg-primary-600/10 dark:bg-primary-600/25 animate-orb-a" />
      <div className="absolute top-[30%] right-[-10%] h-[30rem] w-[30rem] rounded-full bg-blue-600/15 blur-[120px] motion-reduce:bg-blue-600/10 dark:bg-blue-600/20 animate-orb-b" />
      <div className="absolute bottom-[-15%] left-[30%] h-[26rem] w-[26rem] rounded-full bg-accent-500/12 blur-[110px] motion-reduce:bg-accent-500/10 dark:bg-accent-500/15 animate-orb-c" />
      <div className="absolute left-[15%] top-[20%] hidden h-1.5 w-1.5 rounded-full bg-primary-400/50 lg:block" />
      <div className="absolute right-[20%] top-[45%] hidden h-1 w-1 rounded-full bg-accent-400/50 lg:block" />
      <div className="absolute bottom-[25%] left-[55%] hidden h-1 w-1 rounded-full bg-pink-500/40 lg:block" />
    </div>
  );
}
