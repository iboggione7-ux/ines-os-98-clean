export interface ArchiveCollection {
  id: string;
  designer: string;
  collectionName: string;
  categoryEs: string;
  categoryEn: string;
  seasonEs: string;
  seasonEn: string;
  year: string;
  whyILoveItEs: string;
  whyILoveItEn: string;
  images: string[];
}

export const ARCHIVE_COLLECTIONS: ArchiveCollection[] = [
  {
    id: 'loewe-ss2024-men',
    designer: 'Loewe',
    collectionName: 'Loewe – Spring 2024 Menswear',
    categoryEs: 'Alta Moda Masculina',
    categoryEn: 'Menswear',
    seasonEs: 'Primavera / Verano 2024',
    seasonEn: 'Spring / Summer 2024',
    year: '2024',
    whyILoveItEs:
      `Jonathan Anderson reconfiguró la idea misma de la silueta. Cocones inflados, mangas que multiplican el volumen, proporciones tan extremas que dejan de ser exageración y se convierten en escultura. Lo que me captura es el modo en que usa la escala como herramienta de diseño: cuando el volumen es tan radical, la prenda deja de ser ropa y se transforma en arquitectura. Las fuentes de Lynda Benglis como escenografía lo decían todo: la moda puede ser arte aplicado sin ningún tipo de disculpa.`,
    whyILoveItEn:
      `Jonathan Anderson reconfigured the very idea of silhouette. Inflated cocoons, sleeves that multiply volume, proportions so extreme they stop being exaggeration and become sculpture. What captures me is how he uses scale as a design tool: when the volume is that radical, a garment stops being clothing and becomes architecture. The Lynda Benglis fountains as scenography said it all: fashion can be applied art without any apology.`,
    images: [
      'https://image-cdn.hypb.st/https://hypebeast.com/image/2023/09/LOEWE-SpringSummer-2024-at-Paris-Fashion-Week-8.jpg?q=75&w=800&cbr=1&fit=max',
      'https://image-cdn.hypb.st/https://hypebeast.com/image/2023/09/LOEWE-SpringSummer-2024-at-Paris-Fashion-Week-10.jpg?q=75&w=800&cbr=1&fit=max',
      'https://image-cdn.hypb.st/https://hypebeast.com/image/2023/09/LOEWE-SpringSummer-2024-at-Paris-Fashion-Week-29.jpg?q=75&w=800&cbr=1&fit=max',
      'https://image-cdn.hypb.st/https://hypebeast.com/image/2023/09/LOEWE-SpringSummer-2024-at-Paris-Fashion-Week-30.jpg?q=75&w=800&cbr=1&fit=max',
      'https://image-cdn.hypb.st/https://hypebeast.com/image/2023/09/LOEWE-SpringSummer-2024-at-Paris-Fashion-Week-36.jpg?q=75&w=800&cbr=1&fit=max',
      'https://image-cdn.hypb.st/https://hypebeast.com/image/2023/09/LOEWE-SpringSummer-2024-at-Paris-Fashion-Week-38.jpg?q=75&w=800&cbr=1&fit=max',
      'https://image-cdn.hypb.st/https://hypebeast.com/image/2023/09/LOEWE-SpringSummer-2024-at-Paris-Fashion-Week-39.jpg?q=75&w=800&cbr=1&fit=max',
      'https://image-cdn.hypb.st/https://hypebeast.com/image/2023/09/LOEWE-SpringSummer-2024-at-Paris-Fashion-Week-45.jpg?q=75&w=800&cbr=1&fit=max',
      'https://image-cdn.hypb.st/https://hypebeast.com/image/2023/09/LOEWE-SpringSummer-2024-at-Paris-Fashion-Week-48.jpg?q=75&w=800&cbr=1&fit=max',
      'https://image-cdn.hypb.st/https://hypebeast.com/image/2023/09/LOEWE-SpringSummer-2024-at-Paris-Fashion-Week-12.jpg?q=75&w=800&cbr=1&fit=max',
    ],
  },
  {
    id: 'valentino-fw2023-couture',
    designer: 'Valentino',
    collectionName: 'Valentino – Fall 2023 Couture',
    categoryEs: 'Alta Costura',
    categoryEn: 'Haute Couture',
    seasonEs: 'Otoño / Invierno 2023',
    seasonEn: 'Fall / Winter 2023',
    year: '2023',
    whyILoveItEs:
      `La última colección couture de Pierpaolo Piccioli antes de su salida fue una meditación sobre el artesanado y la contención. Vestidos con bordados a mano que demandaron cientos de horas, volúmenes arquitectónicos construidos íntegramente desde la estructura interior. Vuelvo a esta colección cada vez que necesito recordar por qué el trabajo hecho a mano importa: en la era de la moda rápida, una prenda que tardó trescientas horas es, en sí misma, un acto político.`,
    whyILoveItEn:
      `Pierpaolo Piccioli's final couture collection before his departure was a meditation on craft and restraint. Gowns with hand-embroidered beading that took hundreds of hours, architectural volumes built entirely from interior structure. I return to this collection whenever I need to remember why handcraft matters: in the era of fast fashion, a garment that took three hundred hours to make is, in itself, a political act.`,
    images: [
      'https://runwayquantum.com/runway/2023/07/Valentino-Haute-Couture-Fall-Winter-2023-2024-Runway-Magazine-4.jpg',
      'https://runwayquantum.com/runway/2023/07/Valentino-Haute-Couture-Fall-Winter-2023-2024-Runway-Magazine-8.jpg',
      'https://runwayquantum.com/runway/2023/07/Valentino-Haute-Couture-Fall-Winter-2023-2024-Runway-Magazine-12.jpg',
      'https://runwayquantum.com/runway/2023/07/Valentino-Haute-Couture-Fall-Winter-2023-2024-Runway-Magazine-18.jpg',
      'https://runwayquantum.com/runway/2023/07/Valentino-Haute-Couture-Fall-Winter-2023-2024-Runway-Magazine-21.jpg',
      'https://runwayquantum.com/runway/2023/07/Valentino-Haute-Couture-Fall-Winter-2023-2024-Runway-Magazine-44.jpg',
      'https://runwayquantum.com/runway/2023/07/Valentino-Haute-Couture-Fall-Winter-2023-2024-Runway-Magazine-46.jpg',
      'https://runwayquantum.com/runway/2023/07/Valentino-Haute-Couture-Fall-Winter-2023-2024-Runway-Magazine-48.jpg',
      'https://runwayquantum.com/runway/2023/07/Valentino-Haute-Couture-Fall-Winter-2023-2024-Runway-Magazine-52.jpg',
      'https://runwayquantum.com/runway/2023/07/Valentino-Haute-Couture-Fall-Winter-2023-2024-Finale-Runway-Magazine-5.jpg',
    ],
  },
  {
    id: 'valentino-fw2022-rtw',
    designer: 'Valentino',
    collectionName: 'Valentino – Fall 2022 Ready-to-Wear',
    categoryEs: 'Prêt-à-Porter',
    categoryEn: 'Ready-to-Wear',
    seasonEs: 'Otoño / Invierno 2022',
    seasonEn: 'Fall / Winter 2022',
    year: '2022',
    whyILoveItEs:
      `La colección PP Pink PP se convirtió en uno de los momentos de moda más comentados de la década. Un rosa monócromo tan radical que parecía casi agresivo — y sin embargo funcionó por la precisión del corte. Esta colección me enseñó que un compromiso total con un color, ejecutado sin disculpa, puede transformar una paleta entera en un manifiesto. No es el color lo que habla: es la convicción.`,
    whyILoveItEn:
      `The PP Pink PP collection became one of the decade's most discussed runway moments. A monochromatic pink so radical it felt almost aggressive — and yet it worked entirely because of the tailoring's precision. This collection taught me that a complete commitment to a color, executed without apology, can transform an entire palette into a manifesto. It's not the color that speaks: it's the conviction.`,
    images: [
      'https://media.nowfashion.com/wp-content/uploads/2022/03/Valentino-Ready-To-Wear-Fall-Winter-2022-Paris-Fashion-Week-Runway-003_.jpg',
      'https://media.nowfashion.com/wp-content/uploads/2022/03/Valentino-Ready-To-Wear-Fall-Winter-2022-Paris-Fashion-Week-Runway-042_.jpg',
      'https://media.nowfashion.com/wp-content/uploads/2022/03/Valentino-Ready-To-Wear-Fall-Winter-2022-Paris-Fashion-Week-Runway-045_.jpg',
      'https://media.nowfashion.com/wp-content/uploads/2022/03/Valentino-Ready-To-Wear-Fall-Winter-2022-Paris-Fashion-Week-Runway-048_.jpg',
      'https://media.nowfashion.com/wp-content/uploads/2022/03/Valentino-Ready-To-Wear-Fall-Winter-2022-Paris-Fashion-Week-Runway-049_.jpg',
      'https://media.nowfashion.com/wp-content/uploads/2022/03/Valentino-Ready-To-Wear-Fall-Winter-2022-Paris-Fashion-Week-Runway-052_.jpg',
      'https://media.nowfashion.com/wp-content/uploads/2022/03/Valentino-Ready-To-Wear-Fall-Winter-2022-Paris-Fashion-Week-Runway-055_.jpg',
      'https://media.nowfashion.com/wp-content/uploads/2022/03/Valentino-Ready-To-Wear-Fall-Winter-2022-Paris-Fashion-Week-Runway-064_.jpg',
      'https://media.nowfashion.com/wp-content/uploads/2022/03/Valentino-Ready-To-Wear-Fall-Winter-2022-Paris-Fashion-Week-Runway-070_.jpg',
      'https://media.nowfashion.com/wp-content/uploads/2022/03/Valentino-Ready-To-Wear-Fall-Winter-2022-Paris-Fashion-Week-Runway-072_.jpg',
    ],
  },
  {
    id: 'versace-ss2023-womens',
    designer: 'Versace',
    collectionName: 'Versace – Spring Summer 2023 Womenswear',
    categoryEs: 'Prêt-à-Porter Mujer',
    categoryEn: 'Womenswear',
    seasonEs: 'Primavera / Verano 2023',
    seasonEn: 'Spring / Summer 2023',
    year: '2023',
    whyILoveItEs:
      `El homenaje de Donatella a Biggie Smalls y la cultura hip-hop se fusionó con el ADN de Versace de una manera que se sentía completamente natural. Los prints de cadena de medusa, los patrones de diamante sobredimensionados, la celebración sin pudor del exceso. Esta colección me demostró que la moda puede rendir tributo a un mundo cultural completamente distinto y seguir siendo, sin duda alguna, ella misma. El brillo, la actitud, el oro.`,
    whyILoveItEn:
      `Donatella's ode to Biggie Smalls and hip-hop culture merged with Versace's DNA in a way that felt completely natural. The Medusa chain prints, the oversized diamond patterns, the shameless celebration of excess. This collection proved to me that fashion can pay tribute to an entirely different cultural world and still be, without any doubt, itself. The shine, the attitude, the gold.`,
    images: [
      'https://media.nowfashion.com/wp-content/uploads/2022/09/Versace-Ready-To-Wear-Spring-Summer-2023-Milan-Fashion-Week-Runway-001.jpg',
      'https://assets.vogue.com/photos/632e11e65d23e258402fa770/master/w_2560,c_limit/00005-versace-spring-2023-ready-to-wear-credit-gorunway.jpg',
      'https://media.nowfashion.com/wp-content/uploads/2022/09/Versace-Ready-To-Wear-Spring-Summer-2023-Milan-Fashion-Week-Runway-010.jpg',
      'https://media.nowfashion.com/wp-content/uploads/2022/09/Versace-Ready-To-Wear-Spring-Summer-2023-Milan-Fashion-Week-Runway-015.jpg',
      'https://media.nowfashion.com/wp-content/uploads/2022/09/Versace-Ready-To-Wear-Spring-Summer-2023-Milan-Fashion-Week-Runway-020.jpg',
      'https://media.nowfashion.com/wp-content/uploads/2022/09/Versace-Ready-To-Wear-Spring-Summer-2023-Milan-Fashion-Week-Runway-025.jpg',
      'https://media.nowfashion.com/wp-content/uploads/2022/09/Versace-Ready-To-Wear-Spring-Summer-2023-Milan-Fashion-Week-Runway-030.jpg',
      'https://media.nowfashion.com/wp-content/uploads/2022/09/Versace-Ready-To-Wear-Spring-Summer-2023-Milan-Fashion-Week-Runway-035.jpg',
      'https://media.nowfashion.com/wp-content/uploads/2022/09/Versace-Ready-To-Wear-Spring-Summer-2023-Milan-Fashion-Week-Runway-040.jpg',
      'https://media.nowfashion.com/wp-content/uploads/2022/09/Versace-Ready-To-Wear-Spring-Summer-2023-Milan-Fashion-Week-Runway-044.jpg',
    ],
  },
  {
    id: 'versace-ss2023-rtw',
    designer: 'Versace',
    collectionName: 'Versace – Spring Summer 2023 Ready-to-Wear',
    categoryEs: 'Prêt-à-Porter',
    categoryEn: 'Ready-to-Wear',
    seasonEs: 'Primavera / Verano 2023',
    seasonEn: 'Spring / Summer 2023',
    year: '2023',
    whyILoveItEs:
      `Lo que me queda de esta colección no es el espectáculo visual — es la sastrería que vive debajo del glamour. Detrás de las lentejuelas y los estampados hay blazers cortados con una precisión impecable, pantalones con una caída perfecta, trajes estructurados que podrían existir solos. Esta colección me recordó que el maximalismo funciona mejor cuando está construido sobre una base de precisión clásica. El brillo es la superficie; el corte es la convicción.`,
    whyILoveItEn:
      `What stays with me about this collection is not the visual spectacle — it's the tailoring living underneath the glamour. Behind the sequins and prints there are impeccably cut blazers, trousers with a perfect break, structured suits that could stand alone. This collection reminded me that maximalism works best when built on a foundation of classical precision. The shine is the surface; the cut is the conviction.`,
    images: [
      'https://media.nowfashion.com/wp-content/uploads/2022/09/Versace-Ready-To-Wear-Spring-Summer-2023-Milan-Fashion-Week-Runway-005.jpg',
      'https://media.nowfashion.com/wp-content/uploads/2022/09/Versace-Ready-To-Wear-Spring-Summer-2023-Milan-Fashion-Week-Runway-008.jpg',
      'https://media.nowfashion.com/wp-content/uploads/2022/09/Versace-Ready-To-Wear-Spring-Summer-2023-Milan-Fashion-Week-Runway-012.jpg',
      'https://media.nowfashion.com/wp-content/uploads/2022/09/Versace-Ready-To-Wear-Spring-Summer-2023-Milan-Fashion-Week-Runway-018.jpg',
      'https://media.nowfashion.com/wp-content/uploads/2022/09/Versace-Ready-To-Wear-Spring-Summer-2023-Milan-Fashion-Week-Runway-022.jpg',
      'https://media.nowfashion.com/wp-content/uploads/2022/09/Versace-Ready-To-Wear-Spring-Summer-2023-Milan-Fashion-Week-Runway-028.jpg',
      'https://media.nowfashion.com/wp-content/uploads/2022/09/Versace-Ready-To-Wear-Spring-Summer-2023-Milan-Fashion-Week-Runway-032.jpg',
      'https://media.nowfashion.com/wp-content/uploads/2022/09/Versace-Ready-To-Wear-Spring-Summer-2023-Milan-Fashion-Week-Runway-038.jpg',
      'https://media.nowfashion.com/wp-content/uploads/2022/09/Versace-Ready-To-Wear-Spring-Summer-2023-Milan-Fashion-Week-Runway-042.jpg',
    ],
  },
  {
    id: 'versace-ss2022-rtw',
    designer: 'Versace',
    collectionName: 'Versace – Spring Summer 2022 Ready-to-Wear',
    categoryEs: 'Prêt-à-Porter',
    categoryEn: 'Ready-to-Wear',
    seasonEs: 'Primavera / Verano 2022',
    seasonEn: 'Spring / Summer 2022',
    year: '2022',
    whyILoveItEs:
      `El desfile que recuperó la energía Versace de los noventa — Dua Lipa y Gigi Hadid cerrando el show juntas — fue una celebración del cuerpo femenino como algo poderoso y no meramente decorativo. Neones, cortes geométricos, telas transparentes, estampados de alta tensión. Vuelvo a esta colección cuando necesito recordar que la alegría en el color es una filosofía de diseño completamente legítima, y que el brillo puede ser un acto de empoderamiento.`,
    whyILoveItEn:
      `The show that brought back the nineties Versace energy — Dua Lipa and Gigi Hadid closing together — was a celebration of the female body as something powerful rather than merely decorative. Neons, geometric cut-outs, mesh, high-voltage prints. I revisit this collection when I need to remember that joy in color is a completely legitimate design philosophy, and that shine can be an act of empowerment.`,
    images: [
      'https://image-cdn.hypb.st/https://hypebeast.com/wp-content/blogs.dir/6/files/2021/09/versace-spring-summer-2022-collection-milan-fashion-week-donatella-dua-lipa-gigi-hadid-runway-1.jpg?q=75&w=800&cbr=1&fit=max',
      'https://image-cdn.hypb.st/https://hypebeast.com/wp-content/blogs.dir/6/files/2021/09/versace-spring-summer-2022-collection-milan-fashion-week-donatella-dua-lipa-gigi-hadid-runway-5.jpg?q=75&w=800&cbr=1&fit=max',
      'https://image-cdn.hypb.st/https://hypebeast.com/wp-content/blogs.dir/6/files/2021/09/versace-spring-summer-2022-collection-milan-fashion-week-donatella-dua-lipa-gigi-hadid-runway-6.jpg?q=75&w=800&cbr=1&fit=max',
      'https://image-cdn.hypb.st/https://hypebeast.com/wp-content/blogs.dir/6/files/2021/09/versace-spring-summer-2022-collection-milan-fashion-week-donatella-dua-lipa-gigi-hadid-runway-14.jpg?q=75&w=800&cbr=1&fit=max',
      'https://image-cdn.hypb.st/https://hypebeast.com/wp-content/blogs.dir/6/files/2021/09/versace-spring-summer-2022-collection-milan-fashion-week-donatella-dua-lipa-gigi-hadid-runway-15.jpg?q=75&w=800&cbr=1&fit=max',
      'https://image-cdn.hypb.st/https://hypebeast.com/wp-content/blogs.dir/6/files/2021/09/versace-spring-summer-2022-collection-milan-fashion-week-donatella-dua-lipa-gigi-hadid-runway-18.jpg?q=75&w=800&cbr=1&fit=max',
      'https://image-cdn.hypb.st/https://hypebeast.com/wp-content/blogs.dir/6/files/2021/09/versace-spring-summer-2022-collection-milan-fashion-week-donatella-dua-lipa-gigi-hadid-runway-29.jpg?q=75&w=800&cbr=1&fit=max',
      'https://image-cdn.hypb.st/https://hypebeast.com/wp-content/blogs.dir/6/files/2021/09/versace-spring-summer-2022-collection-milan-fashion-week-donatella-dua-lipa-gigi-hadid-runway-71.jpg?q=75&w=800&cbr=1&fit=max',
    ],
  },
  {
    id: 'versace-fw2022-rtw',
    designer: 'Versace',
    collectionName: 'Versace – Fall Winter 2022',
    categoryEs: 'Prêt-à-Porter',
    categoryEn: 'Ready-to-Wear',
    seasonEs: 'Otoño / Invierno 2022',
    seasonEn: 'Fall / Winter 2022',
    year: '2022',
    whyILoveItEs:
      `Lo que más me interesa de este desfile es la tensión: abrigos estructurados con estampados salvajes escondidos adentro, contención en el exterior y caos en el forro. La colección exploró la dualidad entre el poder de la sastrería oscura y el desorden controlado de los motivos barrocos de la casa. Esa convivencia entre lo clásico y lo excesivo es un equilibrio que persigo constantemente en mi propio trabajo.`,
    whyILoveItEn:
      `What interests me most about this show is the tension: structured coats concealing wild prints underneath, restraint on the outside and chaos in the lining. The collection explored the duality between the power of dark tailoring and the controlled disorder of the house's baroque motifs. That coexistence of the classical and the excessive is a balance I constantly pursue in my own work.`,
    images: [
      'https://media.nowfashion.com/wp-content/uploads/2022/02/Versace-Ready-To-Wear-Fall-Winter-2022-Milan-Fashion-Week-Runway-002_.jpg',
      'https://media.nowfashion.com/wp-content/uploads/2022/02/Versace-Ready-To-Wear-Fall-Winter-2022-Milan-Fashion-Week-Runway-010_.jpg',
      'https://media.nowfashion.com/wp-content/uploads/2022/02/Versace-Ready-To-Wear-Fall-Winter-2022-Milan-Fashion-Week-Runway-015_.jpg',
      'https://media.nowfashion.com/wp-content/uploads/2022/02/Versace-Ready-To-Wear-Fall-Winter-2022-Milan-Fashion-Week-Runway-021_.jpg',
      'https://media.nowfashion.com/wp-content/uploads/2022/02/Versace-Ready-To-Wear-Fall-Winter-2022-Milan-Fashion-Week-Runway-022_.jpg',
      'https://media.nowfashion.com/wp-content/uploads/2022/02/Versace-Ready-To-Wear-Fall-Winter-2022-Milan-Fashion-Week-Runway-024_.jpg',
      'https://media.nowfashion.com/wp-content/uploads/2022/02/Versace-Ready-To-Wear-Fall-Winter-2022-Milan-Fashion-Week-Runway-030_.jpg',
      'https://media.nowfashion.com/wp-content/uploads/2022/02/Versace-Ready-To-Wear-Fall-Winter-2022-Milan-Fashion-Week-Runway-040_.jpg',
    ],
  },
  {
    id: 'versace-prefall2022',
    designer: 'Versace',
    collectionName: 'Versace – Pre-Fall 2022',
    categoryEs: 'Pre-Colección',
    categoryEn: 'Pre-Fall',
    seasonEs: 'Pre-Otoño 2022',
    seasonEn: 'Pre-Fall 2022',
    year: '2022',
    whyILoveItEs:
      `La pre-colección suele revelar el vocabulario de trabajo de una maison mejor que sus desfiles de pasarela. Aquí Versace mostró su lado más sensual y fluido: tonos oceánicos, siluetas drapeadas, estampados barrocos que parecían acuarelas en lugar de avisos publicitarios. La delicadeza conviviendo con la firma de la casa. Vuelvo a este lookbook cuando busco esa zona intermedia entre el poder y la suavidad.`,
    whyILoveItEn:
      `The pre-collection often reveals a house's working vocabulary better than its runway shows. Here Versace showed its most sensual and fluid side: ocean tones, draped silhouettes, baroque prints that felt more like watercolors than advertisements. Delicacy coexisting with the house's signature. I return to this lookbook when I'm looking for that middle ground between power and softness.`,
    images: [
      'https://thefashionography.com/wp-content/uploads/2022/01/VERSACE_PREFALL22_LOOKBOOK_WOMEN-1.jpg',
      'https://thefashionography.com/wp-content/uploads/2022/01/VERSACE_PREFALL22_LOOKBOOK_WOMEN-2.jpg',
      'https://thefashionography.com/wp-content/uploads/2022/01/VERSACE_PREFALL22_LOOKBOOK_WOMEN-3.jpg',
      'https://thefashionography.com/wp-content/uploads/2022/01/VERSACE_PREFALL22_LOOKBOOK_WOMEN-4.jpg',
      'https://thefashionography.com/wp-content/uploads/2022/01/VERSACE_PREFALL22_LOOKBOOK_WOMEN-5.jpg',
      'https://thefashionography.com/wp-content/uploads/2022/01/VERSACE_PREFALL22_LOOKBOOK_WOMEN-6.jpg',
      'https://thefashionography.com/wp-content/uploads/2022/01/VERSACE_PREFALL22_LOOKBOOK_WOMEN-7.jpg',
      'https://thefashionography.com/wp-content/uploads/2022/01/VERSACE_PREFALL22_LOOKBOOK_WOMEN-8.jpg',
      'https://thefashionography.com/wp-content/uploads/2022/01/VERSACE_PREFALL22_LOOKBOOK_WOMEN-9.jpg',
    ],
  },
  {
    id: 'versace-fw2021-rtw',
    designer: 'Versace',
    collectionName: 'Versace – Fall Winter 2021',
    categoryEs: 'Prêt-à-Porter',
    categoryEn: 'Ready-to-Wear',
    seasonEs: 'Otoño / Invierno 2021',
    seasonEn: 'Fall / Winter 2021',
    year: '2021',
    whyILoveItEs:
      `La colección que introdujo el motivo La Greca como símbolo renovado: geométrico y orgánico al mismo tiempo, clásico y moderno. Lo que me fascina es la seguridad de la casa — el color blocking, la precisión gráfica, la convicción de saber exactamente lo que se es y no disculparse por ello. En una industria que constantemente pide reinvención, esta colección fue un acto de identidad pura.`,
    whyILoveItEn:
      `The collection that introduced the La Greca motif as a renewed symbol: geometric yet organic, classical yet modern. What fascinates me is the confidence of the house — the color blocking, the graphic precision, the conviction of knowing exactly what you are and not apologizing for it. In an industry that constantly demands reinvention, this collection was an act of pure identity.`,
    images: [
      'https://media.nowfashion.com/wp-content/uploads/2021/12/Versace-Ready-To-Wear-Fall-Winter-2021-Fashion-Show-Runway-0001.jpg',
      'https://media.nowfashion.com/wp-content/uploads/2021/12/Versace-Ready-To-Wear-Fall-Winter-2021-Fashion-Show-Runway-0002.jpg',
      'https://media.nowfashion.com/wp-content/uploads/2021/12/Versace-Ready-To-Wear-Fall-Winter-2021-Fashion-Show-Runway-0005.jpg',
      'https://media.nowfashion.com/wp-content/uploads/2021/12/Versace-Ready-To-Wear-Fall-Winter-2021-Fashion-Show-Runway-0010.jpg',
      'https://media.nowfashion.com/wp-content/uploads/2021/12/Versace-Ready-To-Wear-Fall-Winter-2021-Fashion-Show-Runway-0015.jpg',
      'https://media.nowfashion.com/wp-content/uploads/2021/12/Versace-Ready-To-Wear-Fall-Winter-2021-Fashion-Show-Runway-0016.jpg',
      'https://media.nowfashion.com/wp-content/uploads/2021/12/Versace-Ready-To-Wear-Fall-Winter-2021-Fashion-Show-Runway-0020.jpg',
      'https://media.nowfashion.com/wp-content/uploads/2021/12/Versace-Ready-To-Wear-Fall-Winter-2021-Fashion-Show-Runway-0024.jpg',
      'https://media.nowfashion.com/wp-content/uploads/2021/12/Versace-Ready-To-Wear-Fall-Winter-2021-Fashion-Show-Runway-0045.jpg',
    ],
  },
  {
    id: 'vw-ss2023-rtw',
    designer: 'Vivienne Westwood',
    collectionName: 'Vivienne Westwood – Spring 2023 Ready-to-Wear',
    categoryEs: 'Prêt-à-Porter',
    categoryEn: 'Ready-to-Wear',
    seasonEs: 'Primavera / Verano 2023',
    seasonEn: 'Spring / Summer 2023',
    year: '2023',
    whyILoveItEs:
      `La dirección de Andreas Kronthaler fue una carta de amor al legado de Vivienne: dobladillos irregulares, imperfección deliberada, sastrería política, y la irreverencia que convirtió a Westwood en una institución. Corsés reinventados, proporciones intencionalmente rotas, telas superpuestas contra toda lógica convencional. Esta colección es un recordatorio de que la moda puede ser genuinamente radical incluso dentro de una maison establecida — que subvertir las reglas puede ser un acto de profunda fidelidad.`,
    whyILoveItEn:
      `Andreas Kronthaler's direction was a love letter to Vivienne's legacy: irregular hems, deliberate imperfection, political tailoring, and the irreverence that made Westwood an institution. Corsetry reimagined, proportions deliberately broken, fabrics layered against all conventional logic. This collection is a reminder that fashion can be genuinely radical even within an established house — that subverting the rules can be an act of profound fidelity.`,
    images: [
      'https://media.nowfashion.com/wp-content/uploads/2022/10/Vivienne-Westwood-Ready-To-Wear-Spring-Summer-2023-Paris-Fashion-Week-Runway-005.jpg',
      'https://media.nowfashion.com/wp-content/uploads/2022/10/Vivienne-Westwood-Ready-To-Wear-Spring-Summer-2023-Paris-Fashion-Week-Runway-010.jpg',
      'https://media.nowfashion.com/wp-content/uploads/2022/10/Vivienne-Westwood-Ready-To-Wear-Spring-Summer-2023-Paris-Fashion-Week-Runway-018.jpg',
      'https://media.nowfashion.com/wp-content/uploads/2022/10/Vivienne-Westwood-Ready-To-Wear-Spring-Summer-2023-Paris-Fashion-Week-Runway-025.jpg',
      'https://media.nowfashion.com/wp-content/uploads/2022/10/Vivienne-Westwood-Ready-To-Wear-Spring-Summer-2023-Paris-Fashion-Week-Runway-031.jpg',
      'https://media.nowfashion.com/wp-content/uploads/2022/10/Vivienne-Westwood-Ready-To-Wear-Spring-Summer-2023-Paris-Fashion-Week-Runway-036.jpg',
      'https://media.nowfashion.com/wp-content/uploads/2022/10/Vivienne-Westwood-Ready-To-Wear-Spring-Summer-2023-Paris-Fashion-Week-Runway-040.jpg',
      'https://media.nowfashion.com/wp-content/uploads/2022/10/Vivienne-Westwood-Ready-To-Wear-Spring-Summer-2023-Paris-Fashion-Week-Runway-049.jpg',
      'https://media.nowfashion.com/wp-content/uploads/2022/10/Vivienne-Westwood-Ready-To-Wear-Spring-Summer-2023-Paris-Fashion-Week-Runway-050.jpg',
      'https://media.nowfashion.com/wp-content/uploads/2022/10/Vivienne-Westwood-Ready-To-Wear-Spring-Summer-2023-Paris-Fashion-Week-Runway-055.jpg',
    ],
  },
];
