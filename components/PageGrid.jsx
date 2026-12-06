"use client";
import PageThumbnail from "@/components/PageThumbnail";
import { useLanguage } from "@/lib/i18n/LanguageContext";

export default function PageGrid({
  pages,
  pdfDocument,
  renderQueue,
  thumbnailUrls,
  onThumbnailReady,
  selectedPages,
  onToggleSelect,
  onClassify,
  onPreview,
}) {
  const { t } = useLanguage();

  if (!pages || pages.length === 0) {
    return (
      <div className="rounded-xl border border-dashed bg-surface px-6 py-12 text-center text-sm text-muted-foreground">
        {t.grid.empty}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
      {pages.map((page) => (
        <PageThumbnail
          key={page.pageNumber}
          page={page}
          pdfDocument={pdfDocument}
          renderQueue={renderQueue}
          thumbnailUrl={thumbnailUrls.get(page.pageNumber)}
          onThumbnailReady={onThumbnailReady}
          selected={selectedPages.has(page.pageNumber)}
          onToggleSelect={onToggleSelect}
          onClassify={onClassify}
          onPreview={onPreview}
        />
      ))}
    </div>
  );
}
