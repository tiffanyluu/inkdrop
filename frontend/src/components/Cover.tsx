interface CoverProps {
  titleName: string;
  coverUrl: string | null;
  className: string;
}

export default function Cover({ titleName, coverUrl, className }: CoverProps) {
  if (coverUrl === null) {
    return <div className={`shrink-0 bg-stone-200 ${className}`} />;
  }
  return (
    <img
      src={"/api/covers?url=" + encodeURIComponent(coverUrl)}
      alt={titleName}
      className={`shrink-0 object-cover ${className}`}
    />
  );
}
