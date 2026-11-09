"use client";

import * as React from "react";
import { TiltedGridHero, type TiltedGridImage } from "./ui/tilted-grid-hero";

export const INITIAL_GALLERY_IMAGES: Array<{
  fileName: string;
  src: string;
  altFa: string;
  altEn: string;
}> = [
  {
    fileName: "IMG_0077.JPG",
    src: "/photo/IMG_0077.JPG",
    altFa: "کارگاه تخصصی و مباحث پیشرفته‌ی هوش مصنوعی در مدرسه‌ی دکتر فورد",
    altEn: "Specialized workshop and advanced AI discussions at Dr. Ford AI School"
  },
  {
    fileName: "Modern Conference Room Collaboration.png",
    src: "/photo/Modern%20Conference%20Room%20Collaboration.png",
    altFa: "همکاری و تعامل دانش‌پژوهان در فضای آموزشی مدرسه‌ی هوش مصنوعی دکتر فورد",
    altEn: "Learner collaboration and discussion at Dr. Ford AI School"
  },
  {
    fileName: "Persian Biometrics Study at the Desk.png",
    src: "/photo/Persian%20Biometrics%20Study%20at%20the%20Desk.png",
    altFa: "مطالعه‌ی داده‌ها و پروژه‌های پژوهشی در مدرسه‌ی هوش مصنوعی دکتر فورد",
    altEn: "Data analysis and research study at Dr. Ford AI School"
  },
  {
    fileName: "Thoughtful Meeting in a Modern Conference Room.png",
    src: "/photo/Thoughtful%20Meeting%20in%20a%20Modern%20Conference%20Room.png",
    altFa: "نشست تخصصی و حل مسئله در فضای آموزشی مدرسه‌ی هوش مصنوعی دکتر فورد",
    altEn: "Focused discussion and collaborative problem solving at Dr. Ford AI School"
  },
  {
    fileName: "Untitled image.jpg",
    src: "/photo/Untitled%20image.jpg",
    altFa: "فضای یادگیری تعاملی و تمرین‌های عملی هوش مصنوعی در مدرسه‌ی دکتر فورد",
    altEn: "Interactive learning environment and hands-on AI exercises"
  },
  {
    fileName: "Untitled image(1).jpg",
    src: "/photo/Untitled%20image(1).jpg",
    altFa: "بررسی الگوها و هدایت پروژه‌های کاربردی هوش مصنوعی در کلاس درس",
    altEn: "Mentorship and hands-on guidance on applied AI projects"
  },
  {
    fileName: "Untitled image(2).jpg",
    src: "/photo/Untitled%20image(2).jpg",
    altFa: "گفت‌وگوی علمی و انتقال تجربه میان مدرسان و مخاطبان",
    altEn: "Academic dialogue and knowledge exchange among instructors and learners"
  },
  {
    fileName: "Untitled image(4).jpg",
    src: "/photo/Untitled%20image(4).jpg",
    altFa: "ارائه‌ی مباحث یادگیری ماشین و تحلیل داده در مدرسه‌ی هوش مصنوعی دکتر فورد",
    altEn: "Machine learning and data analysis presentation at Dr. Ford AI School"
  },
  {
    fileName: "Untitled image(5).jpg",
    src: "/photo/Untitled%20image(5).jpg",
    altFa: "کار گروهی و هم‌فکری در کارگاه‌های مدرسه‌ی هوش مصنوعی دکتر فورد",
    altEn: "Teamwork and collaborative learning at Dr. Ford AI School"
  }
];

export type PhotoGalleryProps = {
  lang?: "fa" | "en";
};

export default function PhotoGallery({ lang = "fa" }: PhotoGalleryProps) {
  const [photos, setPhotos] = React.useState(INITIAL_GALLERY_IMAGES);

  React.useEffect(() => {
    let active = true;
    fetch("/api/gallery-photos")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data || !Array.isArray(data.images) || data.images.length === 0) {
          return;
        }
        setPhotos((prev) => {
          const prevSig = prev.map((item) => item.src).join("\n");
          const nextSig = data.images.map((item: { src: string }) => item.src).join("\n");
          return prevSig === nextSig ? prev : data.images;
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const galleryImages: TiltedGridImage[] = React.useMemo(
    () =>
      photos.map((item) => ({
        src: item.src,
        alt: lang === "fa" ? item.altFa : item.altEn
      })),
    [photos, lang]
  );

  return (
    <section
      id="team"
      className="team df-photo-gallery-section mb-240 mb-350@sm | js-anchor-section"
      dir={lang === "fa" ? "rtl" : "ltr"}
    >
      <h2
        className="t-72 t-100@sm t-160@md t-lh-0.9 t-center t-light-gray team__title"
        animate-from="preset: 'fadeUp', stagger: 0.075, duration: 1"
      >
        {lang === "fa" ? "روایت کلاس‌ها" : "Inside the Classroom"}
      </h2>

      <div className="df-photo-gallery-bleed">
        <TiltedGridHero
          images={galleryImages}
          speed={4}
          tileHeight={32}
          aspectRatio={16 / 9}
          gap={6}
          axis={56}
          curve={80}
          fade={12}
          className="df-tilted-grid-hero"
        />
      </div>
    </section>
  );
}
