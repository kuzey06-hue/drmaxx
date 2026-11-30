import { sendMail } from "@/lib/mail";
import { readNotificationSettings } from "@/lib/notificationSettings";

type OrderEmailItem = {
  productName: string;
  quantity: number;
  price: number;
};

type OrderEmailInput = {
  orderNo: string;
  customer: string;
  email: string;
  phone: string;
  address: string;
  total: number;
  paymentMethod: string | null;
  items: OrderEmailItem[];
};

const money = (value: number) =>
  value.toLocaleString("tr-TR", { style: "currency", currency: "TRY" });

const paymentMethodLabel = (value: string | null) => {
  if (value === "Havale/EFT") return "Banka Havalesi / EFT";
  if (value === "PayTR") return "Kredi / Banka Karti";
  return value || "Belirtilmedi";
};

export async function sendNewOrderEmail(order: OrderEmailInput) {
  const settings = await readNotificationSettings();
  if (!settings.emailNotif || !settings.orderNotif) return;

  const recipients = settings.orderNotificationEmails?.length
    ? settings.orderNotificationEmails
    : [settings.notificationEmail];

  const itemRows = order.items
    .map(
      (item) =>
        `<tr><td>${item.productName}</td><td>${item.quantity}</td><td>${money(item.price)}</td></tr>`,
    )
    .join("");

  const paymentMethod = paymentMethodLabel(order.paymentMethod);

  await sendMail({
    to: recipients,
    subject: `Yeni siparis: ${order.orderNo}`,
    text: `Yeni siparis: ${order.orderNo}\nMusteri: ${order.customer}\nTelefon: ${order.phone}\nOdeme: ${paymentMethod}\nToplam: ${money(order.total)}`,
    html: `
      <h2>Yeni siparis alindi</h2>
      <p><b>Siparis No:</b> ${order.orderNo}</p>
      <p><b>Musteri:</b> ${order.customer}</p>
      <p><b>E-posta:</b> ${order.email}</p>
      <p><b>Telefon:</b> ${order.phone}</p>
      <p><b>Odeme Yontemi:</b> ${paymentMethod}</p>
      <p><b>Adres:</b> ${order.address}</p>
      <table border="1" cellpadding="8" cellspacing="0">
        <thead><tr><th>Urun</th><th>Adet</th><th>Birim Fiyat</th></tr></thead>
        <tbody>${itemRows}</tbody>
      </table>
      <p><b>Toplam:</b> ${money(order.total)}</p>
    `,
  });
}
