import { sql } from "drizzle-orm";
import { db, sustainabilityExperimentTable, travelGalleryTable } from "@workspace/db";
import { logger } from "./logger";

/**
 * Run lightweight idempotent data migrations at server startup.
 *
 * Each migration should be safe to run more than once (idempotent).
 * Order matters — add new migrations at the bottom.
 */
export async function runStartupMigrations() {
  try {
    // ── M1: Backfill sort_order = slot_index for sustainability experiments ──
    // When sort_order was introduced with DEFAULT 0, any existing row got 0
    // regardless of its slot_index. This ensures a stable initial ordering
    // (slot 0 first, slot 3 last) before any drag action is performed.
    await db.execute(sql`
      UPDATE sustainability_experiment
      SET sort_order = slot_index
      WHERE sort_order = 0 AND slot_index != 0
    `);

    // ── M3: Add is_static column to travel_gallery if missing ────────────────
    // The travel_gallery table existed before this column was added to the
    // schema.  On an existing deployment the column may not exist yet, which
    // would cause all S2/S3 operations (and runtime queries) to fail.
    // Using IF NOT EXISTS makes this idempotent — safe to run on every startup.
    await db.execute(sql`
      ALTER TABLE travel_gallery
      ADD COLUMN IF NOT EXISTS is_static boolean NOT NULL DEFAULT false
    `);

    // ── M4: Add messenger_reply_es / messenger_reply_en to about_bio ─────────
    // These columns store the Messenger auto-reply text (bilingual) so Inés can
    // edit it from the admin UI without touching code.
    await db.execute(sql`
      ALTER TABLE about_bio
      ADD COLUMN IF NOT EXISTS messenger_reply_es text
    `);
    await db.execute(sql`
      ALTER TABLE about_bio
      ADD COLUMN IF NOT EXISTS messenger_reply_en text
    `);

    // ── S1: Seed sustainability experiment slots with static photo paths ──────
    // Each slot is seeded with its static public path on first run.
    // onConflictDoNothing ensures existing rows (including any admin edits)
    // are never overwritten — this is purely a "fill empty table" guard.
    const experimentSeeds = [
      { slotIndex: 0, sortOrder: 0, src: "/experiments/experiment-01.jpg" },
      { slotIndex: 1, sortOrder: 1, src: "/experiments/experiment-02.jpg" },
      { slotIndex: 2, sortOrder: 2, src: "/experiments/experiment-03.jpg" },
      { slotIndex: 3, sortOrder: 3, src: "/experiments/experiment-04.jpg" },
    ] as const;

    await db
      .insert(sustainabilityExperimentTable)
      .values(experimentSeeds.map((s) => ({ ...s, updatedAt: new Date() })))
      .onConflictDoNothing();

    // ── S2: Seed static travel photos into travel_gallery ────────────────
    // These are the hardcoded photos from travel-photos.json.  Seeding them
    // into the DB lets every photo share the same sortOrder, so Inés can
    // drag-and-drop uploaded photos anywhere among the static ones.
    //
    // We identify static rows by is_static = true + src.  If the src already
    // exists in the table (regardless of is_static) we skip it so we never
    // create duplicates.  sortOrder starts at 100 to leave room below for
    // newly-uploaded photos that POST with maxOrder+1 (those will be appended
    // after the static batch).
    const staticTravelPhotos = [
      { src: "/travel/travel-39.jpg",  locationEs: "Escalera de Bramante · Ciudad del Vaticano", locationEn: "Bramante staircase · Vatican City",          dateEs: "Junio 2026",    dateEn: "June 2026",   sortOrder: 100 },
      { src: "/travel/travel-32.jpg",  locationEs: "Techo pintado · Ciudad del Vaticano",            locationEn: "Painted ceiling · Vatican City",           dateEs: "Junio 2026",    dateEn: "June 2026",   sortOrder: 101 },
      { src: "/travel/travel-144.jpg", locationEs: "Capilla gótica · Santa Croce, Florencia",         locationEn: "Gothic chapel · Santa Croce, Florence",    dateEs: "Junio 2026",    dateEn: "June 2026",   sortOrder: 102 },
      { src: "/travel/travel-139.jpg", locationEs: "Rollos de tela · mercería, Florencia",            locationEn: "Fabric rolls · haberdasher, Florence",     dateEs: "Junio 2026",    dateEn: "June 2026",   sortOrder: 103 },
      { src: "/travel/travel-141.jpg", locationEs: "Telas bordadas de lujo · Florencia",              locationEn: "Luxury embroidered fabrics · Florence",    dateEs: "Junio 2026",    dateEn: "June 2026",   sortOrder: 104 },
      { src: "/travel/travel-151.jpg", locationEs: "Túnel rojo D&G · Milán",                          locationEn: "Red D&G tunnel · Milan",                   dateEs: "Junio 2026",    dateEn: "June 2026",   sortOrder: 105 },
      { src: "/travel/travel-149.jpg", locationEs: "Vestido ombré cristales · Chapters, Milán",       locationEn: "Crystal ombré dress · Chapters, Milan",    dateEs: "Junio 2026",    dateEn: "June 2026",   sortOrder: 106 },
      { src: "/travel/travel-175.jpg", locationEs: "Fendi Baguettes de lentejuelas · Milán",          locationEn: "Fendi paillette Baguettes · Milan",        dateEs: "Junio 2026",    dateEn: "June 2026",   sortOrder: 107 },
      { src: "/travel/travel-160.jpg", locationEs: "Flores prensadas en plexiglás · Lago de Como",    locationEn: "Pressed flowers in plexiglass · Lake Como", dateEs: "Junio 2026",   dateEn: "June 2026",   sortOrder: 108 },
      { src: "/travel/travel-165.jpg", locationEs: "La Lanterna · Lago de Como",                      locationEn: "La Lanterna · Lake Como",                  dateEs: "Junio 2026",    dateEn: "June 2026",   sortOrder: 109 },
      { src: "/travel/travel-173.jpg", locationEs: "Quiosco con hiedra · campo veneciano",            locationEn: "Ivy-clad kiosk · Venetian campo",          dateEs: "Junio 2026",    dateEn: "June 2026",   sortOrder: 110 },
      { src: "/travel/travel-134.jpg", locationEs: "Callejuela al atardecer · Venecia",               locationEn: "Alley at dusk · Venice",                   dateEs: "Junio 2026",    dateEn: "June 2026",   sortOrder: 111 },
      { src: "/travel/travel-174.jpg", locationEs: "Vitrina Dior · bolsos Lady Dior",                 locationEn: "Dior window · Lady Dior bags",             dateEs: "Junio 2026",    dateEn: "June 2026",   sortOrder: 112 },
      { src: "/travel/travel-136.jpg", locationEs: "Taller de máscaras · Venecia",                    locationEn: "Mask workshop · Venice",                   dateEs: "Junio 2026",    dateEn: "June 2026",   sortOrder: 113 },
      { src: "/travel/travel-123.jpg", locationEs: "Ceramica Assunta · Positano",                     locationEn: "Ceramica Assunta · Positano",              dateEs: "Junio 2026",    dateEn: "June 2026",   sortOrder: 114 },
      { src: "/travel/travel-120.jpg", locationEs: "Bolsos limón de cuero · Amalfi",                  locationEn: "Lemon leather bags · Amalfi",              dateEs: "Junio 2026",    dateEn: "June 2026",   sortOrder: 115 },
      { src: "/travel/travel-52.jpg",  locationEs: "Puerto de Vernazza · Cinque Terre",               locationEn: "Vernazza harbour · Cinque Terre",          dateEs: "Junio 2026",    dateEn: "June 2026",   sortOrder: 116 },
      { src: "/travel/travel-64.jpg",  locationEs: "Esculturas al atardecer · Jujuy",                 locationEn: "Sunset sculptures · Jujuy",                dateEs: "Invierno 2022", dateEn: "Winter 2022", sortOrder: 117 },
      { src: "/travel/travel-59.jpg",  locationEs: "Vidriera · Jujuy",                                locationEn: "Stained glass · Jujuy",                    dateEs: "Invierno 2022", dateEn: "Winter 2022", sortOrder: 118 },
      { src: "/travel/travel-89.jpg",  locationEs: "Mural Art Nouveau · Buenos Aires",                locationEn: "Art Nouveau mural · Buenos Aires",         dateEs: "2024",          dateEn: "2024",        sortOrder: 119 },
      { src: "/travel/travel-90.jpg",  locationEs: "Dior Saddle · vitrina vintage · Buenos Aires",    locationEn: "Dior Saddle · vintage display · Buenos Aires", dateEs: "2024",      dateEn: "2024",        sortOrder: 120 },
    ] as const;

    for (const photo of staticTravelPhotos) {
      await db.execute(sql`
        INSERT INTO travel_gallery (src, location_es, location_en, date_es, date_en, sort_order, is_static)
        SELECT
          ${photo.src},
          ${photo.locationEs},
          ${photo.locationEn},
          ${photo.dateEs},
          ${photo.dateEn},
          ${photo.sortOrder},
          true
        WHERE NOT EXISTS (
          SELECT 1 FROM travel_gallery WHERE src = ${photo.src}
        )
      `);
    }

    // ── S3: One-time backfill of legacy travel_captions overrides ────────────
    // Before the gallery was unified, caption edits for hardcoded photos were
    // stored in travel_captions (keyed by the old numeric photoId).  Now that
    // all photos live in travel_gallery, we copy those overrides once into the
    // corresponding seeded rows so no previously-saved edits are lost.
    //
    // The src pattern is deterministic: /travel/travel-{photoId}.jpg
    //
    // This is truly one-time: after copying we DELETE the migrated rows from
    // travel_captions, so on every subsequent startup the UPDATE matches
    // nothing and the whole block is a no-op. If the table doesn't exist at
    // all (fresh DB) the DO block skips gracefully.
    await db.execute(sql`
      DO $$
      BEGIN
        IF EXISTS (
          SELECT 1 FROM information_schema.tables
          WHERE table_name = 'travel_captions'
        ) THEN
          -- Copy non-null legacy overrides into the unified travel_gallery rows.
          UPDATE travel_gallery g
          SET
            location_es = COALESCE(tc.location_es, g.location_es),
            location_en = COALESCE(tc.location_en, g.location_en),
            date_es     = COALESCE(tc.date_es,     g.date_es),
            date_en     = COALESCE(tc.date_en,     g.date_en)
          FROM travel_captions tc
          WHERE g.src       = '/travel/travel-' || tc.photo_id || '.jpg'
            AND g.is_static = true;

          -- Delete the source rows so this block is a no-op on next startup.
          -- Any future caption edits go to travel_gallery directly.
          DELETE FROM travel_captions
          WHERE photo_id IN (
            SELECT tc.photo_id
            FROM travel_captions tc
            JOIN travel_gallery g
              ON g.src = '/travel/travel-' || tc.photo_id || '.jpg'
             AND g.is_static = true
          );
        END IF;
      END
      $$;
    `);

    // ── M4: Create favorites_board table if missing ────────────────────────
    // Stores uploaded photos for the Favorites inspiration board.
    // (section, slot_index) is the composite primary key.
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS favorites_board (
        section     text    NOT NULL,
        slot_index  integer NOT NULL,
        object_path text    NOT NULL,
        updated_at  timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY (section, slot_index)
      )
    `);

    // ── M5: Create sketchbook_page table if missing ───────────────────────────
    // Stores sketchbook pages uploaded by the admin. Pages are ordered by
    // sort_order and can have optional chapter, caption, and annotation fields.
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS sketchbook_page (
        id           serial      PRIMARY KEY,
        src          text        NOT NULL,
        chapter      text,
        caption_es   text,
        caption_en   text,
        annotation_es text,
        annotation_en text,
        sort_order   integer     NOT NULL DEFAULT 0,
        created_at   timestamptz NOT NULL DEFAULT now()
      )
    `);

    // ── M5b: Seed static sketchbook pages ────────────────────────────────────
    // Insert the original 20 static sketchbook pages so they are always
    // present in the DB — even after the first admin upload switches the
    // viewer from static fallback to DB-driven mode.
    //
    // Each INSERT is guarded by WHERE NOT EXISTS so this is idempotent and
    // safe to run on every startup.
    {
      const staticPages = [
        { src: '/sketchbook/pages/page-01.jpg',              sortOrder: 1 },
        { src: '/sketchbook/pages/page-02.jpg',              sortOrder: 2 },
        { src: '/sketchbook/pages/page-03.jpg',              sortOrder: 3 },
        { src: '/sketchbook/pages/page-04.jpg',              sortOrder: 4 },
        { src: '/sketchbook/pages/page-05.jpg',              sortOrder: 5 },
        { src: '/sketchbook/sketch-jeremy-scott.jpg',        sortOrder: 6 },
        { src: '/sketchbook/sketch-coat.jpg',                sortOrder: 7 },
        { src: '/sketchbook/sketch-three-pieces.jpg',        sortOrder: 8 },
        { src: '/sketchbook/sketch-jersey-cancan.jpg',       sortOrder: 9 },
        { src: '/sketchbook/sketch-mini-faldas.jpg',         sortOrder: 10 },
        { src: '/sketchbook/sketch-jardineros.jpg',          sortOrder: 11 },
        { src: '/sketchbook/sketch-pantalones-sastre.jpg',   sortOrder: 12 },
        { src: '/sketchbook/sketch-color-swatches.jpg',      sortOrder: 13 },
        { src: '/sketchbook/sketch-embroidery-detail.jpg',   sortOrder: 14 },
        { src: '/sketchbook/sketch-shirt-variants.jpg',      sortOrder: 15 },
        { src: '/sketchbook/sketch-full-figure-purple.jpg',  sortOrder: 16 },
        { src: '/sketchbook/sketch-final-orange-purple.jpg', sortOrder: 17 },
        { src: '/sketchbook/collection-digital-lineup.png',  sortOrder: 18 },
        { src: '/sketchbook/design-corset-flatlay.png',      sortOrder: 19 },
        { src: '/sketchbook/collection-floor-spread.jpg',    sortOrder: 20 },
      ] as const;

      for (const page of staticPages) {
        await db.execute(sql`
          INSERT INTO sketchbook_page (src, sort_order)
          SELECT ${page.src}, ${page.sortOrder}
          WHERE NOT EXISTS (
            SELECT 1 FROM sketchbook_page WHERE src = ${page.src}
          )
        `);
      }
    }

    // ── M6: Create collections tables if missing ──────────────────────────────
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS collection (
        id           text        PRIMARY KEY,
        name_en      text        NOT NULL,
        name_es      text        NOT NULL,
        year         text,
        cover        text,
        desc_en      text,
        desc_es      text,
        editorial_id text,
        sort_order   integer     NOT NULL DEFAULT 0,
        created_at   timestamptz NOT NULL DEFAULT now(),
        updated_at   timestamptz NOT NULL DEFAULT now()
      )
    `);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS collection_section (
        id             serial      PRIMARY KEY,
        collection_id  text        NOT NULL REFERENCES collection(id) ON DELETE CASCADE,
        type           text        NOT NULL,
        title_en       text        NOT NULL,
        title_es       text        NOT NULL,
        desc_en        text,
        desc_es        text,
        sort_order     integer     NOT NULL DEFAULT 0
      )
    `);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS collection_section_image (
        id               serial      PRIMARY KEY,
        section_id       integer     NOT NULL REFERENCES collection_section(id) ON DELETE CASCADE,
        src              text        NOT NULL,
        group_label      text,
        group_sort_order integer     NOT NULL DEFAULT 0,
        sort_order       integer     NOT NULL DEFAULT 0,
        created_at       timestamptz NOT NULL DEFAULT now()
      )
    `);

    // ── S3: Seed static collections data ─────────────────────────────────────
    // Seeds the four existing collections from the static collections.ts file
    // so the desktop reads from the database rather than the static file.
    // Each INSERT is guarded so this block is idempotent.
    {
      type SeedSection = {
        type: string;
        titleEn: string;
        titleEs: string;
        descEn?: string;
        descEs?: string;
        images?: string[];
        groups?: { label?: string; images: string[] }[];
      };
      type SeedCollection = {
        id: string; nameEn: string; nameEs: string; year?: string;
        cover?: string; descEn?: string; descEs?: string;
        editorialId?: string; sortOrder: number;
        sections: SeedSection[];
      };

      const SEED_COLLECTIONS: SeedCollection[] = [
        {
          id: 'jhope', nameEn: 'J-Hope Collection', nameEs: 'Colección J-Hope',
          year: '2024', cover: '/collections/jhope/cover.png', editorialId: 'jhope',
          descEn: "Resurgence of Hope is a haute couture collection inspired by J-Hope's (BTS) artistic evolution across his albums Hope World, Jack in the Box and Hope on the Street. The collection explores rebirth, hope and identity through oversized garments, handcrafted embroidery and couture details, blending fashion, music and visual storytelling. Based on the original academic project developed in 2024.",
          descEs: 'Resurgence of Hope es una colección de alta costura inspirada en la evolución artística de J-Hope (BTS) y en sus álbumes Hope World, Jack in the Box y Hope on the Street. La colección explora el renacimiento, la esperanza y la identidad a través de prendas oversize, bordados artesanales y detalles de alta costura, combinando moda, música y narrativa visual. Basada en el proyecto académico original desarrollado en 2024.',
          sortOrder: 0,
          sections: [
            { type: 'concept',        titleEn: 'Inspiration / Concept', titleEs: 'Inspiración / Concepto', images: ['/collections/jhope/concept/concept-01.png','/collections/jhope/concept/concept-02.png','/collections/jhope/concept/concept-03.png','/collections/jhope/concept/concept-04.png','/collections/jhope/concept/concept-05.png','/collections/jhope/concept/concept-06.png'] },
            { type: 'design-process', titleEn: 'Design Process', titleEs: 'Bitácora', images: ['/collections/jhope/design-process/page-01.png','/collections/jhope/design-process/page-02.png','/collections/jhope/design-process/page-03.png','/collections/jhope/design-process/page-04.png','/collections/jhope/design-process/page-05.png','/collections/jhope/design-process/page-06.png','/collections/jhope/design-process/page-07.png','/collections/jhope/design-process/page-08.png','/collections/jhope/design-process/page-09.png','/collections/jhope/design-process/page-10.png','/collections/jhope/design-process/page-11.png','/collections/jhope/design-process/page-12.png','/collections/jhope/design-process/page-13.png','/collections/jhope/design-process/page-14.png','/collections/jhope/design-process/page-15.png','/collections/jhope/design-process/page-16.png','/collections/jhope/design-process/page-17.png','/collections/jhope/design-process/page-18.png','/collections/jhope/design-process/page-19.png','/collections/jhope/design-process/page-20.png','/collections/jhope/design-process/page-21.png','/collections/jhope/design-process/page-22.png','/collections/jhope/design-process/page-23.png','/collections/jhope/design-process/page-24.png','/collections/jhope/design-process/page-25.png','/collections/jhope/design-process/page-26.png','/collections/jhope/design-process/page-27.png','/collections/jhope/design-process/page-28.png','/collections/jhope/design-process/page-29.png','/collections/jhope/design-process/page-30.png','/collections/jhope/design-process/page-31.png','/collections/jhope/design-process/page-32.png','/collections/jhope/design-process/page-33.png','/collections/jhope/design-process/page-34.png','/collections/jhope/design-process/page-35.png','/collections/jhope/design-process/page-36.png','/collections/jhope/design-process/page-37.png','/collections/jhope/design-process/page-38.png','/collections/jhope/design-process/page-39.png','/collections/jhope/design-process/page-40.png'] },
            { type: 'process',        titleEn: 'Development', titleEs: 'Desarrollo', descEn: 'Development of materials and handcrafted details for the final collection concept.', descEs: 'Desarrollo de materiales y detalles artesanales para el concepto de la colección final.', images: ['/collections/jhope/process/dev-01.jpg','/collections/jhope/process/dev-02.jpg','/collections/jhope/process/IMG_1753.jpg','/collections/jhope/process/IMG_1761.jpg','/collections/jhope/process/IMG_1767.jpg','/collections/jhope/process/IMG_1772.jpg','/collections/jhope/process/IMG_1921.jpg','/collections/jhope/process/IMG_1924.jpg','/collections/jhope/process/paneles-01.png','/collections/jhope/process/paneles-02.png','/collections/jhope/process/paneles-03.png'] },
            { type: 'garments',       titleEn: 'Final Looks', titleEs: 'Prendas Finales', images: ['/collections/jhope/garments/look-01.jpg','/collections/jhope/garments/look-02.jpg','/collections/jhope/garments/look-03.jpg','/collections/jhope/garments/look-04.jpg','/collections/jhope/garments/look-05.jpg','/collections/jhope/garments/look-06.jpg','/collections/jhope/garments/look-07.jpg'] },
            { type: 'editorial',      titleEn: 'Editorial', titleEs: 'Editorial', images: [] },
          ],
        },
        {
          id: 'tango-libre', nameEn: 'Tango Collection', nameEs: 'Colección Tango',
          year: '2024', cover: '/collections/tango-libre/cover.jpg', editorialId: 'trabajo-tango',
          descEn: 'Tango Collection started from a traditional interpretation of tango and progressively evolved into a more personal vision. Throughout the design process, the original concept transformed into a collection that reflects my own aesthetic language, exploring color, materials, silhouettes and handcrafted details.\n\nThis project captures that creative transformation—from the initial proposal to the final tango look.',
          descEs: 'La Colección Tango partió de una interpretación tradicional del tango y fue evolucionando hacia una visión más personal. A lo largo del proceso de diseño, el concepto original se transformó en una colección que refleja mi propio lenguaje estético, explorando el color, los materiales, las siluetas y los detalles artesanales.\n\nEste proyecto captura esa transformación creativa—desde la propuesta inicial hasta el look final de tango.',
          sortOrder: 1,
          sections: [
            { type: 'concept', titleEn: 'Inspiration / Concept', titleEs: 'Inspiración / Concepto', images: ['/collections/tango-libre/concept/concept-1.png','/collections/tango-libre/concept/concept-2.png','/collections/tango-libre/concept/concept-4.png','/collections/tango-libre/concept/concept-5.png','/collections/tango-libre/concept/concept-6.png','/collections/tango-libre/concept/concept-10.png'] },
            { type: 'design-process', titleEn: 'Design Process', titleEs: 'Bitácora', groups: [{ label: 'Bitácora I', images: ['/collections/tango-libre/design-process/page-01.png','/collections/tango-libre/design-process/page-02.png','/collections/tango-libre/design-process/page-03.png','/collections/tango-libre/design-process/page-04.png','/collections/tango-libre/design-process/page-05.png','/collections/tango-libre/design-process/page-06.png','/collections/tango-libre/design-process/page-07.png','/collections/tango-libre/design-process/page-08.png','/collections/tango-libre/design-process/page-09.png','/collections/tango-libre/design-process/page-10.png','/collections/tango-libre/design-process/page-11.png','/collections/tango-libre/design-process/page-12.png'] }, { label: 'Bitácora II', images: ['/collections/tango-libre/design-process/b2-page-01.png','/collections/tango-libre/design-process/b2-page-02.png','/collections/tango-libre/design-process/b2-page-03.png','/collections/tango-libre/design-process/b2-page-04.png','/collections/tango-libre/design-process/b2-page-05.png','/collections/tango-libre/design-process/b2-page-06.png','/collections/tango-libre/design-process/b2-page-07.png','/collections/tango-libre/design-process/b2-page-08.png','/collections/tango-libre/design-process/b2-page-09.png','/collections/tango-libre/design-process/b2-page-10.png','/collections/tango-libre/design-process/b2-page-11.png','/collections/tango-libre/design-process/b2-page-12.png'] }] },
            { type: 'process', titleEn: 'Development', titleEs: 'Desarrollo', images: ['/collections/tango-libre/process/dev-01.jpg','/collections/tango-libre/process/dev-02.jpg','/collections/tango-libre/process/IMG_2673.jpg','/collections/tango-libre/process/IMG_3343.jpg','/collections/tango-libre/process/IMG_3788.jpg','/collections/tango-libre/process/IMG_5356.jpg'] },
            { type: 'garments', titleEn: 'Final Looks', titleEs: 'Prendas Finales', groups: [{ label: 'Colección "Fragilidad"', images: ['/collections/tango-libre/garments/fragilidad-01.png','/collections/tango-libre/garments/fragilidad-02.png','/collections/tango-libre/garments/fragilidad-03.png'] }, { label: 'Colección "Amor Primaveral Porteño"', images: ['/collections/tango-libre/garments/amor-primaveral-01.png'] }] },
            { type: 'editorial', titleEn: 'Editorial', titleEs: 'Editorial', images: [] },
          ],
        },
        {
          id: 'reverdeser', nameEn: 'Reverdeser Collection', nameEs: 'Colección Reverdeser',
          year: '2024', cover: '/collections/reverdeser/cover.jpg', editorialId: 'reverdeser',
          descEn: "Reverdeser is a conceptual fashion collection created in 2024 for a design competition. The project explores the environmental impact of meat consumption, focusing on deforestation, water consumption, and biodiversity loss. Through fashion, the collection seeks to encourage reflection on more sustainable ways of relating to nature.\n\nThe project was selected as a 4th place finalist in the competition and represents the complete conceptual development of the collection. The Editorial section will be populated with the final editorial photographs.",
          descEs: 'Reverdeser es una colección de moda conceptual creada en 2024 para un concurso de diseño. El proyecto explora el impacto ambiental del consumo de carne, con foco en la deforestación, el consumo de agua y la pérdida de biodiversidad. A través de la moda, la colección busca invitar a la reflexión sobre formas más sostenibles de relacionarnos con la naturaleza.\n\nEl proyecto fue seleccionado como finalista en 4.º lugar en el concurso y representa el desarrollo conceptual completo de la colección. La sección Editorial se completará con las fotografías editoriales finales.',
          sortOrder: 2,
          sections: [
            { type: 'concept', titleEn: 'Inspiration / Concept', titleEs: 'Inspiración / Concepto', images: ['/collections/reverdeser/concept/concept-1.png','/collections/reverdeser/concept/concept-2.png'] },
            { type: 'design-process', titleEn: 'Design Process', titleEs: 'Bitácora', images: ['/collections/reverdeser/design-process/page-02.png','/collections/reverdeser/design-process/page-03.png','/collections/reverdeser/design-process/page-04.png','/collections/reverdeser/design-process/page-05.png','/collections/reverdeser/design-process/page-06.png','/collections/reverdeser/design-process/page-07.png','/collections/reverdeser/design-process/page-08.png','/collections/reverdeser/design-process/page-09.png','/collections/reverdeser/design-process/page-10.png','/collections/reverdeser/design-process/page-11.png','/collections/reverdeser/design-process/page-12.png','/collections/reverdeser/design-process/page-13.png','/collections/reverdeser/design-process/page-14.png','/collections/reverdeser/design-process/page-15.png','/collections/reverdeser/design-process/page-16.png','/collections/reverdeser/design-process/page-17.png','/collections/reverdeser/design-process/page-18.png','/collections/reverdeser/design-process/page-19.png','/collections/reverdeser/design-process/page-20.png','/collections/reverdeser/design-process/page-21.png','/collections/reverdeser/design-process/page-22.png','/collections/reverdeser/design-process/page-23.png','/collections/reverdeser/design-process/page-24.png','/collections/reverdeser/design-process/page-25.png','/collections/reverdeser/design-process/page-26.png','/collections/reverdeser/design-process/page-27.png','/collections/reverdeser/design-process/page-28.png','/collections/reverdeser/design-process/page-29.png','/collections/reverdeser/design-process/page-30.png','/collections/reverdeser/design-process/page-31.png','/collections/reverdeser/design-process/page-32.png','/collections/reverdeser/design-process/page-33.png','/collections/reverdeser/design-process/page-34.png','/collections/reverdeser/design-process/page-35.png','/collections/reverdeser/design-process/page-36.png','/collections/reverdeser/design-process/page-37.png','/collections/reverdeser/design-process/page-38.png','/collections/reverdeser/design-process/page-39.png','/collections/reverdeser/design-process/page-40.png','/collections/reverdeser/design-process/page-41.png','/collections/reverdeser/design-process/page-42.png','/collections/reverdeser/design-process/page-43.png','/collections/reverdeser/design-process/page-44.png','/collections/reverdeser/design-process/page-45.png','/collections/reverdeser/design-process/page-46.png','/collections/reverdeser/design-process/page-47.png','/collections/reverdeser/design-process/page-48.png','/collections/reverdeser/design-process/page-49.png','/collections/reverdeser/design-process/page-50.png','/collections/reverdeser/design-process/page-51.png','/collections/reverdeser/design-process/page-52.png','/collections/reverdeser/design-process/page-53.png','/collections/reverdeser/design-process/page-54.png','/collections/reverdeser/design-process/page-55.png'] },
            { type: 'process', titleEn: 'Development', titleEs: 'Desarrollo', images: ['/collections/reverdeser/process/dev-01.jpg','/collections/reverdeser/process/dev-02.jpg','/collections/reverdeser/process/dev-03.jpg','/collections/reverdeser/process/dev-04.jpg','/collections/reverdeser/process/dev-05.jpg','/collections/reverdeser/process/dev-06.jpg','/collections/reverdeser/process/dev-07.jpg','/collections/reverdeser/process/dev-08.jpg','/collections/reverdeser/process/dev-09.jpg','/collections/reverdeser/process/dev-10.jpg','/collections/reverdeser/process/dev-11.jpg','/collections/reverdeser/process/dev-12.jpg'] },
            { type: 'garments', titleEn: 'Final Looks', titleEs: 'Prendas Finales', images: ['/collections/reverdeser/garments/final-looks-01.png'] },
            { type: 'editorial', titleEn: 'Editorial', titleEs: 'Editorial', images: [] },
          ],
        },
        {
          id: 'kids-pajama', nameEn: 'Kids Pajama Collection', nameEs: 'Colección Pijamas Infantiles',
          year: '2022', cover: '/collections/kids-pajama/cover.png', editorialId: 'kids-pajama',
          descEn: "Children's sleepwear collection developed in 2022 as a university project. Inspired by The Little Mermaid, the project explored sustainability, recycled materials, and environmental awareness through design.\n\nThis collection was developed as a conceptual design project through research, sketching, and illustration. The garments were never produced physically, so the final outcome consists of the completed design process and final fashion illustrations.",
          descEs: 'Colección de pijamas infantiles desarrollada en 2022 como proyecto universitario. Inspirada en La Sirenita, el proyecto exploró la sustentabilidad, el uso de materiales reciclados y la conciencia ambiental a través del diseño.\n\nEsta colección fue desarrollada como proyecto conceptual de diseño a través de investigación, bocetos e ilustración. Las prendas nunca fueron confeccionadas físicamente, por lo que el resultado final consiste en el proceso de diseño completo y las ilustraciones de moda finales.',
          sortOrder: 3,
          sections: [
            { type: 'concept', titleEn: 'Inspiration / Concept', titleEs: 'Inspiración / Concepto', images: ['/collections/kids-pajama/concept/concept-1.png','/collections/kids-pajama/concept/concept-2.png'] },
            { type: 'design-process', titleEn: 'Design Process', titleEs: 'Bitácora', images: ['/collections/kids-pajama/design-process/page-01.png','/collections/kids-pajama/design-process/page-02.png','/collections/kids-pajama/design-process/page-03.png','/collections/kids-pajama/design-process/page-04.png','/collections/kids-pajama/design-process/page-05.png','/collections/kids-pajama/design-process/page-06.png','/collections/kids-pajama/design-process/page-07.png','/collections/kids-pajama/design-process/page-08.png','/collections/kids-pajama/design-process/page-09.png','/collections/kids-pajama/design-process/page-10.png'] },
            { type: 'garments', titleEn: 'Final Looks', titleEs: 'Prendas Finales', images: ['/collections/kids-pajama/garments/final-looks-01.png'] },
            { type: 'editorial', titleEn: 'Editorial', titleEs: 'Editorial', images: [] },
          ],
        },
      ];

      for (const col of SEED_COLLECTIONS) {
        // Insert collection if not exists
        await db.execute(sql`
          INSERT INTO collection (id, name_en, name_es, year, cover, desc_en, desc_es, editorial_id, sort_order)
          SELECT ${col.id}, ${col.nameEn}, ${col.nameEs}, ${col.year ?? null},
                 ${col.cover ?? null}, ${col.descEn ?? null}, ${col.descEs ?? null},
                 ${col.editorialId ?? null}, ${col.sortOrder}
          WHERE NOT EXISTS (SELECT 1 FROM collection WHERE id = ${col.id})
        `);

        for (let si = 0; si < col.sections.length; si++) {
          const sec = col.sections[si];
          // Insert section if not exists
          await db.execute(sql`
            INSERT INTO collection_section (collection_id, type, title_en, title_es, desc_en, desc_es, sort_order)
            SELECT ${col.id}, ${sec.type}, ${sec.titleEn}, ${sec.titleEs},
                   ${sec.descEn ?? null}, ${sec.descEs ?? null}, ${si}
            WHERE NOT EXISTS (
              SELECT 1 FROM collection_section
              WHERE collection_id = ${col.id} AND type = ${sec.type}
            )
          `);

          // Seed images for this section (only if none exist)
          const allImages: Array<{ src: string; groupLabel: string | null; groupSortOrder: number }> = [];

          if (sec.groups) {
            sec.groups.forEach((g, gi) => {
              g.images.forEach((src) => {
                allImages.push({ src, groupLabel: g.label ?? null, groupSortOrder: gi });
              });
            });
          } else if (sec.images) {
            sec.images.forEach((src) => {
              allImages.push({ src, groupLabel: null, groupSortOrder: 0 });
            });
          }

          if (allImages.length > 0) {
            for (let ii = 0; ii < allImages.length; ii++) {
              const img = allImages[ii];
              await db.execute(sql`
                INSERT INTO collection_section_image (section_id, src, group_label, group_sort_order, sort_order)
                SELECT cs.id, ${img.src}, ${img.groupLabel}, ${img.groupSortOrder}, ${ii}
                FROM collection_section cs
                WHERE cs.collection_id = ${col.id} AND cs.type = ${sec.type}
                  AND NOT EXISTS (
                    SELECT 1 FROM collection_section_image csi
                    JOIN collection_section cs2 ON csi.section_id = cs2.id
                    WHERE cs2.collection_id = ${col.id} AND cs2.type = ${sec.type}
                      AND csi.src = ${img.src}
                  )
              `);
            }
          }
        }
      }
    }

    // ── Backfill editorial_id for collections that lacked it at seed time ─────
    // Safe to run every startup — only updates rows where editorial_id IS NULL.
    await db.execute(sql`
      UPDATE collection SET editorial_id = 'jhope'        WHERE id = 'jhope'        AND editorial_id IS NULL
    `);
    await db.execute(sql`
      UPDATE collection SET editorial_id = 'kids-pajama'  WHERE id = 'kids-pajama'  AND editorial_id IS NULL
    `);
    // Ensure the jhope collection has its editorial section (added after initial seed)
    await db.execute(sql`
      INSERT INTO collection_section (collection_id, type, title_en, title_es, sort_order)
      SELECT 'jhope', 'editorial', 'Editorial', 'Editorial', 4
      WHERE NOT EXISTS (
        SELECT 1 FROM collection_section WHERE collection_id = 'jhope' AND type = 'editorial'
      )
    `);

    logger.info("Startup migrations completed");
  } catch (err) {
    logger.error({ err }, "Startup migration failed — server will still start");
  }
}
