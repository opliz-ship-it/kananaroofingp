import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Building2,
  ExternalLink,
  Eye,
  EyeOff,
  FileDown,
  Image as ImageIcon,
  KeyRound,
  Loader2,
  Lock,
  Save,
  Upload,
} from 'lucide-react';
import type { SiteLang } from '../../context/SiteDataContext';
import { content } from '../../data/content';
import { resolveAssetUrl } from '../../data/staticProjects';
import {
  isValidAssetUrl,
  isValidHttpUrl,
  KANANA_DOCS_BUCKET,
  KANANA_MEDIA_BUCKET,
  normalizeWhatsAppPhone,
  updateAdminPassword,
  uploadToKananaBucket,
  upsertSiteMedia,
  upsertSiteSettings,
  validateMediaFile,
  validatePdfFile,
  type SiteMediaRow,
  type SiteSettingsMap,
} from '../../lib/supabase';

export interface AdminMediaAndSettingsProps {
  language: SiteLang;
  accessToken: string;
  siteMedia: SiteMediaRow[];
  siteSettings: SiteSettingsMap;
  onRefreshAll: (options?: { silent?: boolean }) => Promise<void | boolean>;
  onNotify: (type: 'success' | 'error', message: string) => void;
}

interface MediaSlotSpec {
  slot_key: 'hero_bg' | 'brand_logo' | 'og_image';
  label_ar: string;
  label_en: string;
  defaultUrl: string;
  hintAr: string;
  hintEn: string;
}

const MEDIA_SLOT_SPECS: MediaSlotSpec[] = [
  {
    slot_key: 'hero_bg',
    label_ar: 'صورة الخلفية الرئيسية (Hero)',
    label_en: 'Hero Background Image',
    defaultUrl: 'asset:heroBg',
    hintAr: 'تظهر كخلفية للقسم الرئيسي للموقع (يفضل صورة عريضة بجودة عالية ≤ 5MB).',
    hintEn: 'Displayed as the main Hero section background (wide high-res image ≤ 5MB).',
  },
  {
    slot_key: 'brand_logo',
    label_ar: 'شعار الشركة (Logo)',
    label_en: 'Brand Logo',
    defaultUrl: 'asset:logo',
    hintAr: 'يظهر في شريط التنقل العلوي وتذييل الصفحة ولوحة الإدارة.',
    hintEn: 'Shown in the public header, footer, and admin navigation.',
  },
  {
    slot_key: 'og_image',
    label_ar: 'صورة المشاركة الاجتماعية (OG Image)',
    label_en: 'Social Share Image (OG)',
    defaultUrl: 'https://kananaroof.com/logo.png',
    hintAr: 'تظهر عند مشاركة رابط الموقع على واتساب وفيسبوك ومنصات التواصل.',
    hintEn: 'Used for Open Graph / WhatsApp / social link preview cards.',
  },
];

const DEFAULT_MAPS_URL = 'https://maps.google.com/?q=30.387001,30.562778';
const DEFAULT_MAPS_EMBED_URL =
  'https://maps.google.com/maps?q=Kanana+Roof+Sadat+City&t=&z=15&ie=UTF8&iwloc=&output=embed';
const DEFAULT_FACEBOOK_URL = 'https://www.facebook.com/profile.php?id=61585448343390';
const DEFAULT_X_URL = 'https://x.com/KananaRoof';
const DEFAULT_INSTAGRAM_URL = 'https://www.instagram.com/kananaroof/';
const DEFAULT_CATALOG_PDF_URL = '/kanana-roofing-catalog.pdf';

function isValidPdfTarget(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || /^asset:/i.test(trimmed)) return false;
  return isValidAssetUrl(trimmed);
}

function isSafeWebsiteHostOrUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (/[\s\r\n\0]/.test(trimmed)) return false;
  if (/^(?:javascript|data|vbscript|file):/i.test(trimmed)) return false;
  if (trimmed.includes('://')) {
    return isValidHttpUrl(trimmed);
  }
  return /^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(?:\/.*)?$/.test(trimmed);
}

function mapPasswordChangeError(rawError: string | undefined, language: SiteLang): string {
  const isAr = language === 'ar';
  const normalized = (rawError ?? '').trim().toLowerCase();

  if (normalized.includes('at least 8') || normalized.includes('at least 6')) {
    return isAr
      ? 'يجب أن تتكون كلمة المرور الجديدة من 8 أحرف على الأقل.'
      : 'New password must be at least 8 characters long.';
  }
  if (normalized.includes('different from the old')) {
    return isAr
      ? 'يجب أن تختلف كلمة المرور الجديدة عن كلمة المرور الحالية.'
      : 'New password must be different from your current password.';
  }
  if (normalized.includes('token') || normalized.includes('expired') || normalized.includes('jwt')) {
    return isAr
      ? 'انتهت صلاحية الجلسة. يرجى تسجيل الدخول مجدداً ثم المحاولة.'
      : 'Admin session expired. Please sign in again before changing password.';
  }
  if (normalized.includes('network') || normalized.includes('fetch')) {
    return isAr
      ? 'تعذر الاتصال بخادم المصادقة.'
      : 'Unable to reach authentication server.';
  }
  return isAr
    ? 'تعذر تحديث كلمة المرور. يرجى المحاولة مرة أخرى.'
    : 'Unable to update admin password. Please try again.';
}

function buildInitialMediaDrafts(siteMedia: SiteMediaRow[]): Record<string, string> {
  const byKey = new Map(siteMedia.map((row) => [row.slot_key, row.media_url]));
  const result: Record<string, string> = {};
  for (const spec of MEDIA_SLOT_SPECS) {
    result[spec.slot_key] = byKey.get(spec.slot_key)?.trim() || spec.defaultUrl;
  }
  return result;
}

function buildInitialFactoryForm(settings: SiteSettingsMap) {
  const pick = (key: string, fallback: string): string =>
    typeof settings[key] === 'string' && settings[key].trim() ? settings[key].trim() : fallback;

  return {
    phone: pick('phone', content.en.contact.info.phone),
    display_phone: pick('display_phone', content.en.contact.info.displayPhone),
    whatsapp: pick('whatsapp', content.en.contact.info.whatsapp),
    email: pick('email', content.en.contact.info.email),
    website: pick('website', content.en.contact.info.website ?? 'www.kananaroof.com'),
    address_ar: pick('address_ar', content.ar.contact.info.address),
    address_en: pick('address_en', content.en.contact.info.address),
    working_hours_ar: pick('working_hours_ar', content.ar.contact.info.workingHours),
    working_hours_en: pick('working_hours_en', content.en.contact.info.workingHours),
    google_maps_url: pick('google_maps_url', DEFAULT_MAPS_URL),
    google_maps_embed_url: pick('google_maps_embed_url', DEFAULT_MAPS_EMBED_URL),
    facebook_url: pick('facebook_url', DEFAULT_FACEBOOK_URL),
    x_url: pick('x_url', DEFAULT_X_URL),
    instagram_url: pick('instagram_url', DEFAULT_INSTAGRAM_URL),
  };
}

const AdminMediaAndSettings: React.FC<AdminMediaAndSettingsProps> = ({
  language,
  accessToken,
  siteMedia,
  siteSettings,
  onRefreshAll,
  onNotify,
}) => {
  const isRtl = language === 'ar';

  // --- 1. Media Slots State ---
  const persistedMediaBySlot = useMemo(() => buildInitialMediaDrafts(siteMedia), [siteMedia]);
  const [mediaUrls, setMediaUrls] = useState<Record<string, string>>(persistedMediaBySlot);
  const lastPersistedMediaRef = useRef<Record<string, string> | null>(null);
  const [uploadingSlot, setUploadingSlot] = useState<string | null>(null);
  const [savingSlot, setSavingSlot] = useState<string | null>(null);
  const [slotErrors, setSlotErrors] = useState<Record<string, string>>({});
  const [previewFailedSlots, setPreviewFailedSlots] = useState<Record<string, boolean>>({});

  // --- 2. Catalog PDF State ---
  const [catalogPdfUrl, setCatalogPdfUrl] = useState(
    () => siteSettings.catalog_pdf_url?.trim() || DEFAULT_CATALOG_PDF_URL,
  );
  const [isUploadingPdf, setIsUploadingPdf] = useState(false);
  const [isSavingPdf, setIsSavingPdf] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  // --- 3. Factory Info, Maps & Socials State ---
  const persistedFactory = useMemo(
    () =>
      buildInitialFactoryForm({
        phone: siteSettings.phone ?? '',
        display_phone: siteSettings.display_phone ?? '',
        whatsapp: siteSettings.whatsapp ?? '',
        email: siteSettings.email ?? '',
        website: siteSettings.website ?? '',
        address_ar: siteSettings.address_ar ?? '',
        address_en: siteSettings.address_en ?? '',
        working_hours_ar: siteSettings.working_hours_ar ?? '',
        working_hours_en: siteSettings.working_hours_en ?? '',
        google_maps_url: siteSettings.google_maps_url ?? '',
        google_maps_embed_url: siteSettings.google_maps_embed_url ?? '',
        facebook_url: siteSettings.facebook_url ?? '',
        x_url: siteSettings.x_url ?? '',
        instagram_url: siteSettings.instagram_url ?? '',
      }),
    [
      siteSettings.phone,
      siteSettings.display_phone,
      siteSettings.whatsapp,
      siteSettings.email,
      siteSettings.website,
      siteSettings.address_ar,
      siteSettings.address_en,
      siteSettings.working_hours_ar,
      siteSettings.working_hours_en,
      siteSettings.google_maps_url,
      siteSettings.google_maps_embed_url,
      siteSettings.facebook_url,
      siteSettings.x_url,
      siteSettings.instagram_url,
    ],
  );
  const [factoryForm, setFactoryForm] = useState(persistedFactory);
  const lastPersistedFactoryRef = useRef<ReturnType<typeof buildInitialFactoryForm> | null>(null);
  const [isSavingFactory, setIsSavingFactory] = useState(false);
  const [factoryError, setFactoryError] = useState<string | null>(null);

  // --- 4. Change Password State ---
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  useEffect(() => {
    const prevPersisted = lastPersistedMediaRef.current;
    if (!prevPersisted) {
      lastPersistedMediaRef.current = persistedMediaBySlot;
      return;
    }

    setMediaUrls((current) => {
      let changed = false;
      const next = { ...current };
      for (const spec of MEDIA_SLOT_SPECS) {
        const key = spec.slot_key;
        const serverValue = persistedMediaBySlot[key];
        const prevServerValue = prevPersisted[key];
        const isClean = current[key] === prevServerValue;
        if (isClean && serverValue !== prevServerValue && next[key] !== serverValue) {
          next[key] = serverValue;
          changed = true;
        }
      }
      return changed ? next : current;
    });

    setPreviewFailedSlots((current) => {
      let changed = false;
      const next = { ...current };
      for (const spec of MEDIA_SLOT_SPECS) {
        const key = spec.slot_key;
        if (persistedMediaBySlot[key] !== prevPersisted[key] && next[key]) {
          next[key] = false;
          changed = true;
        }
      }
      return changed ? next : current;
    });

    lastPersistedMediaRef.current = persistedMediaBySlot;
  }, [persistedMediaBySlot]);

  useEffect(() => {
    setCatalogPdfUrl(siteSettings.catalog_pdf_url?.trim() || DEFAULT_CATALOG_PDF_URL);
  }, [siteSettings.catalog_pdf_url]);

  useEffect(() => {
    const prevPersisted = lastPersistedFactoryRef.current;
    if (!prevPersisted) {
      lastPersistedFactoryRef.current = persistedFactory;
      return;
    }

    setFactoryForm((current) => {
      let changed = false;
      const next = { ...current };
      const keys = Object.keys(persistedFactory) as Array<keyof typeof persistedFactory>;
      for (const key of keys) {
        const serverVal = persistedFactory[key];
        const prevServerVal = prevPersisted[key];
        const isClean = current[key] === prevServerVal;
        if (isClean && serverVal !== prevServerVal && next[key] !== serverVal) {
          next[key] = serverVal;
          changed = true;
        }
      }
      return changed ? next : current;
    });

    lastPersistedFactoryRef.current = persistedFactory;
  }, [persistedFactory]);

  const mediaRowsByKey = useMemo(
    () => new Map(siteMedia.map((row) => [row.slot_key, row])),
    [siteMedia],
  );

  // --- Media Handlers ---
  const handleMediaFileUpload = async (
    spec: MediaSlotSpec,
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setSlotErrors((prev) => {
      const next = { ...prev };
      delete next[spec.slot_key];
      return next;
    });

    const validation = validateMediaFile(file);
    if (!validation.ok) {
      setSlotErrors((prev) => ({
        ...prev,
        [spec.slot_key]: isRtl
          ? 'صيغة الصورة غير مدعومة (JPEG, PNG, WebP) أو الحجم يتجاوز 5 ميجابايت.'
          : validation.error || 'Unsupported image format or exceeds 5 MB limit.',
      }));
      return;
    }

    setUploadingSlot(spec.slot_key);
    try {
      const result = await uploadToKananaBucket(
        accessToken,
        KANANA_MEDIA_BUCKET,
        file,
        spec.slot_key,
      );
      if (!result.url) {
        setSlotErrors((prev) => ({
          ...prev,
          [spec.slot_key]:
            result.error || (isRtl ? 'تعذر رفع الصورة إلى وحدة التخزين.' : 'Media upload failed.'),
        }));
        return;
      }

      setPreviewFailedSlots((prev) => ({ ...prev, [spec.slot_key]: false }));
      setMediaUrls((prev) => ({ ...prev, [spec.slot_key]: result.url as string }));
      onNotify(
        'success',
        isRtl
          ? 'تم رفع الصورة بنجاح. اضغط حفظ لتثبيت التحديث بالموقع.'
          : 'Image uploaded. Click Save to publish.',
      );
    } finally {
      setUploadingSlot(null);
    }
  };

  const handleSaveMediaSlot = async (spec: MediaSlotSpec) => {
    if (savingSlot || uploadingSlot) return;
    setSlotErrors((prev) => {
      const next = { ...prev };
      delete next[spec.slot_key];
      return next;
    });

    const candidateUrl = (mediaUrls[spec.slot_key] ?? '').trim();
    if (!isValidAssetUrl(candidateUrl)) {
      setSlotErrors((prev) => ({
        ...prev,
        [spec.slot_key]: isRtl
          ? 'يرجى إدخال رابط صورة صالح (https:// أو / أو asset:).'
          : 'Please enter a valid asset URL (https://, root-relative /, or asset: key).',
      }));
      return;
    }

    const existingRow = mediaRowsByKey.get(spec.slot_key);
    setSavingSlot(spec.slot_key);
    try {
      const result = await upsertSiteMedia(accessToken, {
        slot_key: spec.slot_key,
        label_ar: existingRow?.label_ar || spec.label_ar,
        label_en: existingRow?.label_en || spec.label_en,
        media_url: candidateUrl,
      });
      if (!result.ok) {
        const msg =
          result.error || (isRtl ? 'تعذر حفظ مسار الوسائط.' : 'Failed to save media slot.');
        setSlotErrors((prev) => ({ ...prev, [spec.slot_key]: msg }));
        onNotify('error', msg);
        return;
      }
      lastPersistedMediaRef.current = {
        ...(lastPersistedMediaRef.current ?? persistedMediaBySlot),
        [spec.slot_key]: candidateUrl,
      };
      setMediaUrls((prev) =>
        prev[spec.slot_key] === candidateUrl ? prev : { ...prev, [spec.slot_key]: candidateUrl },
      );
      setPreviewFailedSlots((prev) =>
        prev[spec.slot_key] ? { ...prev, [spec.slot_key]: false } : prev,
      );
      const refreshed = await onRefreshAll({ silent: true });
      if (refreshed === false) return;
      onNotify(
        'success',
        isRtl
          ? `تم تحديث ${spec.label_ar} بنجاح.`
          : `${spec.label_en} updated successfully.`,
      );
    } finally {
      setSavingSlot(null);
    }
  };

  // --- Catalog PDF Handlers ---
  const handlePdfUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setPdfError(null);
    const validation = validatePdfFile(file);
    if (!validation.ok) {
      setPdfError(
        isRtl
          ? 'يرجى اختيار ملف PDF صالح لا يتجاوز حجمه 25 ميجابايت.'
          : validation.error || 'Unsupported file. Allowed: PDF up to 25 MB.',
      );
      return;
    }

    setIsUploadingPdf(true);
    try {
      const result = await uploadToKananaBucket(
        accessToken,
        KANANA_DOCS_BUCKET,
        file,
        'catalog',
      );
      if (!result.url) {
        setPdfError(
          result.error || (isRtl ? 'تعذر رفع ملف الكتالوج.' : 'Failed to upload Catalog PDF.'),
        );
        return;
      }
      setCatalogPdfUrl(result.url);
      onNotify(
        'success',
        isRtl
          ? 'تم رفع الكتالوج بنجاح. اضغط حفظ لنشره بالموقع.'
          : 'Catalog PDF uploaded. Click Save Catalog PDF to publish.',
      );
    } finally {
      setIsUploadingPdf(false);
    }
  };

  const handleSaveCatalogPdf = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSavingPdf || isUploadingPdf) return;
    setPdfError(null);

    const trimmed = catalogPdfUrl.trim();
    if (!isValidPdfTarget(trimmed)) {
      setPdfError(
        isRtl
          ? 'رابط ملف الكتالوج غير صالح. استخدم مساراً مثل /kanana-roofing-catalog.pdf أو رابط https://.'
          : 'Invalid catalog PDF URL. Use a root-relative path (/catalog.pdf) or https:// URL.',
      );
      return;
    }

    setIsSavingPdf(true);
    try {
      const result = await upsertSiteSettings(accessToken, {
        catalog_pdf_url: trimmed,
      });
      if (!result.ok) {
        const msg =
          result.error || (isRtl ? 'تعذر حفظ رابط الكتالوج.' : 'Failed to save Catalog PDF URL.');
        setPdfError(msg);
        onNotify('error', msg);
        return;
      }
      const refreshed = await onRefreshAll({ silent: true });
      if (refreshed === false) return;
      onNotify(
        'success',
        isRtl ? 'تم حفظ رابط الكتالوج الفني بنجاح.' : 'Catalog PDF URL saved successfully.',
      );
    } finally {
      setIsSavingPdf(false);
    }
  };

  // --- Factory Info Save ---
  const handleSaveFactorySettings = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSavingFactory) return;
    setFactoryError(null);

    const trimmed = {
      phone: factoryForm.phone.trim(),
      display_phone: factoryForm.display_phone.trim(),
      whatsapp: factoryForm.whatsapp.trim(),
      email: factoryForm.email.trim(),
      website: factoryForm.website.trim(),
      address_ar: factoryForm.address_ar.trim(),
      address_en: factoryForm.address_en.trim(),
      working_hours_ar: factoryForm.working_hours_ar.trim(),
      working_hours_en: factoryForm.working_hours_en.trim(),
      google_maps_url: factoryForm.google_maps_url.trim(),
      google_maps_embed_url: factoryForm.google_maps_embed_url.trim(),
      facebook_url: factoryForm.facebook_url.trim(),
      x_url: factoryForm.x_url.trim(),
      instagram_url: factoryForm.instagram_url.trim(),
    };

    if (
      !trimmed.phone ||
      !trimmed.display_phone ||
      !trimmed.whatsapp ||
      !trimmed.email ||
      !trimmed.address_ar ||
      !trimmed.address_en ||
      !trimmed.working_hours_ar ||
      !trimmed.working_hours_en
    ) {
      setFactoryError(
        isRtl
          ? 'يرجى إكمال بيانات الهاتف، الواتساب، البريد، العنوان وساعات العمل.'
          : 'Phone, display phone, WhatsApp, email, bilingual addresses, and working hours are required.',
      );
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed.email)) {
      setFactoryError(
        isRtl ? 'صيغة البريد الإلكتروني غير صالحة.' : 'Please enter a valid factory email address.',
      );
      return;
    }

    if (
      normalizeWhatsAppPhone(trimmed.phone).length < 8 ||
      normalizeWhatsAppPhone(trimmed.whatsapp).length < 8
    ) {
      setFactoryError(
        isRtl
          ? 'يرجى إدخال رقم هاتف ورقم واتساب صحيحين (8 أرقام على الأقل).'
          : 'Please enter valid Phone and WhatsApp numbers (at least 8 digits).',
      );
      return;
    }

    if (!isSafeWebsiteHostOrUrl(trimmed.website)) {
      setFactoryError(
        isRtl
          ? 'صيغة رابط الموقع الإلكتروني غير صالحة.'
          : 'Please enter a valid website domain or https:// URL.',
      );
      return;
    }

    const urlChecks: Array<[string, string, string]> = [
      [trimmed.google_maps_url, 'رابط خرائط جوجل', 'Google Maps URL'],
      [trimmed.google_maps_embed_url, 'رابط تضمين خرائط جوجل', 'Google Maps Embed URL'],
      [trimmed.facebook_url, 'رابط فيسبوك', 'Facebook URL'],
      [trimmed.x_url, 'رابط منصة X', 'X URL'],
      [trimmed.instagram_url, 'رابط إنستغرام', 'Instagram URL'],
    ];

    for (const [val, labelAr, labelEn] of urlChecks) {
      if (val && !isValidHttpUrl(val)) {
        setFactoryError(
          isRtl
            ? `${labelAr} يجب أن يبدأ بـ https:// أو http://.`
            : `${labelEn} must be a valid http(s):// URL.`,
        );
        return;
      }
    }

    setIsSavingFactory(true);
    try {
      const result = await upsertSiteSettings(accessToken, trimmed);
      if (!result.ok) {
        const msg =
          result.error || (isRtl ? 'تعذر حفظ إعدادات المصنع.' : 'Failed to save factory settings.');
        setFactoryError(msg);
        onNotify('error', msg);
        return;
      }
      lastPersistedFactoryRef.current = trimmed;
      setFactoryForm(trimmed);
      const refreshed = await onRefreshAll({ silent: true });
      if (refreshed === false) return;
      onNotify(
        'success',
        isRtl ? 'تم حفظ إعدادات المصنع والتواصل بنجاح.' : 'Factory settings saved successfully.',
      );
    } finally {
      setIsSavingFactory(false);
    }
  };

  // --- Change Password Handler ---
  const handlePasswordSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isUpdatingPassword) return;
    setPasswordError(null);

    if (newPassword.length < 8) {
      setPasswordError(
        isRtl
          ? 'يجب أن تتكون كلمة المرور الجديدة من 8 أحرف على الأقل.'
          : 'New password must be at least 8 characters long.',
      );
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError(
        isRtl ? 'كلمتا المرور غير متطابقتين.' : 'Password confirmation does not match.',
      );
      return;
    }

    setIsUpdatingPassword(true);
    try {
      const result = await updateAdminPassword(accessToken, newPassword);
      if (!result.ok) {
        const msg = mapPasswordChangeError(result.error, language);
        setPasswordError(msg);
        onNotify('error', msg);
        return;
      }
      setNewPassword('');
      setConfirmPassword('');
      onNotify(
        'success',
        isRtl ? 'تم تحديث كلمة مرور الإدارة بنجاح.' : 'Admin password updated successfully.',
      );
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  const resolvedPdfHref = isValidPdfTarget(catalogPdfUrl) ? resolveAssetUrl(catalogPdfUrl) : '';

  return (
    <div data-testid="admin-media-settings-module" className="space-y-6">
      {/* 1. Visual Media Slots */}
      <section className="bg-white border border-[#E5E7EB] rounded-2xl p-5 sm:p-6 shadow-2xs space-y-5">
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-xl bg-terracotta-50 border border-terracotta-200 text-terracotta-600 flex items-center justify-center shrink-0">
            <ImageIcon size={20} />
          </span>
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-[#1E232A]">
              {isRtl ? 'الوسائط البصرية الرئيسية (Site Media)' : 'Visual Media Slots'}
            </h2>
            <p className="text-xs text-gray-500">
              {isRtl
                ? 'رفع أو تحديث صورة الخلفية، الشعار، وصورة المشاركة الاجتماعية.'
                : 'Upload to kanana-media storage or specify an asset key / HTTPS URL.'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {MEDIA_SLOT_SPECS.map((spec) => {
            const currentUrl = mediaUrls[spec.slot_key] ?? '';
            const resolvedPreview = isValidAssetUrl(currentUrl) ? resolveAssetUrl(currentUrl) : '';
            const previewFailed = Boolean(previewFailedSlots[spec.slot_key]);
            const isUploading = uploadingSlot === spec.slot_key;
            const isSaving = savingSlot === spec.slot_key;
            const slotError = slotErrors[spec.slot_key];

            return (
              <article
                key={spec.slot_key}
                className="rounded-2xl border border-[#E5E7EB] bg-[#F6F7F9]/60 p-4 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-mono uppercase text-gray-400">
                        {spec.slot_key}
                      </span>
                      <h3 className="text-sm font-extrabold text-[#1E232A]">
                        {isRtl ? spec.label_ar : spec.label_en}
                      </h3>
                      <p className="text-[11px] text-gray-500 mt-0.5">
                        {isRtl ? spec.hintAr : spec.hintEn}
                      </p>
                    </div>
                  </div>

                  <div className="aspect-16/9 w-full rounded-xl overflow-hidden bg-[#14181F] border border-gray-200 flex items-center justify-center">
                    {resolvedPreview && !previewFailed ? (
                      <img
                        src={resolvedPreview}
                        alt={isRtl ? spec.label_ar : spec.label_en}
                        onError={() =>
                          setPreviewFailedSlots((prev) => ({ ...prev, [spec.slot_key]: true }))
                        }
                        className="w-full h-full object-contain bg-[#14181F]"
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center gap-1 text-gray-400 text-xs">
                        <ImageIcon size={22} />
                        <span>{isRtl ? 'المعاينة غير متاحة' : 'Preview unavailable'}</span>
                      </div>
                    )}
                  </div>

                  {slotError && (
                    <div
                      role="alert"
                      className="flex items-center gap-2 px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800"
                    >
                      <AlertCircle size={14} className="text-rose-600 shrink-0" />
                      <span>{slotError}</span>
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor={`media-url-input-${spec.slot_key}`}
                      className="block text-[11px] font-semibold text-gray-600 mb-1"
                    >
                      {isRtl ? 'رابط الصورة أو مفتاح الأصل' : 'Media URL or Asset Key'}
                    </label>
                    <input
                      id={`media-url-input-${spec.slot_key}`}
                      data-testid={`media-url-${spec.slot_key}`}
                      type="text"
                      dir="ltr"
                      value={currentUrl}
                      onChange={(e) => {
                        setPreviewFailedSlots((prev) => ({ ...prev, [spec.slot_key]: false }));
                        setMediaUrls((prev) => ({ ...prev, [spec.slot_key]: e.target.value }));
                      }}
                      className="w-full bg-white border border-gray-200 focus:border-terracotta-500 focus:outline-none rounded-xl px-3 py-2 text-xs font-mono text-[#1E232A]"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-gray-200/70">
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#14181F] hover:bg-[#1C222B] text-white text-xs font-bold cursor-pointer transition-colors">
                    {isUploading ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <Upload size={13} />
                    )}
                    <span>
                      {isUploading
                        ? isRtl
                          ? 'جاري الرفع...'
                          : 'Uploading...'
                        : isRtl
                          ? 'رفع صورة'
                          : 'Upload'}
                    </span>
                    <input
                      data-testid={`media-upload-${spec.slot_key}`}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      disabled={isUploading || isSaving}
                      onChange={(e) => void handleMediaFileUpload(spec, e)}
                      className="sr-only"
                    />
                  </label>

                  <button
                    type="button"
                    data-testid={`media-save-${spec.slot_key}`}
                    disabled={isSaving || isUploading}
                    onClick={() => void handleSaveMediaSlot(spec)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-terracotta-600 hover:bg-terracotta-500 disabled:opacity-60 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
                  >
                    {isSaving ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <Save size={13} />
                    )}
                    <span>{isRtl ? 'حفظ' : 'Save'}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* 2. Catalog PDF */}
      <section className="bg-white border border-[#E5E7EB] rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
              <FileDown size={20} />
            </span>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-[#1E232A]">
                {isRtl ? 'الكتالوج الفني للمصنع (PDF)' : 'Technical Catalog PDF'}
              </h2>
              <p className="text-xs text-gray-500">
                {isRtl
                  ? 'ارفع ملف PDF (حتى 25 ميجابايت) إلى kanana-docs أو عدل رابط التحميل.'
                  : 'Upload a PDF (up to 25 MB) to kanana-docs or specify a root-relative / HTTPS URL.'}
              </p>
            </div>
          </div>

          {resolvedPdfHref && (
            <a
              href={resolvedPdfHref}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 bg-[#F6F7F9] hover:bg-gray-200/70 text-xs font-bold text-[#1E232A] transition-colors"
            >
              <span>{isRtl ? 'معاينة / فتح الـ PDF' : 'Open / Preview PDF'}</span>
              <ExternalLink size={13} className="text-terracotta-600" />
            </a>
          )}
        </div>

        <form onSubmit={(e) => void handleSaveCatalogPdf(e)} noValidate className="space-y-4">
          {pdfError && (
            <div
              role="alert"
              className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs sm:text-sm text-rose-800"
            >
              <AlertCircle size={16} className="text-rose-600 shrink-0" />
              <span>{pdfError}</span>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
            <div className="flex-1">
              <label
                htmlFor="catalog-pdf-url"
                className="block text-xs font-bold text-[#1E232A] mb-1"
              >
                {isRtl ? 'رابط ملف الكتالوج (catalog_pdf_url)' : 'Catalog PDF URL'}
              </label>
              <input
                id="catalog-pdf-url"
                type="text"
                dir="ltr"
                value={catalogPdfUrl}
                onChange={(e) => setCatalogPdfUrl(e.target.value)}
                placeholder="/kanana-roofing-catalog.pdf"
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3.5 py-2.5 text-sm font-mono text-[#1E232A]"
              />
            </div>

            <label className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#14181F] hover:bg-[#1C222B] text-white text-xs font-bold cursor-pointer transition-colors shrink-0">
              {isUploadingPdf ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Upload size={14} />
              )}
              <span>
                {isUploadingPdf
                  ? isRtl
                    ? 'جاري الرفع...'
                    : 'Uploading PDF...'
                  : isRtl
                    ? 'رفع ملف PDF'
                    : 'Upload PDF'}
              </span>
              <input
                data-testid="catalog-pdf-upload"
                type="file"
                accept="application/pdf"
                disabled={isUploadingPdf || isSavingPdf}
                onChange={(e) => void handlePdfUpload(e)}
                className="sr-only"
              />
            </label>

            <button
              type="submit"
              disabled={isSavingPdf || isUploadingPdf}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-terracotta-600 hover:bg-terracotta-500 disabled:opacity-60 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer shrink-0"
            >
              {isSavingPdf ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              <span>{isRtl ? 'حفظ الكتالوج' : 'Save Catalog PDF'}</span>
            </button>
          </div>
        </form>
      </section>

      {/* 3. Factory Info, Maps & Socials */}
      <section className="bg-white border border-[#E5E7EB] rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-xl bg-sky-50 border border-sky-200 text-sky-700 flex items-center justify-center shrink-0">
            <Building2 size={20} />
          </span>
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-[#1E232A]">
              {isRtl ? 'بيانات المصنع، الخرائط والتواصل الاجتماعي' : 'Factory Info, Maps & Social Links'}
            </h2>
            <p className="text-xs text-gray-500">
              {isRtl
                ? 'أرقام الاتصال، العنوان، ساعات العمل، خرائط جوجل، وروابط التواصل الاجتماعي.'
                : 'Contact channels, bilingual factory addresses, operating hours, Maps, and social URLs.'}
            </p>
          </div>
        </div>

        <form onSubmit={(e) => void handleSaveFactorySettings(e)} noValidate className="space-y-4">
          {factoryError && (
            <div
              role="alert"
              className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs sm:text-sm text-rose-800"
            >
              <AlertCircle size={16} className="text-rose-600 shrink-0" />
              <span>{factoryError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <div>
              <label
                htmlFor="settings-phone"
                className="block text-xs font-bold text-[#1E232A] mb-1"
              >
                {isRtl ? 'رقم الهاتف (E.164 / tel) *' : 'Phone Number *'}
              </label>
              <input
                id="settings-phone"
                type="text"
                dir="ltr"
                value={factoryForm.phone}
                onChange={(e) =>
                  setFactoryForm((prev) => ({ ...prev, phone: e.target.value }))
                }
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3 py-2 text-sm text-[#1E232A]"
              />
            </div>

            <div>
              <label
                htmlFor="settings-display-phone"
                className="block text-xs font-bold text-[#1E232A] mb-1"
              >
                {isRtl ? 'رقم العرض (Display Phone) *' : 'Display Phone *'}
              </label>
              <input
                id="settings-display-phone"
                type="text"
                dir="ltr"
                value={factoryForm.display_phone}
                onChange={(e) =>
                  setFactoryForm((prev) => ({ ...prev, display_phone: e.target.value }))
                }
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3 py-2 text-sm text-[#1E232A]"
              />
            </div>

            <div>
              <label
                htmlFor="settings-whatsapp"
                className="block text-xs font-bold text-[#1E232A] mb-1"
              >
                {isRtl ? 'رقم الواتساب *' : 'WhatsApp Number *'}
              </label>
              <input
                id="settings-whatsapp"
                type="text"
                dir="ltr"
                value={factoryForm.whatsapp}
                onChange={(e) =>
                  setFactoryForm((prev) => ({ ...prev, whatsapp: e.target.value }))
                }
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3 py-2 text-sm text-[#1E232A]"
              />
            </div>

            <div>
              <label
                htmlFor="settings-email"
                className="block text-xs font-bold text-[#1E232A] mb-1"
              >
                {isRtl ? 'البريد الإلكتروني الرسمي *' : 'Factory Email *'}
              </label>
              <input
                id="settings-email"
                type="email"
                dir="ltr"
                value={factoryForm.email}
                onChange={(e) =>
                  setFactoryForm((prev) => ({ ...prev, email: e.target.value }))
                }
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3 py-2 text-sm text-[#1E232A]"
              />
            </div>

            <div>
              <label
                htmlFor="settings-website"
                className="block text-xs font-bold text-[#1E232A] mb-1"
              >
                {isRtl ? 'الموقع الإلكتروني' : 'Website'}
              </label>
              <input
                id="settings-website"
                type="text"
                dir="ltr"
                value={factoryForm.website}
                onChange={(e) =>
                  setFactoryForm((prev) => ({ ...prev, website: e.target.value }))
                }
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3 py-2 text-sm text-[#1E232A]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="settings-address-ar"
                className="block text-xs font-bold text-[#1E232A] mb-1"
              >
                {isRtl ? 'عنوان المصنع (عربي) *' : 'Factory Address (Arabic) *'}
              </label>
              <input
                id="settings-address-ar"
                type="text"
                dir="rtl"
                value={factoryForm.address_ar}
                onChange={(e) =>
                  setFactoryForm((prev) => ({ ...prev, address_ar: e.target.value }))
                }
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3 py-2 text-sm text-[#1E232A]"
              />
            </div>

            <div>
              <label
                htmlFor="settings-address-en"
                className="block text-xs font-bold text-[#1E232A] mb-1"
              >
                {isRtl ? 'عنوان المصنع (إنجليزي) *' : 'Factory Address (English) *'}
              </label>
              <input
                id="settings-address-en"
                type="text"
                dir="ltr"
                value={factoryForm.address_en}
                onChange={(e) =>
                  setFactoryForm((prev) => ({ ...prev, address_en: e.target.value }))
                }
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3 py-2 text-sm text-[#1E232A]"
              />
            </div>

            <div>
              <label
                htmlFor="settings-hours-ar"
                className="block text-xs font-bold text-[#1E232A] mb-1"
              >
                {isRtl ? 'ساعات العمل (عربي) *' : 'Working Hours (Arabic) *'}
              </label>
              <input
                id="settings-hours-ar"
                type="text"
                dir="rtl"
                value={factoryForm.working_hours_ar}
                onChange={(e) =>
                  setFactoryForm((prev) => ({ ...prev, working_hours_ar: e.target.value }))
                }
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3 py-2 text-sm text-[#1E232A]"
              />
            </div>

            <div>
              <label
                htmlFor="settings-hours-en"
                className="block text-xs font-bold text-[#1E232A] mb-1"
              >
                {isRtl ? 'ساعات العمل (إنجليزي) *' : 'Working Hours (English) *'}
              </label>
              <input
                id="settings-hours-en"
                type="text"
                dir="ltr"
                value={factoryForm.working_hours_en}
                onChange={(e) =>
                  setFactoryForm((prev) => ({ ...prev, working_hours_en: e.target.value }))
                }
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3 py-2 text-sm text-[#1E232A]"
              />
            </div>

            <div>
              <label
                htmlFor="settings-maps-url"
                className="block text-xs font-bold text-[#1E232A] mb-1"
              >
                {isRtl ? 'رابط خرائط جوجل' : 'Google Maps URL'}
              </label>
              <input
                id="settings-maps-url"
                type="url"
                dir="ltr"
                value={factoryForm.google_maps_url}
                onChange={(e) =>
                  setFactoryForm((prev) => ({ ...prev, google_maps_url: e.target.value }))
                }
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3 py-2 text-sm font-mono text-[#1E232A]"
              />
            </div>

            <div>
              <label
                htmlFor="settings-maps-embed-url"
                className="block text-xs font-bold text-[#1E232A] mb-1"
              >
                {isRtl ? 'رابط تضمين خرائط جوجل (Embed)' : 'Google Maps Embed URL'}
              </label>
              <input
                id="settings-maps-embed-url"
                type="url"
                dir="ltr"
                value={factoryForm.google_maps_embed_url}
                onChange={(e) =>
                  setFactoryForm((prev) => ({ ...prev, google_maps_embed_url: e.target.value }))
                }
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3 py-2 text-sm font-mono text-[#1E232A]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <div>
              <label
                htmlFor="settings-facebook-url"
                className="block text-xs font-bold text-[#1E232A] mb-1"
              >
                {isRtl ? 'رابط فيسبوك' : 'Facebook URL'}
              </label>
              <input
                id="settings-facebook-url"
                type="url"
                dir="ltr"
                value={factoryForm.facebook_url}
                onChange={(e) =>
                  setFactoryForm((prev) => ({ ...prev, facebook_url: e.target.value }))
                }
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3 py-2 text-sm font-mono text-[#1E232A]"
              />
            </div>

            <div>
              <label
                htmlFor="settings-x-url"
                className="block text-xs font-bold text-[#1E232A] mb-1"
              >
                {isRtl ? 'رابط منصة X' : 'X URL'}
              </label>
              <input
                id="settings-x-url"
                type="url"
                dir="ltr"
                value={factoryForm.x_url}
                onChange={(e) =>
                  setFactoryForm((prev) => ({ ...prev, x_url: e.target.value }))
                }
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3 py-2 text-sm font-mono text-[#1E232A]"
              />
            </div>

            <div>
              <label
                htmlFor="settings-instagram-url"
                className="block text-xs font-bold text-[#1E232A] mb-1"
              >
                {isRtl ? 'رابط إنستغرام' : 'Instagram URL'}
              </label>
              <input
                id="settings-instagram-url"
                type="url"
                dir="ltr"
                value={factoryForm.instagram_url}
                onChange={(e) =>
                  setFactoryForm((prev) => ({ ...prev, instagram_url: e.target.value }))
                }
                className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl px-3 py-2 text-sm font-mono text-[#1E232A]"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isSavingFactory}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-terracotta-600 hover:bg-terracotta-500 disabled:opacity-60 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              {isSavingFactory ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Save size={14} />
              )}
              <span>{isRtl ? 'حفظ إعدادات المصنع' : 'Save Factory Settings'}</span>
            </button>
          </div>
        </form>
      </section>

      {/* 4. In-App Change Password Card */}
      <section className="bg-white border border-[#E5E7EB] rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center shrink-0">
            <KeyRound size={20} />
          </span>
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-[#1E232A]">
              {isRtl ? 'تغيير كلمة مرور حساب الإدارة' : 'Change Admin Password'}
            </h2>
            <p className="text-xs text-gray-500">
              {isRtl
                ? 'أدخل كلمة مرور قوية من 8 أحرف على الأقل لحماية حساب المصنع.'
                : 'Enter a strong password of at least 8 characters to update your account credentials.'}
            </p>
          </div>
        </div>

        <form onSubmit={(e) => void handlePasswordSubmit(e)} noValidate className="space-y-4">
          {passwordError && (
            <div
              role="alert"
              className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs sm:text-sm text-rose-800"
            >
              <AlertCircle size={16} className="text-rose-600 shrink-0" />
              <span>{passwordError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="admin-settings-new-password"
                className="block text-xs font-bold text-[#1E232A] mb-1"
              >
                {isRtl ? 'كلمة المرور الجديدة' : 'New Password'}
              </label>
              <div className="relative">
                <Lock
                  size={15}
                  className="absolute top-1/2 -translate-y-1/2 ltr:left-3.5 rtl:right-3.5 text-gray-400 pointer-events-none"
                />
                <input
                  id="admin-settings-new-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl py-2.5 ltr:pl-10 ltr:pr-11 rtl:pr-10 rtl:pl-11 text-sm text-[#1E232A]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword
                      ? isRtl
                        ? 'إخفاء كلمة المرور'
                        : 'Hide password'
                      : isRtl
                        ? 'إظهار كلمة المرور'
                        : 'Show password'
                  }
                  className="absolute top-1/2 -translate-y-1/2 ltr:right-3 rtl:left-3 text-gray-400 hover:text-gray-700 p-1 rounded-md cursor-pointer"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="admin-settings-confirm-password"
                className="block text-xs font-bold text-[#1E232A] mb-1"
              >
                {isRtl ? 'تأكيد كلمة المرور الجديدة' : 'Confirm New Password'}
              </label>
              <div className="relative">
                <Lock
                  size={15}
                  className="absolute top-1/2 -translate-y-1/2 ltr:left-3.5 rtl:right-3.5 text-gray-400 pointer-events-none"
                />
                <input
                  id="admin-settings-confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-[#F6F7F9] border border-gray-200 focus:border-terracotta-500 focus:bg-white focus:outline-none rounded-xl py-2.5 ltr:pl-10 ltr:pr-4 rtl:pr-10 rtl:pl-4 text-sm text-[#1E232A]"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isUpdatingPassword}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#14181F] hover:bg-[#1C222B] disabled:opacity-60 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              {isUpdatingPassword ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <KeyRound size={14} />
              )}
              <span>{isRtl ? 'تحديث كلمة مرور الإدارة' : 'Update Admin Password'}</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
};

export default AdminMediaAndSettings;
