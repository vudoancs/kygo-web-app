import type { WebCategoryNode } from '@/types/web-category.dto';

export type HeaderMenuItem = {
  key: string;
  label: string;
  path: string;
  dropdown?: { label: string; path: string }[];
};

export function getOnPromotionMenuItem(t: (key: string) => string): HeaderMenuItem {
  return {
    key: 'on-promotion',
    label: t('home.sections.onPromotion'),
    path: '/products?onPromotion=1',
  };
}

function isKidsCategoryMenuItem(item: HeaderMenuItem): boolean {
  return item.key === 'cat-kids' || item.path === '/products/kids';
}

/** Chèn Đang khuyến mãi ngay sau Trẻ em/Kids; nếu không có Kids thì trước tail. */
export function insertOnPromotionMenuItem(
  categoryItems: HeaderMenuItem[],
  promoItem: HeaderMenuItem,
): HeaderMenuItem[] {
  const kidsIndex = categoryItems.findIndex(isKidsCategoryMenuItem);
  if (kidsIndex >= 0) {
    return [
      ...categoryItems.slice(0, kidsIndex + 1),
      promoItem,
      ...categoryItems.slice(kidsIndex + 1),
    ];
  }
  return [...categoryItems, promoItem];
}

export function webCategoryTreeToMenuItems(tree: WebCategoryNode[]): HeaderMenuItem[] {
  return tree.map((root) => ({
    key: `cat-${root.slug}`,
    label: root.name,
    path: `/products/${root.slug}`,
    dropdown:
      root.children?.length > 0
        ? root.children.map((c) => ({ label: c.name, path: `/products/${c.slug}` }))
        : undefined,
  }));
}

/** Menu tĩnh khi chưa cấu hình API hoặc chưa có danh mục ERP. */
export function getFallbackHeaderMenu(
  t: (key: string) => string,
): HeaderMenuItem[] {
  return [
    { key: 'home', label: t('nav.home'), path: '/' },
    {
      key: 'dresses',
      label: t('listing.categories.eveningGowns'),
      path: '/products/dresses',
      dropdown: [
        {
          label: t('listing.categories.princessDresses'),
          path: '/products/princess-dresses',
        },
        {
          label: t('listing.categories.featherDresses'),
          path: '/products/feather-dresses',
        },
        {
          label: t('listing.categories.setDresses'),
          path: '/products/set-dresses',
        },
        {
          label: t('listing.categories.luxuryEmbellished'),
          path: '/products/luxury-embellished',
        },
        {
          label: t('listing.categories.midiDresses'),
          path: '/products/midi-dresses',
        },
        {
          label: t('listing.categories.trainDresses'),
          path: '/products/train-dresses',
        },
        {
          label: t('listing.categories.shortDresses'),
          path: '/products/short-dresses',
        },
        {
          label: t('listing.categories.sequinDresses'),
          path: '/products/sequin-dresses',
        },
        {
          label: t('listing.categories.eveningGowns'),
          path: '/products/evening-gowns',
        },
      ],
    },
    { key: 'vest', label: t('interface.suits'), path: '/products/vest' },
    {
      key: 'kids',
      label: t('interface.kids'),
      path: '/products/kids',
      dropdown: [
        {
          label: t('interface.girls'),
          path: '/products/kids-girls',
        },
        {
          label: t('interface.boys'),
          path: '/products/kids-boys',
        },
        {
          label: t('interface.girlsShoes'),
          path: '/products/kids-girls-shoes',
        },
        {
          label: t('interface.accessories'),
          path: '/products/kids-accessories',
        },
        {
          label: t('interface.boysShoes'),
          path: '/products/kids-boys-shoes',
        },
      ],
    },
    getOnPromotionMenuItem(t),
    ...getStaticTailMenu(t),
  ];
}

export function getStaticTailMenu(t: (key: string) => string): HeaderMenuItem[] {
  return [
    {
      key: 'style-tips',
      label: t('interface.styleTips'),
      path: '/style-tips',
    },
    {
      key: 'events',
      label: t('events.title'),
      path: '/events',
    },
  ];
}
