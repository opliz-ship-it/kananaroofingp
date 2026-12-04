import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  FolderKanban,
  Image as ImageIcon,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Save,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import type { SiteLang } from '../../context/SiteDataContext';
import { ASSET_MAP, resolveAssetUrl } from '../../data/staticProjects';
import {
  deleteProject,
  isValidAssetUrl,
  KANANA_MEDIA_BUCKET,
  setFeaturedProject,
  uploadToKananaBucket,
  upsertProject,
  validateMediaFile,
  type ProjectCategory,
  type ProjectRow,
} from '../../lib/supabase';
import AdminDrawer from './AdminDrawer';

export interface AdminProjectsManagerProps {
  language: SiteLang;
  accessToken: string;
  projects: ProjectRow[];
  onRefreshAll: (options?: { silent?: boolean }) => Promise<void | boolean>;
  onNotify: (type: 'success' | 'error', message: string) => void;
}

const CATEGORY_META: Array<{
  id: 'all' | ProjectCategory;
  labelAr: string;
  labelEn: string;
}> = [
  { id: 'all', labelAr: 'الكل', labelEn: 'All' },
  { id: 'hangars', labelAr: 'مصانع وهناجر جمالون', labelEn: 'Factories & Hangars' },
  { id: 'farms', labelAr: 'مزارع دواجن وإنتاج حيواني', labelEn: 'Poultry & Livestock Farms' },
  { id: 'warehouses', labelAr: 'مستودعات ولوجستيات', labelEn: 'Logistics Warehouses' },
  { id: 'canopies', labelAr: 'مظلات وتطبيقات معمارية', labelEn: 'Canopies & Pergolas' },
  { id: 'products', labelAr: 'ألواح وقطاعات المصنع', labelEn: 'Factory Sheets & Profiles' },
];

const PROJECT_CATEGORIES: ProjectCategory[] = [
  'hangars',
  'farms',
  'warehouses',
  'canopies',
  'products',
];

const BUNDLED_PROJECT_ASSETS = Object.keys(ASSET_MAP).filter((key) =>
  key.startsWith('asset:project'),
);

interface ProjectDraft {
  id?: string;
  slug: string;
  category: ProjectCategory;
  title_ar: string;
  title_en: string;
  tag_ar: string;
  tag_en: string;
  location_ar: string;
  location_en: string;
  description_ar: string;
  description_en: string;
  image_url: string;
  sort_order: string;
  is_active: boolean;
}

/**
 * Optimistically applies exclusive flagship promotion across projects only when
 * the target project exists and is active (matching `public.set_featured_project`).
 */
// eslint-disable-next-line react-refresh/only-export-components
export function applyExclusiveFlagshipLocally(
  projects: ProjectRow[],
  targetId: string,
): ProjectRow[] {
  const target = projects.find((project) => project.id === targetId);
  if (!target || !target.is_active) {
    return projects;
  }
  return projects.map((project) => ({
    ...project,
    is_featured: project.id === targetId,
  }));
}

function slugifyProjectTitle(rawTitle: string): string {
  const slug = rawTitle
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug;
}

function sortProjectsCanonically(items: ProjectRow[]): ProjectRow[] {
  return [...items].sort(
    (a, b) =>
      Number(b.is_featured) - Number(a.is_featured) ||
      a.sort_order - b.sort_order ||
      a.slug.localeCompare(b.slug),
  );
}

function getCategoryLabel(category: ProjectCategory, isRtl: boolean): string {
  const match = CATEGORY_META.find((item) => item.id === category);
  if (!match) return category;
  return isRtl ? match.labelAr : match.labelEn;
}

const AdminProjectsManager: React.FC<AdminProjectsManagerProps> = ({
  language,
  accessToken,
  projects,
  onRefreshAll,
  onNotify,
}) => {
  const isRtl = language === 'ar';

  const [optimisticProjects, setOptimisticProjects] = useState<ProjectRow[]>(projects);
  const [categoryFilter, setCategoryFilter] = useState<'all' | ProjectCategory>('all');
  const [busyProjectId, setBusyProjectId] = useState<string | null>(null);
  const [confirmDeleteCardId, setConfirmDeleteCardId] = useState<string | null>(null);

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [slugTouched, setSlugTouched] = useState(false);
  const [draft, setDraft] = useState<ProjectDraft>({
    slug: '',
    category: 'hangars',
    title_ar: '',
    title_en: '',
    tag_ar: '',
    tag_en: '',
    location_ar: '',
    location_en: '',
    description_ar: '',
    description_en: '',
    image_url: 'asset:project1',
    sort_order: '1',
    is_active: true,
  });
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [isDeletingDraft, setIsDeletingDraft] = useState(false);
  const [confirmDeleteInDrawer, setConfirmDeleteInDrawer] = useState(false);
  const [drawerError, setDrawerError] = useState<string | null>(null);
  const [previewFailed, setPreviewFailed] = useState(false);

  useEffect(() => {
    setOptimisticProjects(projects);
  }, [projects]);

  const orderedProjects = useMemo(
    () => sortProjectsCanonically(optimisticProjects),
    [optimisticProjects],
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<'all' | ProjectCategory, number> = {
      all: orderedProjects.length,
      hangars: 0,
      farms: 0,
      warehouses: 0,
      canopies: 0,
      products: 0,
    };
    for (const proj of orderedProjects) {
      counts[proj.category] += 1;
    }
    return counts;
  }, [orderedProjects]);

  const visibleProjects = useMemo(() => {
    if (categoryFilter === 'all') return orderedProjects;
    return orderedProjects.filter((proj) => proj.category === categoryFilter);
  }, [orderedProjects, categoryFilter]);

  const reorderableVisibleProjects = useMemo(
    () => visibleProjects.filter((proj) => !proj.is_featured),
    [visibleProjects],
  );

  const nextDefaultSortOrder = useMemo(() => {
    if (orderedProjects.length === 0) return 1;
    return Math.max(...orderedProjects.map((item) => item.sort_order)) + 1;
  }, [orderedProjects]);

  const openAddDrawer = () => {
    setSlugTouched(false);
    setDraft({
      slug: '',
      category: categoryFilter === 'all' ? 'hangars' : categoryFilter,
      title_ar: '',
      title_en: '',
      tag_ar: '',
      tag_en: '',
      location_ar: '',
      location_en: '',
      description_ar: '',
      description_en: '',
      image_url: 'asset:project1',
      sort_order: String(nextDefaultSortOrder),
      is_active: true,
    });
    setDrawerError(null);
    setConfirmDeleteInDrawer(false);
    setPreviewFailed(false);
    setIsDrawerOpen(true);
  };

  const openEditDrawer = (proj: ProjectRow) => {
    setSlugTouched(true);
    setDraft({
      id: proj.id,
      slug: proj.slug,
      category: proj.category,
      title_ar: proj.title_ar,
      title_en: proj.title_en,
      tag_ar: proj.tag_ar ?? '',
      tag_en: proj.tag_en ?? '',
      location_ar: proj.location_ar ?? '',
      location_en: proj.location_en ?? '',
      description_ar: proj.description_ar ?? '',
      description_en: proj.description_en ?? '',
      image_url: proj.image_url,
      sort_order: String(proj.sort_order),
      is_active: proj.is_active,
    });
    setDrawerError(null);
    setConfirmDeleteInDrawer(false);
    setPreviewFailed(false);
    setIsDrawerOpen(true);
  };

  const closeDrawer = () => {
    if (isSavingDraft || isDeletingDraft || isUploadingImage) return;
    setIsDrawerOpen(false);
    setDrawerError(null);
    setConfirmDeleteInDrawer(false);
  };

  const handleSetFlagship = async (proj: ProjectRow) => {
    if (!proj.is_active || proj.is_featured || busyProjectId) return;

    const previousSnapshot = optimisticProjects;
    setOptimisticProjects((current) => applyExclusiveFlagshipLocally(current, proj.id));
    setBusyProjectId(proj.id);

    try {
      const result = await setFeaturedProject(accessToken, proj.id);
      if (!result.ok) {
        setOptimisticProjects(previousSnapshot);
        onNotify(
          'error',
          result.error ||
            (isRtl ? 'تعذر تعيين المشروع كمشروع رئيسي.' : 'Failed to set flagship project.'),
        );
        return;
      }

      const refreshed = await onRefreshAll({ silent: true });
      if (refreshed === false) return;
      onNotify(
        'success',
        isRtl
          ? 'تم تعيين المشروع الرئيسي للموقع بنجاح.'
          : 'Flagship project updated successfully.',
      );
    } finally {
      setBusyProjectId(null);
    }
  };

  const handleToggleActive = async (proj: ProjectRow) => {
    if (busyProjectId) return;

    const nextActive = !proj.is_active;
    const clearingFlagship = !nextActive && proj.is_featured;
    const previousSnapshot = optimisticProjects;
    setOptimisticProjects((current) =>
      current.map((item) =>
        item.id === proj.id
          ? {
              ...item,
              is_active: nextActive,
              ...(clearingFlagship ? { is_featured: false } : {}),
            }
          : item,
      ),
    );
    setBusyProjectId(proj.id);

    try {
      const result = await upsertProject(accessToken, {
        id: proj.id,
        slug: proj.slug,
        category: proj.category,
        title_ar: proj.title_ar,
        title_en: proj.title_en,
        tag_ar: proj.tag_ar ?? null,
        tag_en: proj.tag_en ?? null,
        location_ar: proj.location_ar ?? null,
        location_en: proj.location_en ?? null,
        description_ar: proj.description_ar ?? null,
        description_en: proj.description_en ?? null,
        image_url: proj.image_url,
        sort_order: proj.sort_order,
        is_active: nextActive,
        ...(clearingFlagship ? { is_featured: false } : {}),
      });

      if (!result.ok) {
        setOptimisticProjects(previousSnapshot);
        onNotify(
          'error',
          result.error ||
            (isRtl ? 'تعذر تحديث حالة ظهور المشروع.' : 'Failed to update project visibility.'),
        );
        return;
      }

      const refreshed = await onRefreshAll({ silent: true });
      if (refreshed === false) return;
      onNotify(
        'success',
        nextActive
          ? isRtl
            ? 'تم تفعيل المشروع وإظهاره في الموقع.'
            : 'Project is now active and visible.'
          : clearingFlagship
            ? isRtl
              ? 'تم إخفاء المشروع وإزالة شارة المشروع الرئيسي عنه.'
              : 'Project hidden and flagship badge cleared.'
            : isRtl
              ? 'تم إخفاء المشروع من الموقع.'
              : 'Project hidden from the public gallery.',
      );
    } finally {
      setBusyProjectId(null);
    }
  };

  const handleMoveOrder = async (proj: ProjectRow, direction: 'up' | 'down') => {
    if (proj.is_featured || busyProjectId) return;

    const currentIndex = reorderableVisibleProjects.findIndex((item) => item.id === proj.id);
    if (currentIndex < 0) return;

    const neighborIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;
    const neighbor = reorderableVisibleProjects[neighborIndex];
    if (!neighbor) return;

    setBusyProjectId(proj.id);

    try {
      let updates: Array<{ target: ProjectRow; nextOrder: number }>;
      if (proj.sort_order !== neighbor.sort_order) {
        updates = [
          { target: proj, nextOrder: neighbor.sort_order },
          { target: neighbor, nextOrder: proj.sort_order },
        ];
      } else {
        // Resolve duplicate sort_order collisions deterministically across non-featured projects
        const allNonFeatured = orderedProjects.filter((item) => !item.is_featured);
        const swapped = [...allNonFeatured];
        const idxA = swapped.findIndex((item) => item.id === proj.id);
        const idxB = swapped.findIndex((item) => item.id === neighbor.id);
        if (idxA >= 0 && idxB >= 0) {
          const temp = swapped[idxA];
          swapped[idxA] = swapped[idxB];
          swapped[idxB] = temp;
        }
        updates = swapped
          .map((item, idx) => ({ target: item, nextOrder: idx + 1 }))
          .filter(({ target, nextOrder }) => target.sort_order !== nextOrder);
      }

      const previousSnapshot = optimisticProjects;
      const orderById = new Map(updates.map((u) => [u.target.id, u.nextOrder]));
      setOptimisticProjects((current) =>
        current.map((item) =>
          orderById.has(item.id)
            ? { ...item, sort_order: orderById.get(item.id) as number }
            : item,
        ),
      );

      let persistedCount = 0;
      for (const { target, nextOrder } of updates) {
        const res = await upsertProject(accessToken, {
          id: target.id,
          slug: target.slug,
          category: target.category,
          title_ar: target.title_ar,
          title_en: target.title_en,
          image_url: target.image_url,
          sort_order: nextOrder,
        });
        if (!res.ok) {
          if (persistedCount > 0) {
            const persistedOrderById = new Map(
              updates.slice(0, persistedCount).map((u) => [u.target.id, u.nextOrder]),
            );
            setOptimisticProjects(
              previousSnapshot.map((item) =>
                persistedOrderById.has(item.id)
                  ? { ...item, sort_order: persistedOrderById.get(item.id) as number }
                  : item,
              ),
            );
            await onRefreshAll({ silent: true });
          } else {
            setOptimisticProjects(previousSnapshot);
          }
          onNotify(
            'error',
            res.error || (isRtl ? 'تعذر إعادة ترتيب المشاريع.' : 'Failed to reorder projects.'),
          );
          return;
        }
        persistedCount += 1;
      }

      const refreshed = await onRefreshAll({ silent: true });
      if (refreshed === false) return;
      onNotify(
        'success',
        isRtl ? 'تم تحديث ترتيب عرض المشاريع.' : 'Project display order updated.',
      );
    } finally {
      setBusyProjectId(null);
    }
  };

  const handleDeleteById = async (projectId: string) => {
    if (busyProjectId || isDeletingDraft) return;
    setBusyProjectId(projectId);
    setIsDeletingDraft(true);
    setDrawerError(null);

    try {
      const result = await deleteProject(accessToken, projectId);
      if (!result.ok) {
        const msg =
          result.error || (isRtl ? 'تعذر حذف المشروع.' : 'Failed to delete project.');
        setDrawerError(msg);
        onNotify('error', msg);
        return;
      }

      setConfirmDeleteCardId(null);
      setConfirmDeleteInDrawer(false);
      setIsDrawerOpen(false);
      const refreshed = await onRefreshAll({ silent: true });
      if (refreshed === false) return;
      onNotify('success', isRtl ? 'تم حذف المشروع بنجاح.' : 'Project deleted successfully.');
    } finally {
      setBusyProjectId(null);
      setIsDeletingDraft(false);
    }
  };

  const handleTitleEnChange = (value: string) => {
    setDraft((prev) => {
      if (!prev.id && !slugTouched) {
        return {
          ...prev,
          title_en: value,
          slug: slugifyProjectTitle(value),
        };
      }
      return { ...prev, title_en: value };
    });
  };

  const handleImageFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setDrawerError(null);
    const validation = validateMediaFile(file);
    if (!validation.ok) {
      const msg = isRtl
        ? 'صيغة الصورة غير مدعومة (JPEG, PNG, WebP) أو الحجم يتجاوز 5 ميجابايت.'
        : validation.error || 'Unsupported image format or file exceeds 5 MB.';
      setDrawerError(msg);
      return;
    }

    setIsUploadingImage(true);
    try {
      const uploadResult = await uploadToKananaBucket(
        accessToken,
        KANANA_MEDIA_BUCKET,
        file,
        'projects',
      );
      if (!uploadResult.url) {
        setDrawerError(
          uploadResult.error ||
            (isRtl ? 'تعذر رفع الصورة إلى وحدة التخزين.' : 'Failed to upload project image.'),
        );
        return;
      }
      setPreviewFailed(false);
      setDraft((prev) => ({ ...prev, image_url: uploadResult.url as string }));
      onNotify(
        'success',
        isRtl ? 'تم رفع صورة المشروع بنجاح.' : 'Project image uploaded to storage.',
      );
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleSaveDraft = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSavingDraft || isUploadingImage || isDeletingDraft) return;

    setDrawerError(null);

    const titleAr = draft.title_ar.trim();
    const titleEn = draft.title_en.trim();
    const rawSlug = draft.slug.trim() || slugifyProjectTitle(titleEn);
    const normalizedSlug = rawSlug.toLowerCase();
    const imageUrl = draft.image_url.trim();

    if (!titleAr || !titleEn) {
      setDrawerError(
        isRtl
          ? 'يرجى إدخال عنوان المشروع بالعربية والإنجليزية.'
          : 'Both Arabic and English project titles are required.',
      );
      return;
    }
    if (!normalizedSlug || !/^[a-z0-9][a-z0-9_-]*$/.test(normalizedSlug)) {
      setDrawerError(
        isRtl
          ? 'المعرف (Slug) مطلوب ويجب أن يحتوي على أحرف إنجليزية صغيرة وأرقام وشرطات فقط.'
          : 'Slug must contain lowercase letters, numbers, hyphens, or underscores.',
      );
      return;
    }
    const slugTaken = optimisticProjects.some(
      (item) => item.slug.toLowerCase() === normalizedSlug && item.id !== draft.id,
    );
    if (slugTaken) {
      setDrawerError(
        isRtl
          ? 'هذا المعرف (Slug) مستخدم لمشروع آخر. اختر معرفاً فريداً.'
          : 'Another project already uses this slug. Choose a unique slug.',
      );
      return;
    }
    if (!isValidAssetUrl(imageUrl)) {
      setDrawerError(
        isRtl
          ? 'يرجى رفع صورة أو إدخال رابط صورة صالح (https:// أو asset:).'
          : 'Please upload an image or enter a valid image URL / asset key.',
      );
      return;
    }

    const existingProject = draft.id
      ? optimisticProjects.find((item) => item.id === draft.id)
      : undefined;
    const clearingFlagship = Boolean(existingProject?.is_featured && !draft.is_active);

    setIsSavingDraft(true);
    try {
      const parsedOrder = Number(draft.sort_order);
      const result = await upsertProject(accessToken, {
        ...(draft.id ? { id: draft.id } : { is_featured: false }),
        slug: normalizedSlug,
        category: draft.category,
        title_ar: titleAr,
        title_en: titleEn,
        tag_ar: draft.tag_ar.trim() || null,
        tag_en: draft.tag_en.trim() || null,
        location_ar: draft.location_ar.trim() || null,
        location_en: draft.location_en.trim() || null,
        description_ar: draft.description_ar.trim() || null,
        description_en: draft.description_en.trim() || null,
        image_url: imageUrl,
        sort_order:
          draft.sort_order.trim() !== '' && Number.isFinite(parsedOrder)
            ? Math.trunc(parsedOrder)
            : 0,
        is_active: draft.is_active,
        ...(clearingFlagship ? { is_featured: false } : {}),
      });

      if (!result.ok) {
        const msg =
          result.error || (isRtl ? 'تعذر حفظ بيانات المشروع.' : 'Failed to save project.');
        setDrawerError(msg);
        onNotify('error', msg);
        return;
      }

      const refreshed = await onRefreshAll({ silent: true });
      setIsDrawerOpen(false);
      if (refreshed === false) return;
      onNotify(
        'success',
        draft.id
          ? isRtl
            ? 'تم تحديث بيانات المشروع بنجاح.'
            : 'Project updated successfully.'
          : isRtl
            ? 'تمت إضافة المشروع الجديد بنجاح.'
            : 'New project added to gallery.',
      );
    } finally {
      setIsSavingDraft(false);
    }
  };

  const resolvedPreviewUrl = isValidAssetUrl(draft.image_url)
    ? resolveAssetUrl(draft.image_url)
    : '';

  return (
    <div className="space-y-5">
      {/* Toolbar: Category Filter Pills + Add Button */}
      <div className="bg-white border border-[#E5E7EB] rounded-2xl p-4 sm:p-5 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {CATEGORY_META.map((cat) => {
            const isActive = categoryFilter === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#14181F] text-white shadow-xs'
                    : 'bg-[#F6F7F9] text-gray-700 hover:bg-gray-200/70 border border-gray-200'
                }`}
              >
                <span>{isRtl ? cat.labelAr : cat.labelEn}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] tabular-nums ${
                    isActive ? 'bg-terracotta-500 text-white' : 'bg-white text-gray-600'
                  }`}
                >
                  {categoryCounts[cat.id]}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={openAddDrawer}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-terracotta-600 hover:bg-terracotta-500 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer shrink-0"
        >
          <Plus size={15} />
          <span>{isRtl ? 'إضافة مشروع جديد' : 'Add New Project'}</span>
        </button>
      </div>

      {/* Projects Grid */}
      {visibleProjects.length === 0 ? (
        <div className="bg-white border border-[#E5E7EB] rounded-2xl p-12 text-center space-y-3 shadow-2xs">
          <div className="w-12 h-12 rounded-2xl bg-[#F6F7F9] border border-gray-200 text-gray-400 flex items-center justify-center mx-auto">
            <FolderKanban size={24} />
          </div>
          <h3 className="text-base font-extrabold text-[#1E232A]">
            {isRtl ? 'لا توجد مشاريع في هذا التصنيف' : 'No projects in this category'}
          </h3>
          <p className="text-xs sm:text-sm text-gray-500 max-w-md mx-auto">
            {isRtl
              ? 'أضف مشروعاً جديداً لعرضه في معرض الموقع وتنسيق صوره وبياناته.'
              : 'Add a new project installation to showcase it in the public gallery.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {visibleProjects.map((proj) => {
            const imgSrc = resolveAssetUrl(proj.image_url);
            const title = isRtl
              ? proj.title_ar || proj.title_en
              : proj.title_en || proj.title_ar;
            const secondaryTitle = isRtl ? proj.title_en : proj.title_ar;
            const location = isRtl
              ? proj.location_ar || proj.location_en
              : proj.location_en || proj.location_ar;
            const isBusy = busyProjectId === proj.id;
            const reorderIndex = reorderableVisibleProjects.findIndex(
              (item) => item.id === proj.id,
            );
            const canMoveUp = !proj.is_featured && reorderIndex > 0;
            const canMoveDown =
              !proj.is_featured &&
              reorderIndex >= 0 &&
              reorderIndex < reorderableVisibleProjects.length - 1;

            return (
              <article
                key={proj.id}
                className={`bg-white border rounded-2xl overflow-hidden shadow-2xs flex flex-col transition-colors ${
                  proj.is_featured
                    ? 'border-terracotta-400 ring-1 ring-terracotta-200'
                    : 'border-[#E5E7EB]'
                }`}
              >
                {/* Thumbnail + Status Badges */}
                <div className="relative aspect-16/10 bg-[#14181F] overflow-hidden">
                  {imgSrc ? (
                    <img
                      src={imgSrc}
                      alt={title}
                      className={`w-full h-full object-cover transition-opacity ${
                        proj.is_active ? 'opacity-100' : 'opacity-45 grayscale'
                      }`}
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 text-gray-400 text-xs">
                      <ImageIcon size={24} />
                      <span>{isRtl ? 'لا توجد صورة' : 'No Image'}</span>
                    </div>
                  )}

                  {/* Top Badges */}
                  <div className="absolute top-3 inset-x-3 flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {proj.is_featured && (
                        <span
                          data-testid="project-flagship-badge"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-terracotta-600 text-white text-[11px] font-extrabold shadow-sm"
                        >
                          <Star size={12} className="fill-current" />
                          <span>{isRtl ? 'المشروع الرئيسي' : 'Flagship'}</span>
                        </span>
                      )}
                      {!proj.is_active && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-900/90 text-amber-300 border border-amber-400/40 text-[11px] font-bold">
                          <EyeOff size={12} />
                          <span>{isRtl ? 'مخفي' : 'Hidden'}</span>
                        </span>
                      )}
                    </div>

                    <span className="px-2 py-0.5 rounded-lg bg-black/65 backdrop-blur-xs text-white text-[10px] font-mono tabular-nums">
                      #{proj.sort_order}
                    </span>
                  </div>

                  {/* Category Pill */}
                  <div className="absolute bottom-2.5 ltr:left-3 rtl:right-3">
                    <span className="px-2.5 py-1 rounded-lg bg-black/70 backdrop-blur-xs text-gray-100 text-[11px] font-semibold">
                      {getCategoryLabel(proj.category, isRtl)}
                    </span>
                  </div>
                </div>

                {/* Card Body */}
                <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <h3 className="text-sm font-extrabold text-[#1E232A] line-clamp-2 leading-snug">
                      {title}
                    </h3>
                    {secondaryTitle && secondaryTitle !== title && (
                      <p className="text-xs text-gray-500 truncate">{secondaryTitle}</p>
                    )}
                    {location && (
                      <div className="flex items-center gap-1.5 text-xs text-gray-600 pt-0.5">
                        <MapPin size={13} className="text-terracotta-600 shrink-0" />
                        <span className="truncate">{location}</span>
                      </div>
                    )}
                  </div>

                  {/* Card Actions */}
                  <div className="space-y-2.5 pt-3 border-t border-gray-100">
                    {/* Flagship Promotion Row */}
                    {!proj.is_featured && (
                      <button
                        type="button"
                        data-testid={`set-flagship-${proj.id}`}
                        disabled={!proj.is_active || isBusy || busyProjectId !== null}
                        onClick={() => void handleSetFlagship(proj)}
                        title={
                          !proj.is_active
                            ? isRtl
                              ? 'قم بتفعيل المشروع أولاً لتعيينه كمشروع رئيسي'
                              : 'Activate this project before setting it as Flagship'
                            : undefined
                        }
                        className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-terracotta-200 bg-terracotta-50 hover:bg-terracotta-100 disabled:opacity-50 disabled:cursor-not-allowed disabled:bg-gray-50 disabled:border-gray-200 disabled:text-gray-400 text-xs font-bold text-terracotta-800 transition-colors cursor-pointer"
                      >
                        {isBusy ? (
                          <Loader2 size={13} className="animate-spin" />
                        ) : (
                          <Star size={13} />
                        )}
                        <span>
                          {!proj.is_active
                            ? isRtl
                              ? 'فعّل المشروع لتعيينه رئيسياً'
                              : 'Activate to Set Flagship'
                            : isRtl
                              ? 'تعيين كمشروع رئيسي'
                              : 'Set as Flagship'}
                        </span>
                      </button>
                    )}

                    {/* Controls Row */}
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      {/* Sort Order Up/Down */}
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={!canMoveUp || busyProjectId !== null}
                          onClick={() => void handleMoveOrder(proj, 'up')}
                          aria-label={isRtl ? 'تحريك لأعلى' : 'Move up'}
                          title={
                            proj.is_featured
                              ? isRtl
                                ? 'المشروع الرئيسي يظهر دائماً في المقدمة'
                                : 'Flagship project is always pinned first'
                              : isRtl
                                ? 'تحريك لأعلى'
                                : 'Move up'
                          }
                          className="p-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed text-gray-700 transition-colors cursor-pointer"
                        >
                          <ArrowUp size={14} />
                        </button>
                        <button
                          type="button"
                          disabled={!canMoveDown || busyProjectId !== null}
                          onClick={() => void handleMoveOrder(proj, 'down')}
                          aria-label={isRtl ? 'تحريك لأسفل' : 'Move down'}
                          title={
                            proj.is_featured
                              ? isRtl
                                ? 'المشروع الرئيسي يظهر دائماً في المقدمة'
                                : 'Flagship project is always pinned first'
                              : isRtl
                                ? 'تحريك لأسفل'
                                : 'Move down'
                          }
                          className="p-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed text-gray-700 transition-colors cursor-pointer"
                        >
                          <ArrowDown size={14} />
                        </button>
                      </div>

                      {/* Visibility, Edit, 2-step Delete */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busyProjectId !== null}
                          onClick={() => void handleToggleActive(proj)}
                          aria-label={
                            proj.is_active
                              ? isRtl
                                ? 'إخفاء المشروع'
                                : 'Hide project'
                              : isRtl
                                ? 'إظهار المشروع'
                                : 'Show project'
                          }
                          title={
                            proj.is_active
                              ? isRtl
                                ? 'إخفاء من الموقع'
                                : 'Hide from site'
                              : isRtl
                                ? 'إظهار في الموقع'
                                : 'Show on site'
                          }
                          className={`p-2 rounded-xl border transition-colors cursor-pointer disabled:opacity-50 ${
                            proj.is_active
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                              : 'border-gray-200 bg-gray-100 text-gray-600 hover:bg-gray-200'
                          }`}
                        >
                          {proj.is_active ? <Eye size={14} /> : <EyeOff size={14} />}
                        </button>

                        <button
                          type="button"
                          disabled={busyProjectId !== null}
                          onClick={() => openEditDrawer(proj)}
                          className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-gray-200 bg-white hover:border-terracotta-500 hover:text-terracotta-700 text-xs font-bold text-[#1E232A] transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <Pencil size={13} />
                          <span>{isRtl ? 'تعديل' : 'Edit'}</span>
                        </button>

                        {confirmDeleteCardId === proj.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={busyProjectId !== null}
                              onClick={() => void handleDeleteById(proj.id)}
                              className="px-2.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                            >
                              {isRtl ? 'تأكيد' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              disabled={busyProjectId !== null}
                              onClick={() => setConfirmDeleteCardId(null)}
                              className="px-2 py-2 rounded-xl border border-gray-200 bg-white text-[11px] font-semibold text-gray-600 hover:bg-gray-50 cursor-pointer"
                            >
                              {isRtl ? 'إلغاء' : 'Cancel'}
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={busyProjectId !== null}
                            onClick={() => setConfirmDeleteCardId(proj.id)}
                            aria-label={isRtl ? 'حذف المشروع' : 'Delete project'}
                            className="p-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Slide-Over Project Add / Edit Drawer */}
      <AdminDrawer
        isOpen={isDrawerOpen}
        onClose={closeDrawer}
        widthClassName="max-w-2xl"
        title={
          draft.id
            ? isRtl
              ? 'تعديل بيانات المشروع'
              : 'Edit Project'
            : isRtl
              ? 'إضافة مشروع جديد'
              : 'Add New Project'
        }
        subtitle={
          draft.id
            ? draft.slug
            : isRtl
              ? 'ارفع صورة المشروع وأدخل البيانات بالعربية والإنجليزية.'
              : 'Upload project media and fill out bilingual details.'
        }
        closeAriaLabel={isRtl ? 'إغلاق نافذة المشروع' : 'Close project drawer'}
        footer={
          <div className="space-y-3">
            {draft.id && confirmDeleteInDrawer && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                <span className="font-semibold">
                  {isRtl
                    ? 'هل أنت متأكد من حذف هذا المشروع نهائياً؟'
                    : 'Permanently delete this project from the gallery?'}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isDeletingDraft}
                    onClick={() => setConfirmDeleteInDrawer(false)}
                    className="px-2.5 py-1 rounded-lg bg-white border border-gray-200 text-gray-700 font-semibold hover:bg-gray-50 cursor-pointer"
                  >
                    {isRtl ? 'إلغاء' : 'Cancel'}
                  </button>
                  <button
                    type="button"
                    disabled={isDeletingDraft}
                    onClick={() => draft.id && void handleDeleteById(draft.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer disabled:opacity-60"
                  >
                    {isDeletingDraft && <Loader2 size={13} className="animate-spin" />}
                    <span>{isRtl ? 'تأكيد الحذف' : 'Confirm Delete'}</span>
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2.5">
              {draft.id && !confirmDeleteInDrawer ? (
                <button
                  type="button"
                  disabled={isSavingDraft || isUploadingImage || isDeletingDraft}
                  onClick={() => setConfirmDeleteInDrawer(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-xs font-bold text-rose-700 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Trash2 size={14} />
                  <span>{isRtl ? 'حذف المشروع' : 'Delete Project'}</span>
                </button>
              ) : (
                <span />
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isSavingDraft || isUploadingImage || isDeletingDraft}
                  onClick={closeDrawer}
                  className="px-4 py-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-xs font-semibold text-gray-700 cursor-pointer disabled:opacity-50"
                >
                  {isRtl ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  form="admin-project-form"
                  disabled={isSavingDraft || isUploadingImage || isDeletingDraft}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-terracotta-600 hover:bg-terracotta-500 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer disabled:opacity-60"
                >
                  {isSavingDraft ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Save size={14} />
                  )}
                  <span>
                    {draft.id
                      ? isRtl
                        ? 'حفظ المشروع'
                        : 'Save Project'
                      : isRtl
                        ? 'إضافة المشروع'
                        : 'Create Project'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        }
      >
        <form
          id="admin-project-form"
          onSubmit={(e) => void handleSaveDraft(e)}
          noValidate
          className="space-y-5"
        >
          {drawerError && (
            <div
              role="alert"
              className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs sm:text-sm text-rose-800"
            >
              <AlertCircle size={16} className="text-rose-600 shrink-0" />
              <span>{drawerError}</span>
            </div>
          )}

          {/* Image Upload & Live Preview */}
          <div className="rounded-2xl border border-gray-200 bg-[#F6F7F9] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#1E232A]">
                {isRtl ? 'صورة المشروع (Preview & Upload)' : 'Project Image & Preview'}
              </span>

              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#14181F] hover:bg-[#1C222B] text-white text-xs font-bold cursor-pointer transition-colors">
                {isUploadingImage ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <Upload size={13} />
                )}
                <span>
                  {isUploadingImage
                    ? isRtl
                      ? 'جاري الرفع...'
                      : 'Uploading...'
                    : isRtl
                      ? 'رفع صورة (≤ 5MB)'
                      : 'Upload Image (≤ 5MB)'}
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => void handleImageFileSelect(e)}
                  disabled={isUploadingImage}
                  className="sr-only"
                />
              </label>
            </div>

            <div className="relative aspect-16/9 w-full rounded-xl overflow-hidden bg-[#14181F] border border-gray-200">
              {resolvedPreviewUrl && !previewFailed ? (
                <img
                  src={resolvedPreviewUrl}
                  alt={draft.title_en || draft.title_ar || 'Project preview'}
                  onError={() => setPreviewFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 text-gray-400 text-xs">
                  <ImageIcon size={26} />
                  <span>
                    {isRtl
                      ? 'معاينة الصورة غير متاحة حالياً'
                      : 'Image preview unavailable'}
                  </span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="sm:col-span-2">
                <label
                  htmlFor="project-image-url"
                  className="block text-[11px] font-semibold text-gray-600 mb-1"
                >
                  {isRtl ? 'رابط الصورة أو مفتاح الأصل' : 'Image URL or Asset Key'}
                </label>
                <input
                  id="project-image-url"
                  type="text"
                  dir="ltr"
                  value={draft.image_url}
                  onChange={(e) => {
                    setPreviewFailed(false);
                    setDraft((prev) => ({ ...prev, image_url: e.target.value }));
                  }}
                  placeholder="https://... or asset:project1"
                  className="w-full bg-white border border-gray-200 focus:border-terracotta-500 focus:outline-none rounded-xl px-3 py-2 text-xs text-[#1E232A]"
                />
              </div>

              <div>
                <label
                  htmlFor="project-asset-preset"
                  className="block text-[11px] font-semibold text-gray-600 mb-1"
                >
                  {isRtl ? 'أو اختر صورة جاهزة' : 'Bundled Asset Preset'}
                </label>
                <select
                  id="project-asset-preset"
                  value={BUNDLED_PROJECT_ASSETS.includes(draft.image_url) ? draft.image_url : ''}
                  onChange={(e) => {
                    if (!e.target.value) return;
                    setPreviewFailed(false);
                    setDraft((prev) => ({ ...prev, image_url: e.target.value }));
                  }}
                  className="w-full bg-white border border-gray-200 focus:border-terracotta-500 focus:outline-none rounded-xl px-3 py-2 text-xs text-[#1E232A]"
                >
                  <option value="">{isRtl ? 'مخصص / رابط خارجي' : 'Custom URL'}</option>
                  {BUNDLED_PROJECT_ASSETS.map((assetKey) => (
                    <option key={assetKey} value={assetKey}>
                      {assetKey}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Core Metadata: Category, Slug, Sort Order, Visibility */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="project-category"
                className="block text-xs font-bold text-[#1E232A] mb-1"
              >
                {isRtl ? 'التصنيف' : 'Category'}
              </label>
              <select
                id="project-category"
                value={draft.category}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, category: e.target.value as ProjectCategory }))
                }
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3 py-2 text-sm text-[#1E232A]"
              >
                {PROJECT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {getCategoryLabel(cat, isRtl)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="project-slug"
                className="block text-xs font-bold text-[#1E232A] mb-1"
              >
                {isRtl ? 'المعرف الفريد (Slug)' : 'Slug'}
              </label>
              <input
                id="project-slug"
                type="text"
                dir="ltr"
                required
                value={draft.slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setDraft((prev) => ({ ...prev, slug: e.target.value }));
                }}
                placeholder="sadat-industrial-hangar"
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3 py-2 text-sm font-mono text-[#1E232A]"
              />
            </div>

            <div>
              <label
                htmlFor="project-sort-order"
                className="block text-xs font-bold text-[#1E232A] mb-1"
              >
                {isRtl ? 'ترتيب العرض' : 'Sort Order'}
              </label>
              <input
                id="project-sort-order"
                type="number"
                value={draft.sort_order}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    sort_order: e.target.value,
                  }))
                }
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3 py-2 text-sm text-[#1E232A] tabular-nums"
              />
            </div>

            <div className="flex items-end">
              <label className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border border-gray-200 bg-[#F6F7F9] cursor-pointer">
                <span className="text-xs font-bold text-[#1E232A]">
                  {isRtl ? 'مفعل وظاهر بالموقع' : 'Active in Public Gallery'}
                </span>
                <input
                  type="checkbox"
                  checked={draft.is_active}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, is_active: e.target.checked }))
                  }
                  className="h-4 w-4 accent-terracotta-600 rounded cursor-pointer"
                />
              </label>
            </div>
          </div>

          {/* Bilingual Titles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="project-title-ar"
                className="block text-xs font-bold text-[#1E232A] mb-1"
              >
                {isRtl ? 'العنوان (عربي) *' : 'Arabic Title *'}
              </label>
              <input
                id="project-title-ar"
                type="text"
                dir="rtl"
                required
                value={draft.title_ar}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, title_ar: e.target.value }))
                }
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3 py-2 text-sm text-[#1E232A]"
              />
            </div>

            <div>
              <label
                htmlFor="project-title-en"
                className="block text-xs font-bold text-[#1E232A] mb-1"
              >
                {isRtl ? 'العنوان (إنجليزي) *' : 'English Title *'}
              </label>
              <input
                id="project-title-en"
                type="text"
                dir="ltr"
                required
                value={draft.title_en}
                onChange={(e) => handleTitleEnChange(e.target.value)}
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3 py-2 text-sm text-[#1E232A]"
              />
            </div>
          </div>

          {/* Bilingual Tags & Locations */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="project-tag-ar"
                className="block text-xs font-bold text-[#1E232A] mb-1"
              >
                {isRtl ? 'وسم المواصفة (عربي)' : 'Arabic Tag / Spec Highlight'}
              </label>
              <input
                id="project-tag-ar"
                type="text"
                dir="rtl"
                value={draft.tag_ar}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, tag_ar: e.target.value }))
                }
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3 py-2 text-sm text-[#1E232A]"
              />
            </div>

            <div>
              <label
                htmlFor="project-tag-en"
                className="block text-xs font-bold text-[#1E232A] mb-1"
              >
                {isRtl ? 'وسم المواصفة (إنجليزي)' : 'English Tag / Spec Highlight'}
              </label>
              <input
                id="project-tag-en"
                type="text"
                dir="ltr"
                value={draft.tag_en}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, tag_en: e.target.value }))
                }
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3 py-2 text-sm text-[#1E232A]"
              />
            </div>

            <div>
              <label
                htmlFor="project-location-ar"
                className="block text-xs font-bold text-[#1E232A] mb-1"
              >
                {isRtl ? 'الموقع (عربي)' : 'Arabic Location'}
              </label>
              <input
                id="project-location-ar"
                type="text"
                dir="rtl"
                value={draft.location_ar}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, location_ar: e.target.value }))
                }
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3 py-2 text-sm text-[#1E232A]"
              />
            </div>

            <div>
              <label
                htmlFor="project-location-en"
                className="block text-xs font-bold text-[#1E232A] mb-1"
              >
                {isRtl ? 'الموقع (إنجليزي)' : 'English Location'}
              </label>
              <input
                id="project-location-en"
                type="text"
                dir="ltr"
                value={draft.location_en}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, location_en: e.target.value }))
                }
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3 py-2 text-sm text-[#1E232A]"
              />
            </div>
          </div>

          {/* Bilingual Descriptions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="project-desc-ar"
                className="block text-xs font-bold text-[#1E232A] mb-1"
              >
                {isRtl ? 'الوصف (عربي)' : 'Arabic Description'}
              </label>
              <textarea
                id="project-desc-ar"
                rows={3}
                dir="rtl"
                value={draft.description_ar}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, description_ar: e.target.value }))
                }
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3 py-2 text-sm text-[#1E232A]"
              />
            </div>

            <div>
              <label
                htmlFor="project-desc-en"
                className="block text-xs font-bold text-[#1E232A] mb-1"
              >
                {isRtl ? 'الوصف (إنجليزي)' : 'English Description'}
              </label>
              <textarea
                id="project-desc-en"
                rows={3}
                dir="ltr"
                value={draft.description_en}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, description_en: e.target.value }))
                }
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3 py-2 text-sm text-[#1E232A]"
              />
            </div>
          </div>
        </form>
      </AdminDrawer>
    </div>
  );
};

export default AdminProjectsManager;
