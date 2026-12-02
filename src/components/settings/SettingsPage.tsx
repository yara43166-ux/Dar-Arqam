import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import {
  Building2,
  Check,
  Copy,
  ExternalLink,
  ImagePlus,
  Link2,
  MessageCircle,
  Phone,
  RotateCcw,
  Save,
} from 'lucide-react';
import { useDarSettings } from '../../context/SettingsContext';
import {
  isValidGroupUrl,
  isValidOptionalPhoneNumber,
  isValidWhatsappNumber,
} from '../../types/settings';
import { compressDataUrlIfNeeded } from '../../firebase/mappers';
import { DarLogo } from '../DarLogo';

interface SettingsPageProps {
  onShowNotice: (message: string, variant?: 'info' | 'success') => void;
}

const MAX_LOGO_SIZE_BYTES = 1.5 * 1024 * 1024; // 1.5 MB

export function SettingsPage({ onShowNotice }: SettingsPageProps) {
  const { settings, updateSettings } = useDarSettings();

  const [darName, setDarName] = useState(settings.darName);
  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(
    settings.logoDataUrl
  );
  const [whatsappNumber, setWhatsappNumber] = useState(settings.whatsappNumber);
  const [phoneNumber1, setPhoneNumber1] = useState(settings.phoneNumber1);
  const [phoneNumber2, setPhoneNumber2] = useState(settings.phoneNumber2);
  const [phoneNumber3, setPhoneNumber3] = useState(settings.phoneNumber3);
  const [boysGroupUrl, setBoysGroupUrl] = useState(settings.boysGroupUrl);
  const [girlsGroupUrl, setGirlsGroupUrl] = useState(settings.girlsGroupUrl);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<'boys' | 'girls' | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDarName(settings.darName);
    setLogoDataUrl(settings.logoDataUrl);
    setWhatsappNumber(settings.whatsappNumber);
    setPhoneNumber1(settings.phoneNumber1);
    setPhoneNumber2(settings.phoneNumber2);
    setPhoneNumber3(settings.phoneNumber3);
    setBoysGroupUrl(settings.boysGroupUrl);
    setGirlsGroupUrl(settings.girlsGroupUrl);
  }, [settings]);

  const handleLogoFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setErrorMessage('يرجى اختيار ملف صورة صالح للشعار (PNG أو JPG أو SVG).');
      return;
    }

    if (file.size > MAX_LOGO_SIZE_BYTES) {
      setErrorMessage(
        'حجم صورة الشعار كبير جدًا. يرجى اختيار صورة أقل من 1.5 ميجابايت.'
      );
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result === 'string') {
        const compressed = await compressDataUrlIfNeeded(reader.result, 450_000);
        setLogoDataUrl(compressed);
        setErrorMessage(null);
      }
    };
    reader.readAsDataURL(file);
    event.target.value = '';
  };

  const handleCopyLink = async (key: 'boys' | 'girls', url: string) => {
    const trimmed = url.trim();
    if (!trimmed) {
      onShowNotice('لا يوجد رابط لنسخه حاليًا.', 'info');
      return;
    }
    try {
      await navigator.clipboard.writeText(trimmed);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2000);
      onShowNotice(
        key === 'boys'
          ? 'تم نسخ رابط جروب البنين بنجاح.'
          : 'تم نسخ رابط جروب البنات بنجاح.',
        'success'
      );
    } catch {
      onShowNotice('تعذر النسخ التلقائي، يرجى نسخ الرابط يدويًا.', 'info');
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (isSaving) return;

    const cleanName = darName.trim();
    const cleanWhatsapp = whatsappNumber.trim();
    const cleanPhone1 = phoneNumber1.trim();
    const cleanPhone2 = phoneNumber2.trim();
    const cleanPhone3 = phoneNumber3.trim();
    const cleanBoysUrl = boysGroupUrl.trim();
    const cleanGirlsUrl = girlsGroupUrl.trim();

    if (!cleanName) {
      setErrorMessage('يرجى إدخال اسم الدار.');
      return;
    }

    if (!isValidWhatsappNumber(cleanWhatsapp)) {
      setErrorMessage('يرجى إدخال رقم واتساب صالح للدار.');
      return;
    }

    if (!isValidOptionalPhoneNumber(cleanPhone1)) {
      setErrorMessage('يرجى إدخال رقم الهاتف الأول بشكل صحيح.');
      return;
    }

    if (!isValidOptionalPhoneNumber(cleanPhone2)) {
      setErrorMessage('يرجى إدخال رقم الهاتف الثاني بشكل صحيح.');
      return;
    }

    if (!isValidOptionalPhoneNumber(cleanPhone3)) {
      setErrorMessage('يرجى إدخال رقم الهاتف الثالث بشكل صحيح.');
      return;
    }

    if (!isValidGroupUrl(cleanBoysUrl)) {
      setErrorMessage(
        'رابط جروب الكتاب للبنين غير صالح؛ يجب أن يبدأ بـ https:// أو http://.'
      );
      return;
    }

    if (!isValidGroupUrl(cleanGirlsUrl)) {
      setErrorMessage(
        'رابط جروب الكتاب للبنات غير صالح؛ يجب أن يبدأ بـ https:// أو http://.'
      );
      return;
    }

    setErrorMessage(null);
    setIsSaving(true);
    try {
      await updateSettings({
        darName: cleanName,
        logoDataUrl,
        whatsappNumber: cleanWhatsapp,
        phoneNumber1: cleanPhone1,
        phoneNumber2: cleanPhone2,
        phoneNumber3: cleanPhone3,
        boysGroupUrl: cleanBoysUrl,
        girlsGroupUrl: cleanGirlsUrl,
        monthlyFee: settings.monthlyFee,
        sessionFee: settings.sessionFee,
        specialCaseFee: settings.specialCaseFee,
      });

      onShowNotice(
        'تم حفظ الإعدادات وتحديث شعار واسم الدار في جميع الصفحات بنجاح.',
        'success'
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h2 className="text-xl sm:text-2xl font-extrabold text-[#07552F]">
          إعدادات الدار
        </h2>
        <p className="mt-1 text-sm text-[#5E6D63]">
          إدارة اسم وشعار الدار الموحد، رقم الواتساب وأرقام الهواتف، وروابط
          جروبات الطلاب
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6" noValidate>
        {errorMessage && (
          <div
            role="alert"
            className="rounded-2xl border border-[#E5B8B8] bg-[#FDF2F2] px-4 py-3 text-sm font-bold text-[#9B2C2C]"
          >
            {errorMessage}
          </div>
        )}

        {/* 1. بيانات الدار */}
        <section className="rounded-2xl border border-[#E5DEC9] bg-white overflow-hidden">
          <div className="flex items-center gap-2.5 px-5 py-4 border-b border-[#EFE8D5] bg-[#FCF8EE]">
            <Building2 className="h-5 w-5 text-[#07552F]" />
            <div>
              <h3 className="text-base font-extrabold text-[#07552F]">
                بيانات الدار
              </h3>
              <p className="text-xs text-[#647167]">
                تُحدّث هذه البيانات تلقائيًا في شاشة الدخول ولوحة التحكم وجميع
                الصفحات
              </p>
            </div>
          </div>

          <div className="p-5 sm:p-6 space-y-5">
            <div>
              <label
                htmlFor="settings-dar-name"
                className="block text-sm font-bold text-[#16241B] mb-2"
              >
                اسم الدار
              </label>
              <input
                id="settings-dar-name"
                type="text"
                value={darName}
                onChange={(e) => setDarName(e.target.value)}
                placeholder="مثال: دار الأرقم"
                className="w-full max-w-lg rounded-xl border border-[#DDD3BA] bg-white px-4 py-2.5 text-sm font-semibold text-[#16241B] focus:border-[#07552F] focus:outline-none focus:ring-2 focus:ring-[#07552F]/15"
              />
            </div>

            {/* Logo uploader & live preview */}
            <div className="pt-2 border-t border-[#F2ECE0]">
              <span className="block text-sm font-bold text-[#16241B] mb-3">
                شعار الدار الموحد
              </span>

              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between rounded-2xl border border-[#E5DEC9] bg-[#FCF8EE] p-4">
                <div className="space-y-1">
                  <p className="text-xs font-bold text-[#647167]">
                    معاينة الشعار الحالي
                  </p>
                  <DarLogo
                    overrideName={darName.trim() || settings.darName}
                    overrideLogoDataUrl={logoDataUrl}
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    onChange={handleLogoFileChange}
                    className="hidden"
                    aria-label="اختيار صورة شعار الدار"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 rounded-xl border border-[#07552F]/30 bg-white px-4 py-2 text-xs sm:text-sm font-bold text-[#07552F] hover:bg-[#FAF2DF] transition-colors whitespace-nowrap shrink-0"
                  >
                    <ImagePlus className="h-4 w-4 text-[#C69A42]" />
                    <span>تغيير الشعار</span>
                  </button>

                  {logoDataUrl && (
                    <button
                      type="button"
                      onClick={() => setLogoDataUrl(null)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5DEC9] bg-white px-3.5 py-2 text-xs sm:text-sm font-bold text-[#5E6D63] hover:bg-[#FDF2F2] hover:text-[#9B2C2C] transition-colors whitespace-nowrap shrink-0"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>الشعار الافتراضي</span>
                    </button>
                  )}
                </div>
              </div>
              <p className="mt-2 text-xs text-[#647167]">
                يفضّل صورة مربعة بخلفية واضحة (PNG أو JPG أو SVG) بحجم أقل من
                1.5 ميجابايت.
              </p>
            </div>
          </div>
        </section>

        {/* 2. بيانات التواصل */}
        <section className="rounded-2xl border border-[#E5DEC9] bg-white overflow-hidden">
          <div className="flex items-center gap-2.5 px-5 py-4 border-b border-[#EFE8D5] bg-[#FCF8EE]">
            <MessageCircle className="h-5 w-5 text-[#07552F]" />
            <div>
              <h3 className="text-base font-extrabold text-[#07552F]">
                بيانات التواصل
              </h3>
              <p className="text-xs text-[#647167]">
                رقم واتساب الدار وأرقام الهواتف المعتمدة للتواصل مع أولياء
                الأمور والطلاب
              </p>
            </div>
          </div>

          <div className="p-5 sm:p-6">
            <div>
              <label
                htmlFor="settings-whatsapp"
                className="block text-sm font-bold text-[#16241B] mb-2"
              >
                رقم واتساب الدار
              </label>
              <input
                id="settings-whatsapp"
                type="tel"
                dir="ltr"
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
                placeholder="+201012345678"
                className="w-full max-w-lg rounded-xl border border-[#DDD3BA] bg-white px-4 py-2.5 text-sm font-semibold text-[#16241B] text-right tabular-nums focus:border-[#07552F] focus:outline-none focus:ring-2 focus:ring-[#07552F]/15"
              />
            </div>

            <div className="pt-5 mt-5 border-t border-[#F2ECE0] space-y-3">
              <div className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-[#C69A42]" />
                <span className="text-sm font-bold text-[#16241B]">
                  أرقام التليفونات
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div>
                  <label
                    htmlFor="settings-phone-1"
                    className="block text-xs font-bold text-[#4B5B50] mb-1.5"
                  >
                    رقم الهاتف الأول
                  </label>
                  <input
                    id="settings-phone-1"
                    type="tel"
                    dir="ltr"
                    maxLength={30}
                    value={phoneNumber1}
                    onChange={(e) => setPhoneNumber1(e.target.value)}
                    placeholder="01012345678"
                    className="w-full rounded-xl border border-[#DDD3BA] bg-white px-4 py-2.5 text-sm font-semibold text-[#16241B] text-right tabular-nums focus:border-[#07552F] focus:outline-none focus:ring-2 focus:ring-[#07552F]/15"
                  />
                </div>

                <div>
                  <label
                    htmlFor="settings-phone-2"
                    className="block text-xs font-bold text-[#4B5B50] mb-1.5"
                  >
                    رقم الهاتف الثاني
                  </label>
                  <input
                    id="settings-phone-2"
                    type="tel"
                    dir="ltr"
                    maxLength={30}
                    value={phoneNumber2}
                    onChange={(e) => setPhoneNumber2(e.target.value)}
                    placeholder="01112345678"
                    className="w-full rounded-xl border border-[#DDD3BA] bg-white px-4 py-2.5 text-sm font-semibold text-[#16241B] text-right tabular-nums focus:border-[#07552F] focus:outline-none focus:ring-2 focus:ring-[#07552F]/15"
                  />
                </div>

                <div>
                  <label
                    htmlFor="settings-phone-3"
                    className="block text-xs font-bold text-[#4B5B50] mb-1.5"
                  >
                    رقم الهاتف الثالث
                  </label>
                  <input
                    id="settings-phone-3"
                    type="tel"
                    dir="ltr"
                    maxLength={30}
                    value={phoneNumber3}
                    onChange={(e) => setPhoneNumber3(e.target.value)}
                    placeholder="01212345678"
                    className="w-full rounded-xl border border-[#DDD3BA] bg-white px-4 py-2.5 text-sm font-semibold text-[#16241B] text-right tabular-nums focus:border-[#07552F] focus:outline-none focus:ring-2 focus:ring-[#07552F]/15"
                  />
                </div>
              </div>

              <p className="text-xs text-[#647167]">
                يمكنك إدخال حتى 3 أرقام هواتف للتواصل مع الدار (اختياري).
              </p>
            </div>
          </div>
        </section>

        {/* 3. روابط جروبات الطلاب */}
        <section className="rounded-2xl border border-[#E5DEC9] bg-white overflow-hidden">
          <div className="flex items-center gap-2.5 px-5 py-4 border-b border-[#EFE8D5] bg-[#FCF8EE]">
            <Link2 className="h-5 w-5 text-[#967023]" />
            <div>
              <h3 className="text-base font-extrabold text-[#07552F]">
                روابط جروبات الطلاب
              </h3>
              <p className="text-xs text-[#647167]">
                تعديل ونسخ روابط جروبات الكتّاب لاستخدامها ومشاركتها مع الطلاب
                عند الحاجة
              </p>
            </div>
          </div>

          <div className="p-5 sm:p-6 space-y-5">
            {/* Boys Group Link */}
            <div>
              <label
                htmlFor="settings-boys-group"
                className="block text-sm font-bold text-[#16241B] mb-2"
              >
                رابط جروب الكتّاب للبنين
              </label>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <input
                  id="settings-boys-group"
                  type="url"
                  dir="ltr"
                  value={boysGroupUrl}
                  onChange={(e) => setBoysGroupUrl(e.target.value)}
                  placeholder="https://chat.whatsapp.com/..."
                  className="flex-1 rounded-xl border border-[#DDD3BA] bg-white px-4 py-2.5 text-sm text-[#16241B] text-right focus:border-[#07552F] focus:outline-none focus:ring-2 focus:ring-[#07552F]/15"
                />
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleCopyLink('boys', boysGroupUrl)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5DEC9] bg-[#FCF8EE] px-3.5 py-2.5 text-xs font-bold text-[#07552F] hover:bg-[#FAF2DF] transition-colors whitespace-nowrap shrink-0"
                  >
                    {copiedKey === 'boys' ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#07552F]" />
                        <span>تم النسخ</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>نسخ الرابط</span>
                      </>
                    )}
                  </button>

                  {boysGroupUrl.trim() && isValidGroupUrl(boysGroupUrl) && (
                    <a
                      href={boysGroupUrl.trim()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-xl border border-[#E5DEC9] bg-white px-3 py-2.5 text-xs font-bold text-[#4B5B50] hover:bg-[#FAF2DF] hover:text-[#07552F] transition-colors whitespace-nowrap shrink-0"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>فتح</span>
                    </a>
                  )}
                </div>
              </div>
            </div>

            {/* Girls Group Link */}
            <div>
              <label
                htmlFor="settings-girls-group"
                className="block text-sm font-bold text-[#16241B] mb-2"
              >
                رابط جروب الكتّاب للبنات
              </label>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <input
                  id="settings-girls-group"
                  type="url"
                  dir="ltr"
                  value={girlsGroupUrl}
                  onChange={(e) => setGirlsGroupUrl(e.target.value)}
                  placeholder="https://chat.whatsapp.com/..."
                  className="flex-1 rounded-xl border border-[#DDD3BA] bg-white px-4 py-2.5 text-sm text-[#16241B] text-right focus:border-[#07552F] focus:outline-none focus:ring-2 focus:ring-[#07552F]/15"
                />
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleCopyLink('girls', girlsGroupUrl)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5DEC9] bg-[#FCF8EE] px-3.5 py-2.5 text-xs font-bold text-[#07552F] hover:bg-[#FAF2DF] transition-colors whitespace-nowrap shrink-0"
                  >
                    {copiedKey === 'girls' ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#07552F]" />
                        <span>تم النسخ</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>نسخ الرابط</span>
                      </>
                    )}
                  </button>

                  {girlsGroupUrl.trim() && isValidGroupUrl(girlsGroupUrl) && (
                    <a
                      href={girlsGroupUrl.trim()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-xl border border-[#E5DEC9] bg-white px-3 py-2.5 text-xs font-bold text-[#4B5B50] hover:bg-[#FAF2DF] hover:text-[#07552F] transition-colors whitespace-nowrap shrink-0"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>فتح</span>
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Save Action Bar */}
        <div className="flex items-center justify-end">
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex items-center gap-2 rounded-xl bg-[#07552F] px-6 py-3 text-sm font-bold text-white hover:bg-[#053E22] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#07552F]"
          >
            <Save className="h-4 w-4 text-[#C69A42]" />
            <span>{isSaving ? 'جارٍ الحفظ...' : 'حفظ الإعدادات'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
