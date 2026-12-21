'use client';

export function ScrollSlideSection({
  children,
  className = 'bg-white',
  tall = false,
}: {
  children: React.ReactNode;
  className?: string;
  tall?: boolean;
}) {
  return (
    <section
      className={`landing-slide relative w-full overflow-hidden rounded-2xl border border-slate-100 h-[calc(100vh-64px)] ${className}`}
    >
      <div
        className={`landing-slide-inner w-full ${
          tall ? 'h-auto pb-[16vh]' : 'flex min-h-full flex-col justify-center'
        }`}
      >
        {children}
      </div>
    </section>
  );
}
