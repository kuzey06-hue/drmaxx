export interface Expert {
  id: string;
  name: string;
  title: string;
  specialty: string;
  experience: string;
  bio: string;
  initials: string;
  recommendedProductIds: string[];
}

export const experts: Expert[] = [
  {
    id: "1",
    name: "Dr. Selim Çalışkan",
    title: "Fonksiyonel Tıp Uzmanı",
    specialty: "Nöroloji",
    experience: "15+ yıl deneyim",
    bio: "Nöroloji alanında 15+ yıllık deneyime sahip danışman profilidir.",
    initials: "SÇ",
    recommendedProductIds: ["1", "6", "2", "3"],
  },
];

export const quizSteps = [
  {
    step: "01",
    title: "Hedefinizi seçin",
    description: "İlgilendiğiniz içerik ve ürün formunu belirleyin.",
    icon: "Target",
  },
  {
    step: "02",
    title: "İhtiyaçlarınızı belirtin",
    description: "Yaş grubu ve kullanım tercihlerinizi belirtin.",
    icon: "ClipboardList",
  },
  {
    step: "03",
    title: "İçeriklere göre ürünleri görün",
    description: "Ürün içeriklerine göre listeleme yapılır.",
    icon: "Sparkles",
  },
];
