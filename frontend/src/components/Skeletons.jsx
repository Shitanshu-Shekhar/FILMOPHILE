export const MovieCardSkeleton = () => (
  <div className="shrink-0 w-[160px] sm:w-[190px] md:w-[205px]">
    <div className="aspect-[2/3] w-full rounded-md skeleton mb-2.5" />
    <div className="h-3.5 w-3/4 rounded skeleton mb-1.5" />
    <div className="h-3 w-1/2 rounded skeleton" />
  </div>
);

export const CarouselSkeleton = ({ count = 7 }) => (
  <div className="mb-12">
    <div className="h-7 w-52 rounded skeleton mb-5" />
    <div className="flex gap-4 sm:gap-5 overflow-hidden">
      {Array.from({ length: count }).map((_, i) => (
        <MovieCardSkeleton key={i} />
      ))}
    </div>
  </div>
);

export const HeroSkeleton = () => (
  <div className="relative h-[74vh] min-h-[520px] max-h-[760px] w-full skeleton" />
);
