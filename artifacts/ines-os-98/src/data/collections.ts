export type SectionType =
  | 'concept'
  | 'design-process'
  | 'process'
  | 'garments'
  | 'editorial';

export interface CollectionSection {
  type: SectionType;
  titleEn: string;
  titleEs: string;
  /** Short description shown at the top of the section. */
  descEn?: string;
  descEs?: string;
  /** Image URLs for this section. Empty = placeholder slots shown. */
  images?: string[];
  /** Multiple named groups of images — rendered with a dashed divider between each. */
  groups?: { label?: string; images: string[] }[];
}

export interface Collection {
  id: string;
  nameEn: string;
  nameEs: string;
  year?: string;
  /** Optional cover image shown on the overview panel. */
  cover?: string;
  /** Short project description (3–5 lines). */
  descEn?: string;
  descEs?: string;
  sections: CollectionSection[];
  /**
   * If set, the Editorial folder in CollectionDetail acts as a Win98 shortcut
   * that opens the Editorial window pre-navigated to this project ID.
   */
  editorialId?: string;
}

export interface ApiCollectionSectionImage {
  id: number;
  src: string;
  groupLabel: string | null;
  groupSortOrder: number;
  sortOrder: number;
}

export interface ApiCollection {
  id: string;
  nameEn: string;
  nameEs: string;
  year: string | null;
  cover: string | null;
  descEn: string | null;
  descEs: string | null;
  editorialId: string | null;
  sortOrder: number;
  sections: ApiCollectionSection[];
}

export function apiToCollection(api: ApiCollection): Collection {
  return {
    id:          api.id,
    nameEn:      api.nameEn,
    nameEs:      api.nameEs,
    year:        api.year ?? undefined,
    cover:       api.cover ?? undefined,
    descEn:      api.descEn ?? undefined,
    descEs:      api.descEs ?? undefined,
    editorialId: api.editorialId ?? undefined,
    sections: api.sections.map((sec): CollectionSection => {
      const type = sec.type as SectionType;

      // Determine if images are grouped (any image has a non-null groupLabel)
      const hasGroups = sec.images.some(img => img.groupLabel !== null);

      if (hasGroups) {
        // Build groups: collect unique (groupSortOrder, groupLabel) combos, ordered
        const groupMap = new Map<number, { label: string | null; images: string[] }>();
        for (const img of sec.images) {
          const key = img.groupSortOrder;
          if (!groupMap.has(key)) groupMap.set(key, { label: img.groupLabel, images: [] });
          groupMap.get(key)!.images.push(img.src);
        }
        const groups = Array.from(groupMap.entries())
          .sort(([a], [b]) => a - b)
          .map(([, g]) => ({ label: g.label ?? undefined, images: g.images }));

        return {
          type, titleEn: sec.titleEn, titleEs: sec.titleEs,
          descEn: sec.descEn ?? undefined, descEs: sec.descEs ?? undefined,
          groups,
        };
      }

      // Ungrouped: flat images array
      return {
        type, titleEn: sec.titleEn, titleEs: sec.titleEs,
        descEn: sec.descEn ?? undefined, descEs: sec.descEs ?? undefined,
        images: sec.images.map(img => img.src),
      };
    }),
  };
}

export interface ApiCollectionSection {
  id: number;
  type: string;
  titleEn: string;
  titleEs: string;
  descEn: string | null;
  descEs: string | null;
  sortOrder: number;
  images: ApiCollectionSectionImage[];
}
